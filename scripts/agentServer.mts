/**
 * Runs the agent server in `apps/agent-server` with the app's own `.env`:
 *   pnpm agents                                        start only the agent server
 *   pnpm agents keys create --name "Ana" --role admin  make an access key
 *   pnpm agents people role ana@example.com admin      give somebody who signed in a role
 *   pnpm agents backup --out agents.backup             any other command it has
 */
import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { loadEnv } from './loadEnv.mts';

const DEFAULT_URL = 'http://127.0.0.1:3000';
const LOCAL_HOSTS = new Set(['127.0.0.1', '[::1]', 'localhost']);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../apps/agent-server');
const python = path.join(
  root,
  '.venv',
  ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']),
);

/** Where the app looks for the agent server, and whether that is this computer's own one. */
export const agentServerAddress = (env: NodeJS.ProcessEnv) => {
  const url = new URL(env.NORTHCX_API_URL || DEFAULT_URL);
  return {
    local: url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname),
    port: Number(url.port || 80),
    url: url.origin,
  };
};

const isAnswering = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

const run = (args: string[], env: NodeJS.ProcessEnv, detached = false) => {
  if (!existsSync(python))
    throw new Error('The agent server is not installed yet. Run `pnpm agents:install` first.');
  return spawn(python, args, { cwd: root, detached, env, stdio: 'inherit' });
};

const start = (port: number, detached: boolean) =>
  run(
    ['-m', 'northcx'],
    {
      ...process.env,
      // Without keys, nobody could be named in the audit log, and the app refuses to connect.
      NORTHCX_REQUIRE_AUTH: process.env.NORTHCX_REQUIRE_AUTH || '1',
      PORT: String(port),
    },
    detached,
  );

/**
 * Starts the agent server for the app, unless `NORTHCX_API_URL` names one somewhere else or one
 * already runs there. Sets that address for the processes started after it.
 */
export const startAgentServer = async (): Promise<ChildProcess | undefined> => {
  const { local, port, url } = agentServerAddress(process.env);
  process.env.NORTHCX_API_URL = url;
  if (!local) return;
  if (await isAnswering(port)) {
    console.log(`🔌 agent server: using the one already running at ${url}`);
    return;
  }
  console.log(`🔌 agent server: ${url}`);
  return start(port, process.platform !== 'win32');
};

/** Commands that are programs of their own. */
const TOOLS = new Map([
  ['keys', 'northcx.keys'],
  ['people', 'northcx.people_cli'],
]);

const main = () => {
  loadEnv();
  const [command, ...rest] = process.argv.slice(2);
  const tool = TOOLS.get(command);
  const child =
    command === undefined
      ? start(agentServerAddress(process.env).port, false)
      : run(tool ? ['-m', tool, ...rest] : ['-m', 'northcx', command, ...rest], process.env);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
    process.on(signal, () => child.kill(signal));
  child.once('exit', (code) => {
    process.exitCode = code ?? 1;
  });
};

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main();
  } catch (error) {
    console.error(`❌ ${(error as Error).message}`);
    process.exitCode = 1;
  }
}
