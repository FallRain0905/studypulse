import type { IncomingMessage, ServerResponse } from 'node:http';

export interface PythonSessionHandlerOptions {
  pythonBin?: string;
  maxConcurrent?: number;
  maxLifetimeMs?: number;
  retentionMs?: number;
  routePrefix?: string;
}

export interface PythonSessionHandler {
  handle(req: IncomingMessage, res: ServerResponse): Promise<boolean>;
  dispose(): void;
}

export function createPythonSessionHandler(
  options?: PythonSessionHandlerOptions
): PythonSessionHandler;
