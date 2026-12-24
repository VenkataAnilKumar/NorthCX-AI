/** Runs the finished build: the app, and the agent server beside it. */
import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';

import { startAgentServer } from './agentServer.mts';
import { loadEnv } from './loadEnv.mts';

const children: ChildProcess[] = [];
let stopping = false;

const stop = (exitCode: number) => {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) child.kill('SIGTERM');
};

/** Neither is of use without the other, so when one stops both do. */
const watch = (name: string, child: ChildProcess) => {
  children.push(child);
  child.once('exit', (code, signal) => {
    if (stopping) return;
    console.error(`❌ ${name} stopped (${signal ?? `code ${code}`})`);
    stop(code || 1);
  });
};

const main = async () => {
  process.env.PORT = '3210';
  loadEnv();
  process.on('SIGINT', () => stop(130));
  process.on('SIGTERM', () => stop(143));
  process.on('SIGHUP', () => stop(129));

  const agents = await startAgentServer();
  if (agents) watch('The agent server', agents);
  watch(
    'The app',
    spawn(process.execPath, ['apps/server/dist/standalone.js'], { stdio: 'inherit' }),
  );
};

main().catch((error: Error) => {
  console.error(`❌ ${error.message}`);
  stop(1);
});
