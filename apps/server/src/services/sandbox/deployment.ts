import { sandboxEnv } from '@/envs/sandbox';

/** Whether this deployment has a sandbox (an Onlyboxes console) to run commands in. */
export const isSandboxConfigured = (): boolean =>
  !!sandboxEnv.ONLYBOXES_BASE_URL && !!sandboxEnv.ONLYBOXES_JIT_SIGNING_KEY;
