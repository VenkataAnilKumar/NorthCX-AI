import type { SandboxDrive } from '@northcx/builtin-tool-cloud-sandbox';

import { lambdaClient } from '@/libs/trpc/client';

export type { SandboxDrive };

/**
 * Renderer-side data layer for the user's network drives.
 *
 * `drive` names which of a workspace's drives a call means — `public`, shared
 * by every member, or `personal`, the caller's own — and defaults to the
 * public one there; a personal account has one drive and ignores it.
 *
 * Every path is relative to the drive's root (`reports/q3.md`); the absolute
 * mount path stays server-side, so there is nothing here for a caller to point
 * outside the drive with.
 *
 * `topicId` is an optimization, not a scope: the drive belongs to the user (or
 * the team), not the topic, but some calls are only reachable from inside a
 * sandbox session, so naming the topic the user is already talking to reuses
 * that warm session instead of cold-starting a second sandbox.
 */
class SandboxStorageService {
  /**
   * Replaces a file's whole contents, creating it and its parents if needed.
   * Text only — the execution plane carries the body as a JSON string.
   */
  writeFile = async (params: {
    content: string;
    drive?: SandboxDrive;
    instanceId?: string;
    path: string;
    topicId?: string;
  }) => lambdaClient.sandboxStorage.writeFile.mutate(params);

  /** Where a folder an old conversation is bound to is, from the database alone. */
  getInstance = async (params: { id: string }) =>
    lambdaClient.sandboxStorage.getInstance.query(params);

  /**
   * Where this topic's sandbox commands run, for the prompt that describes it.
   * The placement only — the entitlement it follows never leaves the server.
   */
  resolveSessionPlacement = async (params: { topicId?: string }) =>
    lambdaClient.sandboxStorage.resolveSessionPlacement.query(params);

  /** Rename or move a file or folder; never overwrites an existing one. */
  renameFile = async (params: {
    drive?: SandboxDrive;
    newPath: string;
    path: string;
    topicId?: string;
  }) => lambdaClient.sandboxStorage.renameFile.mutate(params);

  /** Create a directory (parents included, idempotent). */
  createDirectory = async (params: {
    drive?: SandboxDrive;
    instanceId?: string;
    path: string;
    topicId?: string;
  }) => lambdaClient.sandboxStorage.createDirectory.mutate(params);

  /**
   * Whether this account has a drive at all. Without one, the directory
   * picker's sandbox side shows the way to a plan instead of folders.
   */
  getEntitlement = async () => lambdaClient.sandboxStorage.getEntitlement.query();

  /** Quota and last measured usage of one drive. */
  getStorage = async (params: { drive?: SandboxDrive; topicId?: string } = {}) =>
    lambdaClient.sandboxStorage.getStorage.query(params);

  /**
   * Usage of each of the caller's drives against the plan's one quota pool —
   * and, for a workspace owner or admin, of every member's personal drive.
   * Amounts only; nobody can browse another member's drive.
   */
  getDriveUsage = async () => lambdaClient.sandboxStorage.getDriveUsage.query();

  /**
   * Walk the workspace and answer with the fresh figure. For a refresh the
   * user asked for — {@link getStorage} reads what was last measured, which
   * is what a page load should show.
   */
  refreshStorageUsage = async (params: { drive?: SandboxDrive } = {}) =>
    lambdaClient.sandboxStorage.refreshStorageUsage.mutate(params);

  listFiles = async (
    params: {
      drive?: SandboxDrive;
      instanceId?: string;
      path?: string;
      recursive?: boolean;
      topicId?: string;
    } = {},
  ) => lambdaClient.sandboxStorage.listFiles.query(params);

  readFile = async (params: {
    drive?: SandboxDrive;
    instanceId?: string;
    path: string;
    topicId?: string;
  }) => lambdaClient.sandboxStorage.readFile.query(params);

  /**
   * A link to download one file of the drive as it is, or one folder as a zip.
   * Packing happens in a sandbox session, so this can take a while on a cold
   * start or a large folder; callers show progress until it answers.
   */
  prepareDownload = async (params: { drive?: SandboxDrive; path: string }) =>
    lambdaClient.sandboxStorage.prepareDownload.mutate(params);

  /**
   * A link one file of the drive is shown from in the page, with the type its
   * name implies. Copied out through a sandbox session like a download, so it
   * takes as long; callers show progress until it answers.
   */
  preparePreview = async (params: { drive?: SandboxDrive; path: string }) =>
    lambdaClient.sandboxStorage.preparePreview.mutate(params);

  removeFile = async (params: {
    drive?: SandboxDrive;
    instanceId?: string;
    path: string;
    recursive?: boolean;
    topicId?: string;
  }) => lambdaClient.sandboxStorage.removeFile.mutate(params);

  /**
   * One step of the drive's space analysis; call again while `status` is not
   * `done`. Works on a drive over its quota, which is what it is for.
   */
  analyzeStorage = async (params: { drive?: SandboxDrive; restart?: boolean; top?: number } = {}) =>
    lambdaClient.sandboxStorage.analyzeStorage.mutate(params);

  /**
   * Delete several files or folders for good, past the quota. `done: false`
   * means time ran out: call again with `pending`.
   */
  deleteFiles = async (params: {
    drive?: SandboxDrive;
    paths: string[];
    regenerableOnly?: boolean;
  }) => lambdaClient.sandboxStorage.deleteFiles.mutate(params);
}

export const sandboxStorageService = new SandboxStorageService();
