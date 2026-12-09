export interface PythonPackageStatus {
  ok: boolean;
  version?: string;
  error?: string;
}

export interface PythonDepsReport {
  ok: boolean;
  python: string | null;
  executable: string | null;
  pythonBin: string;
  packages: Record<string, PythonPackageStatus>;
  error: string | null;
}

function apiUrl(endpoint: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = base.endsWith('/') ? base : `${base}/`;
  return `${normalized}${endpoint.replace(/^\/+/, '')}`;
}

/** 课程会用到的第三方包 → PyPI 安装名 */
export const TRACKED_PACKAGES: Array<{ module: string; pypi: string; label: string }> = [
  { module: 'numpy', pypi: 'numpy', label: 'Numpy 数值计算' },
  { module: 'pandas', pypi: 'pandas', label: 'Pandas 数据分析' },
  { module: 'matplotlib', pypi: 'matplotlib', label: 'Matplotlib 可视化' },
  { module: 'seaborn', pypi: 'seaborn', label: 'Seaborn 统计可视化' },
  { module: 'openpyxl', pypi: 'openpyxl', label: 'Excel 读写' },
];

export async function fetchPythonDeps(): Promise<PythonDepsReport | null> {
  try {
    const res = await fetch(apiUrl('api/python/deps'), {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as PythonDepsReport;
  } catch {
    return null;
  }
}

/** 从源码粗略提取 import 的顶层模块名 */
export function scanImports(code: string): string[] {
  const found = new Set<string>();
  for (const rawLine of code.split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const imp = /^import\s+(.+)$/.exec(line);
    if (imp) {
      for (const part of imp[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].split('.')[0];
        if (name) found.add(name);
      }
      continue;
    }
    const from = /^from\s+([A-Za-z_][A-Za-z0-9_.]*)\s+import\s+/.exec(line);
    if (from) {
      const name = from[1].split('.')[0];
      if (name && name !== '__future__') found.add(name);
    }
  }
  return [...found];
}

export interface MissingDep {
  module: string;
  pypi: string;
  label: string;
}

/** 对比 import 与已装依赖，返回缺失的第三方包 */
export function findMissingDeps(
  codes: string[],
  report: PythonDepsReport | null
): MissingDep[] {
  if (!report || !report.ok) return [];
  const imports = new Set<string>();
  for (const c of codes) for (const m of scanImports(c)) imports.add(m);

  const missing: MissingDep[] = [];
  for (const pkg of TRACKED_PACKAGES) {
    if (!imports.has(pkg.module)) continue;
    const status = report.packages[pkg.module];
    if (status && !status.ok) {
      missing.push({ module: pkg.module, pypi: pkg.pypi, label: pkg.label });
    }
  }
  return missing;
}

export function buildInstallCommand(missing: MissingDep[], pythonBin: string): string {
  return `${pythonBin} -m pip install ${missing.map((m) => m.pypi).join(' ')}`;
}
