import type { IncomingMessage, ServerResponse } from 'node:http';

export interface UserCloudHandler {
  handle: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
}

export function createUserCloudHandler(options: {
  dataDir: string;
  basePrefix?: string;
}): UserCloudHandler;
