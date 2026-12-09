import { spawn } from 'node:child_process';

/**
 * Python 运行时依赖探测 + 缺失依赖诊断。
 *
 * 背景：服务器/本机的 Python 可能没装 numpy / pandas / matplotlib，
 * 用户在 IDE 里 import 时只会看到一长串 ModuleNotFoundError 堆栈，
 * 不知道该做什么。这里负责把它翻译成可操作的提示。
 */

/** 课程会用到、且需要单独安装的第三方包 → 安装名（PyPI 名与 import 名不同的情况） */
export const TRACKED_PACKAGES = [
  { module: 'numpy', pypi: 'numpy', label: 'Numpy 数值计算' },
  { module: 'pandas', pypi: 'pandas', label: 'Pandas 数据分析' },
  { module: 'matplotlib', pypi: 'matplotlib', label: 'Matplotlib 可视化' },
  { module: 'seaborn', pypi: 'seaborn', label: 'Seaborn 统计可视化' },
  { module: 'openpyxl', pypi: 'openpyxl', label: 'Excel 读写（pandas 依赖）' },
];

const PROBE_TIMEOUT_MS = 20_000;

/**
 * 运行一次 python，探测 importlib 里各包是否可用。
 * 用 `python -c` 一次跑完，避免为每个包单独起进程。
 */
export function probePythonDeps(pythonBin) {
  const script = `
import json, sys
mods = ${JSON.stringify(TRACKED_PACKAGES.map((p) => p.module))}
out = {}
for m in mods:
    try:
        mod = __import__(m)
        out[m] = {"ok": True, "version": str(getattr(mod, "__version__", ""))}
    except Exception as e:
        out[m] = {"ok": False, "error": type(e).__name__}
print(json.dumps(out, ensure_ascii=False))
print(json.dumps({"python": sys.version.split()[0], "executable": sys.executable}))
`;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(payload);
    };

    let proc;
    try {
      proc = spawn(pythonBin, ['-X', 'utf8', '-c', script], {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      });
    } catch (err) {
      finish({
        ok: false,
        python: null,
        executable: null,
        packages: {},
        error: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        proc.kill();
      } catch {
        // already gone
      }
      finish({
        ok: false,
        python: null,
        executable: null,
        packages: {},
        error: `探测超时（${PROBE_TIMEOUT_MS / 1000}s）`,
      });
    }, PROBE_TIMEOUT_MS);

    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');
    proc.stdout.on('data', (c) => (stdout += c));
    proc.stderr.on('data', (c) => (stderr += c));
    proc.on('error', (err) => {
      finish({
        ok: false,
        python: null,
        executable: null,
        packages: {},
        error: `无法启动 ${pythonBin}：${err.message}`,
      });
    });
    proc.on('close', (code) => {
      if (code !== 0) {
        finish({
          ok: false,
          python: null,
          executable: null,
          packages: {},
          error: stderr.trim() || `python 退出码 ${code}`,
        });
        return;
      }
      const lines = stdout.trim().split('\n').filter(Boolean);
      try {
        const packages = JSON.parse(lines[0] || '{}');
        const meta = JSON.parse(lines[1] || '{}');
        finish({
          ok: true,
          python: meta.python ?? null,
          executable: meta.executable ?? null,
          packages,
          error: null,
        });
      } catch (err) {
        finish({
          ok: false,
          python: null,
          executable: null,
          packages: {},
          error: `探测结果解析失败：${err instanceof Error ? err.message : String(err)}`,
        });
      }
    });
  });
}

/** 从源码里粗略提取 import 的顶层模块名（够用即可，不做完整 AST） */
export function scanImports(code) {
  const found = new Set();
  if (typeof code !== 'string') return [];
  for (const rawLine of code.split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    let m = /^import\s+(.+)$/.exec(line);
    if (m) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].split('.')[0];
        if (name) found.add(name);
      }
      continue;
    }
    m = /^from\s+([A-Za-z_][A-Za-z0-9_.]*)\s+import\s+/.exec(line);
    if (m) {
      const name = m[1].split('.')[0];
      if (name && name !== '__future__') found.add(name);
    }
  }
  return [...found];
}

/** 已知模块 → 是否需要 pip 安装 */
export function isThirdParty(moduleName) {
  return TRACKED_PACKAGES.some((p) => p.module === moduleName);
}

/**
 * 解析 stderr，找出 ModuleNotFoundError / ImportError 缺的模块。
 * 返回 null 表示不是缺依赖。
 */
export function parseMissingModule(stderr) {
  if (typeof stderr !== 'string' || !stderr) return null;
  const m = /ModuleNotFoundError:\s*No module named ['"]([^'"]+)['"]/.exec(stderr);
  if (m) return { module: m[1].split('.')[0], raw: m[1] };
  const m2 = /ImportError:\s*cannot import name ['"]([^'"]+)['"]\s+from ['"]([^'"]+)['"]/.exec(
    stderr
  );
  if (m2) return { module: m2[2].split('.')[0], raw: m2[2], missingName: m2[1] };
  return null;
}

/** 给出可操作的中文提示 */
export function buildMissingHint(moduleName, pythonBin = 'python3') {
  const tracked = TRACKED_PACKAGES.find((p) => p.module === moduleName);
  const pypi = tracked?.pypi ?? moduleName;
  const label = tracked?.label;
  const lines = [
    '',
    '┌────────────────────────────────────────────────────────────┐',
    `│ 缺少第三方依赖：${moduleName}${label ? `（${label}）` : ''}`,
    '│',
    `│ 这不是你的代码写错了 —— 当前 Python 解释器没有安装这个包。`,
    `│ 解释器：${pythonBin}`,
    '│',
    '│ 解决方法（在服务器 / 本机终端执行）：',
    `│   ${pythonBin} -m pip install ${pypi}`,
    '│',
    '│ 服务器部署请用：',
    `│   sudo ${pythonBin} -m pip install --break-system-packages ${pypi}`,
    '│',
    '│ 安装完成后重新点击「运行」即可。',
    '└────────────────────────────────────────────────────────────┘',
  ];
  return lines.join('\n');
}
