import { mergeRouters } from '@/libs/trpc/lambda';

import { cleanupRouter } from './cleanup';
import { downloadRouter } from './download';
import { filesRouter } from './files';
import { instancesRouter } from './instances';
import { storageRouter } from './storage';

/**
 * Browsing and managing the user's network drives.
 *
 * The drive lives on a volume mounted into the sandbox runtime, so every call
 * here runs inside a sandbox session on the caller's behalf. Paths are always
 * relative to the drive's root; the absolute mount path never reaches a
 * client, which leaves nothing for one to smuggle back.
 */
export const sandboxStorageRouter = mergeRouters(
  filesRouter,
  cleanupRouter,
  downloadRouter,
  storageRouter,
  instancesRouter,
);

export type SandboxStorageRouter = typeof sandboxStorageRouter;
