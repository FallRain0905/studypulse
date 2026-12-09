import type { IncomingMessage, ServerResponse } from 'node:http';

export interface PythonPackageStatus {
  ok: boolean;
  version?: string;
  error?: string;
}

export interface PythonDepsReport {
  ok: boolean;
  python: string | null;
  executable: string | null;
  packages: Record<string, PythonPackageStatus>;
  error: string | null;
}

export interface TrackedPackage {
  module: string;
  pypi: string;
  label: string;
}

export const TRACKED_PACKAGES: TrackedPackage[];
export function probePythonDeps(pythonBin: string): Promise<PythonDepsReport>;
export function scanImports(code: string): string[];
export function isThirdParty(moduleName: string): boolean;
export function parseMissingModule(
  stderr: string
): { module: string; raw: string; missingName?: string } | null;
export function buildMissingHint(moduleName: string, pythonBin?: string): string;
