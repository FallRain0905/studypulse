import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

// Strip TS types from examTypeLabs.ts to load it as plain JS
let src = fs.readFileSync('src/data/examTypeLabs.ts', 'utf8');
src = src
  .replace(/^import type .*$/gm, '')
  .replace(/import type \{[^}]*\} from '[^']*';/g, '')
  .replace(/export const EXAM_TYPE_LABS: CodingLab\[\] =/, 'const EXAM_TYPE_LABS =');
const labs = new Function(src + '\nreturn EXAM_TYPE_LABS;')();

console.log('待验证题目数:', labs.length);

const PY = process.env.PYBIN || 'python';

function runPython(code, files = {}, stdin = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'examtype-'));
  for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), c, 'utf-8');
  fs.writeFileSync(path.join(dir, 'main.py'), code, 'utf-8');
  const r = spawnSync(PY, ['-X', 'utf8', 'main.py'], {
    cwd: dir,
    input: stdin,
    encoding: 'utf-8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', MPLCONFIGDIR: path.join(dir, '.mpl') },
    timeout: 30000,
  });
  const created = {};
  for (const n of fs.readdirSync(dir)) {
    if (n === 'main.py' || n === '.mpl' || Object.keys(files).includes(n)) continue;
    const full = path.join(dir, n);
    if (fs.statSync(full).isFile()) created[n] = fs.readFileSync(full, 'utf-8');
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return { stdout: (r.stdout || '').replace(/\r\n/g, '\n'), stderr: r.stderr || '', code: r.status, created };
}

let fail = 0;
for (const lab of labs) {
  let code = lab.referenceAnswer;
  if (lab.type === 'fill-blank') {
    code = lab.templateCode;
    for (const slot of lab.blanks ?? []) code = code.replace(`{{${slot.id}}}`, slot.answer);
  }
  const res = runPython(code, lab.virtualFiles ?? {}, lab.defaultStdin ?? '');
  const actual = res.stdout.replace(/\r\n/g, '\n').replace(/\n$/, '');
  const expected = lab.expectedOutput.replace(/\r\n/g, '\n').replace(/\n$/, '');
  const ok = res.code === 0 && actual === expected;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} [${lab.type}] ${lab.id} (ch${lab.chapter})`);
  if (!ok) {
    console.log('  exit:', res.code);
    console.log('  expected:', JSON.stringify(expected));
    console.log('  actual  :', JSON.stringify(actual));
    if (res.stderr) console.log('  stderr  :', res.stderr.slice(0, 500));
  }
  // extra check: starterCode must not accidentally pass
  if (lab.type === 'coding' && lab.starterCode) {
    const s = runPython(lab.starterCode, lab.virtualFiles ?? {}, lab.defaultStdin ?? '');
    const sOut = s.stdout.replace(/\n$/, '');
    if (s.code === 0 && sOut === expected) {
      fail++;
      console.log(`  WARN starterCode 也能通过（题目无效）: ${lab.id}`);
    }
  }
}

console.log(fail === 0 ? '\n全部通过' : `\n${fail} 个失败`);
process.exit(fail === 0 ? 0 : 1);
