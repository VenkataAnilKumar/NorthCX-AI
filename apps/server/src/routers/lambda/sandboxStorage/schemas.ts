import { isSafeSandboxCwd, SANDBOX_DRIVES } from '@northcx/builtin-tool-cloud-sandbox';
import { z } from 'zod';

/** Relative workspace path, validated with the same rule the runtime applies. */
export const relativePathSchema = z.string().refine(isSafeSandboxCwd, {
  message: 'Path must be a relative path inside the workspace',
});

/**
 * Topic whose warm sandbox session should serve the call, so listing a
 * directory does not cold-start a second sandbox next to the one the user is
 * already talking to.
 */
export const topicIdSchema = z.string().min(1).max(255).optional();

/**
 * The id of a folder made for an old conversation. Checked for shape rather
 * than left to the lookup: a non-UUID compared against a `uuid` column is a
 * Postgres type error, so the caller would get a server fault where "no such
 * folder" was the answer.
 */
export const instanceIdSchema = z.string().uuid().optional();

export const getInstanceInputSchema = z.object({ id: z.string().uuid() });

export const driveSchema = z.enum(SANDBOX_DRIVES).optional();
