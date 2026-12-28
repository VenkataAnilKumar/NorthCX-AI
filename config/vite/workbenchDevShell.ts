import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Plugin } from 'vite';

const SHELL_PATH = '/index.workbench.html';
const OWN_ENTRY = 'src="/src/entry.tsx"';

/** The workbench's start page, with its entry named by a path another Vite server can load. */
export const workbenchShellHtml = (repoRoot: string) => {
  const appRoot = path.join(repoRoot, 'apps/workbench');
  const html = readFileSync(path.join(appRoot, 'index.html'), 'utf8');
  if (!html.includes(OWN_ENTRY))
    throw new Error(`apps/workbench/index.html must load its entry with ${OWN_ENTRY}`);

  const entry = path.join(appRoot, 'src/entry.tsx').replaceAll('\\', '/').replace(/^\/?/, '/');
  return html.replace(OWN_ENTRY, `src="/@fs${entry}"`);
};

/**
 * In development the app server asks the web app's Vite server for the workbench too, so one
 * running server covers both. A build uses apps/workbench/vite.config.ts instead.
 */
export const workbenchDevShell = (repoRoot: string): Plugin => ({
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url?.split('?')[0] !== SHELL_PATH) return next();
      try {
        const html = await server.transformIndexHtml(req.url, workbenchShellHtml(repoRoot));
        res.setHeader('Content-Type', 'text/html');
        res.end(html);
      } catch (error) {
        next(error);
      }
    });
  },
  name: 'workbench-dev-shell',
});
