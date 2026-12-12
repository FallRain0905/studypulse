import path from 'node:path';
import type { Plugin } from 'vite';
import { createUserCloudHandler } from './server/user-cloud.mjs';

export function userCloudLocalPlugin(): Plugin {
  const dataDir =
    process.env.USER_DATA_DIR || path.resolve(process.cwd(), '.local-cloud-data');
  const handler = createUserCloudHandler({ dataDir, basePrefix: '' });

  return {
    name: 'studypulse-user-cloud-local',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        if (
          !url.startsWith('/api/auth/') &&
          !url.startsWith('/api/sync/') &&
          !url.startsWith('/api/drive/') &&
          !url.startsWith('/api/admin/')
        ) {
          next();
          return;
        }
        handler
          .handle(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(next);
      });
    },
  };
}
