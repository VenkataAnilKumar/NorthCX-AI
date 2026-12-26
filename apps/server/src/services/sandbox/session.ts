import {
  DEFAULT_SANDBOX_DRIVE,
  DEFAULT_SANDBOX_MODE,
  deriveSandboxStorageKey,
  isSafeSandboxCwd,
  SANDBOX_DRIVE_ROOT,
  type SandboxDrive,
  sandboxDriveOfKey,
  type SandboxMode,
  type SandboxStorageClaim,
} from '@northcx/builtin-tool-cloud-sandbox';
import type { NorthCXDatabase } from '@northcx/database';
import debug from 'debug';

import { getSandboxStorageAccess } from '@/business/server/sandboxStorageAccess';
import { AgentModel } from '@/database/models/agent';
import { EnvironmentInstanceModel } from '@/database/models/environmentInstance';
import { TopicModel } from '@/database/models/topic';
import type { TopicItem } from '@/database/schemas';

import { sandboxStorageBinding } from './binding';
import { driveFolderExists } from './driveFolder';
import { resolveSandboxStorageClaim } from './entitlement';
import { SandboxExecutionBlockedError } from './errors';
import type { SandboxSessionSpecification } from './types';

const driveUnavailableMessage =
  'This sandbox drive is no longer writable. Choose a cloud machine or temporary sandbox to continue.';

const log = debug('northcx-server:sandbox:session');

export type SandboxPlacementFallback =
  'directoryMissing' | 'instanceRebuildRequired' | 'instanceUnavailable' | 'rootNotAllowed';

export interface SandboxSessionConfig {
  /**
   * The signed entitlement, or `null` when this run gets no persistent
   * workspace. Independent of {@link mode}: the workspace exists whether or not
   * THIS topic writes to it, and the file browser reads it from an ephemeral
   * topic just as well.
   */
  claim: SandboxStorageClaim | null;
  /**
   * The folder the run works in, relative to the drive's root: the chosen
   * folder of a `drive` run, or an instance's directory. Absent on a drive run
   * at the root, and on every ephemeral one.
   */
  cwd?: string;
  /**
   * Which of the workspace's drives {@link claim} names; always `personal` in
   * a personal account, which has only the one.
   */
  drive: SandboxDrive;
  /**
   * Snapshot to restore, or `undefined` for the caller's default. This is the
   * INSTANCE's id, not the environment's: what was installed belongs to one
   * instance, so two instances of one environment restore separately and
   * capture separately.
   *
   * Never set by {@link resolveSandboxSessionConfig} any more: a legacy
   * instance runs as a plain folder, without its snapshot (T-14825). Kept on
   * the contract the execution plane and its callers still read.
   *
   * Carries the same invariant as {@link SandboxSessionConfig.mode}: a session
   * is bound to one of these on its first call, so every call for a topic has
   * to agree or the snapshot at the end is refused.
   */
  environment?: string;
  executionBlocked?: string;
  /**
   * Why a placement the topic chose was not honoured, when the run fell back
   * to a temporary sandbox because of it. Set only on that fallback, so the
   * composer can say what happened instead of quietly running somewhere the
   * person did not pick:
   *
   * - `directoryMissing` — the folder is no longer on the drive;
   * - `instanceUnavailable` — a legacy environment directory was deleted, is
   *   not this member's to use, or would not survive the fence;
   * - `instanceRebuildRequired` — a private legacy environment directory left
   *   on the workspace's public drive from before members had drives of their
   *   own; it stays hidden there, so it is not run in;
   * - `rootNotAllowed` — the public drive's root, which every member's
   *   folders live under, is not a folder anyone may work in.
   */
  fallback?: SandboxPlacementFallback;
  mode: SandboxMode;
  /**
   * What the instance was built from, for the execution plane to act on while
   * the session runs. Absent on an ephemeral run, which has no instance and
   * therefore no definition to honour.
   *
   * The instance's own snapshot of the definition, not the environment's
   * current one — the same object its build used. So the variables a command
   * sees are the ones its packages were installed under, and the digest the
   * execution plane records for a session matches the digest of the build it
   * restored. Editing the environment therefore takes effect on rebuild, which
   * is the same rule the checkout and the installed packages already follow.
   *
   * Never set by {@link resolveSandboxSessionConfig} any more (T-14825), like
   * {@link environment}.
   */
  specification?: SandboxSessionSpecification;
  /**
   * Where commands run, when that is not {@link cwd}: the sandbox's local
   * disk, for an instance that has been built from a repository. The checkout
   * lives there and installs only work there; {@link cwd} stays the
   * instance's directory on the volume, which is what the call belongs to —
   * what a shared workspace narrows its view to, and what the file browser
   * reads. Never set by {@link resolveSandboxSessionConfig} any more, like
   * {@link environment}.
   */
  workingDir?: string;
}

interface SandboxSessionConfigInput {
  forExecution?: boolean;
  /**
   * Run in this environment instance directly instead of the one the topic is
   * bound to — for a caller that addresses a sandbox by its instance, with no
   * conversation behind it (the public REST API). Resolved exactly as a
   * topic's binding is: the caller's own visibility, the drive the instance
   * lives on, and the same fallbacks when it cannot be honoured.
   */
  instanceId?: string;
  /** See `resolveSandboxStorageClaim` — a visitor run never gets an entitlement. */
  isShareVisitorRun: boolean;
  /**
   * Optional because some runtimes are constructed without one. No database
   * means no plan and no preferences to read, which is exactly the shape of
   * "not entitled" — so the run stays ephemeral rather than half-configured.
   */
  serverDB?: NorthCXDatabase;
  /**
   * Optional shared read of the topic row. Callers that already hold one for
   * the same request and scope pass it so this call does not read it again.
   */
  topic?: () => Promise<TopicItem | undefined>;
  topicId?: string;
  userId: string;
  workspaceId?: string | null;
}

/**
 * Everything the sandbox layer needs to know about persistence for one run,
 * resolved once: the entitlement that goes on the trust token, and the topic's
 * own placement that goes on each request. One of two:
 *
 * - **drive** — the topic picked a folder on the drive (or its root, in a
 *   personal account): the folder persists, nothing else does. A topic still
 *   bound to a legacy environment directory runs in that directory the same
 *   way — the cloud sandbox is not set up from an environment any more, so
 *   neither the packages its build installed nor its definition come along;
 * - **temporary** (`ephemeral`) — nothing picked, or a pick that can no
 *   longer be honoured, which then says why in `fallback`.
 *
 * The topic is read first because it names the drive, and the drive names the
 * claim's key: a workspace has a public drive and one personal drive per
 * member, and a run is issued a claim for exactly one of them. Without an
 * entitlement the execution plane routes to the ephemeral sandbox whatever the
 * request says, and the placement is left untouched on the topic — which is
 * what lets a lapsed subscription pick up exactly where it left off.
 *
 * Never throws; a failed lookup degrades to the ephemeral sandbox every session
 * uses today.
 */
const resolvePlacement = async (
  {
    instanceId: requestedInstanceId,
    isShareVisitorRun,
    serverDB,
    topicId,
    userId,
    workspaceId,
  }: SandboxSessionConfigInput,
  readTopic: () => Promise<TopicItem | undefined>,
): Promise<SandboxSessionConfig> => {
  // A personal account has one drive, its own; a workspace run starts on the
  // public one until the topic says otherwise.
  const defaultDrive: SandboxDrive = workspaceId ? DEFAULT_SANDBOX_DRIVE : 'personal';
  if (!serverDB) return { claim: null, drive: defaultDrive, mode: DEFAULT_SANDBOX_MODE };

  // One claim per drive, and each is resolved at most once: the topic decides
  // which drive the run addresses, and a run only ever addresses one.
  const claimFor = (drive: SandboxDrive) =>
    resolveSandboxStorageClaim({ drive, isShareVisitorRun, userId, workspaceId });

  const accessFor = (drive: SandboxDrive) =>
    getSandboxStorageAccess(deriveSandboxStorageKey({ drive, userId, workspaceId }) ?? '', userId);

  if (!topicId && !requestedInstanceId) {
    const claim = accessFor(defaultDrive) ? null : await claimFor(defaultDrive);
    log(
      'Ephemeral without a topic: claim=%s userId=%s workspaceId=%s',
      !!claim,
      userId,
      workspaceId,
    );

    return { claim, drive: defaultDrive, mode: DEFAULT_SANDBOX_MODE };
  }

  let drive = defaultDrive;
  let claim: SandboxStorageClaim | null = null;
  const fallBack = (fallback: SandboxPlacementFallback): SandboxSessionConfig => ({
    claim,
    drive,
    fallback,
    mode: DEFAULT_SANDBOX_MODE,
  });

  try {
    // Scoped to the workspace the run is in: without it the model reads the
    // personal scope (`workspace_id IS NULL`), a workspace topic never
    // resolves, and every workspace run silently loses its placement.
    const topic = topicId ? await readTopic() : undefined;
    const instanceId = requestedInstanceId ?? topic?.metadata?.sandboxInstanceId;
    const folder = topic?.metadata?.sandboxWorkingDirectory;
    if (workspaceId && topic?.metadata?.sandboxDrive === 'personal') drive = 'personal';

    const restrictedPlacement = (): SandboxSessionConfig | undefined => {
      const access = accessFor(drive);
      if (!access || isShareVisitorRun) return;
      if (
        !access.quotaBytes ||
        (!instanceId && folder === undefined) ||
        !topic ||
        +new Date(topic.createdAt) >= Date.parse(access.startsAt)
      ) {
        return { claim: null, drive, mode: DEFAULT_SANDBOX_MODE };
      }
      if (access.readOnly) {
        return {
          claim: null,
          drive,
          executionBlocked: driveUnavailableMessage,
          mode: DEFAULT_SANDBOX_MODE,
        };
      }
    };
    if (instanceId) {
      // A workspace-public agent runs on its caller's session, and a private
      // environment's captured state can hold that caller's credentials — so
      // a shared agent reads published environments only. Personal mode has
      // no such boundary: its agents default to 'public' without meaning it.
      const callerAgentVisibility =
        workspaceId && topic?.agentId
          ? await new AgentModel(serverDB, userId, workspaceId).getAgentVisibility(topic.agentId)
          : null;

      const instance = await new EnvironmentInstanceModel(
        serverDB,
        userId,
        workspaceId ?? undefined,
        callerAgentVisibility,
      ).findById(instanceId);

      // The instance lives on one drive and the run goes there, whatever the
      // topic's drive field says: the directory and its snapshot are on that
      // drive's volume and nowhere else. A drive that is not the caller's —
      // another member's personal one — is not a drive the caller can be
      // issued a claim for.
      const instanceDrive = instance
        ? sandboxDriveOfKey(instance.providerScope ?? '', { userId, workspaceId })
        : undefined;
      if (instanceDrive) drive = instanceDrive;
      const restricted = restrictedPlacement();
      if (restricted) return restricted;
      claim = await claimFor(drive);
      if (!claim) return { claim, drive, mode: DEFAULT_SANDBOX_MODE };

      // Deleted, never this member's, or private under a public agent. Any
      // way, the conversation still runs — in a temporary sandbox, and the
      // composer names why — rather than not at all until someone edits a
      // database row.
      if (!instance || !instanceDrive) {
        log(
          'Ignoring unresolvable sandboxInstanceId on topic %s: %o (agentId=%o visibility=%o scope user=%s workspace=%s)',
          topicId,
          instanceId,
          topic?.agentId,
          callerAgentVisibility,
          userId,
          workspaceId,
        );

        return fallBack('instanceUnavailable');
      }

      // A private environment's directory on the public drive predates
      // personal drives. Its home directory can hold its owner's credentials,
      // and every member can reach the public drive, so it is not run in —
      // the owner initializes the environment again on their personal drive.
      if (instanceDrive === 'public' && workspaceId) {
        const directories = await new EnvironmentInstanceModel(
          serverDB,
          userId,
          workspaceId,
        ).listStorageDirectories(sandboxStorageBinding(claim.key));
        if (directories.some((entry) => entry.id === instance.id && entry.isPrivate)) {
          log('Private instance %s on the public drive needs a rebuild', instance.id);
          return fallBack('instanceRebuildRequired');
        }
      }

      // The directory is a folder on the drive like any other, and the run
      // works in it without the environment: no snapshot is restored and no
      // definition applied. A directory that would not survive the fence is
      // not run in at all.
      const { id, workingDirectory } = instance;
      if (!isSafeSandboxCwd(workingDirectory)) {
        log('Ignoring unusable instance %s on topic %s: %o', id, topicId, workingDirectory);
        return fallBack('instanceUnavailable');
      }

      // Renamed or deleted through the drive browser since: the row outlives
      // the folder, and a run pointed at a missing cwd would fail rather than
      // fall back the way any other folder does.
      if (
        (await driveFolderExists({ claim, path: workingDirectory, userId, workspaceId })) === false
      ) {
        log('Legacy instance %s folder %o on topic %s is gone', id, workingDirectory, topicId);
        return fallBack('directoryMissing');
      }

      log(
        'Drive for topic %s in legacy instance %s, without its environment: cwd=%o drive=%s',
        topicId,
        id,
        workingDirectory,
        drive,
      );

      return { claim, cwd: workingDirectory, drive, mode: 'drive' };
    }

    // The topic is only consulted when an entitlement exists. Without one the
    // execution plane routes to the ephemeral sandbox whatever the request
    // says, and leaving the choice untouched on the topic is what lets a
    // lapsed subscription pick up exactly where it left off.
    const restricted = restrictedPlacement();
    if (restricted) return restricted;
    claim = await claimFor(drive);
    if (!claim) {
      log('Ephemeral for topic %s: no claim for drive %s', topicId, drive);
      return { claim, drive, mode: DEFAULT_SANDBOX_MODE };
    }

    if (folder === undefined) {
      log('Ephemeral for topic %s: no folder picked', topicId);
      return { claim, drive, mode: DEFAULT_SANDBOX_MODE };
    }

    if (folder === SANDBOX_DRIVE_ROOT) {
      // A personal drive is its owner's alone, so its root is a folder like
      // any other. The public one holds every member's folders, and a session
      // there is narrowed to the one it picked — the root narrows nothing.
      if (workspaceId && drive === 'public') return fallBack('rootNotAllowed');

      log('Drive for topic %s at the root of %s', topicId, claim.key);
      return { claim, drive, mode: 'drive' };
    }

    if (!isSafeSandboxCwd(folder)) return fallBack('directoryMissing');

    // Deleted since it was picked — by this member in another tab, or by a
    // colleague on the public drive. Recreating it silently would bring back
    // an empty folder under a name someone chose to remove.
    if ((await driveFolderExists({ claim, path: folder, userId, workspaceId })) === false) {
      log('Folder %o on topic %s is no longer on the drive', folder, topicId);
      return fallBack('directoryMissing');
    }

    log('Drive for topic %s: cwd=%o drive=%s', topicId, folder, drive);
    return { claim, cwd: folder, drive, mode: 'drive' };
  } catch (error) {
    log('Failed to read sandbox preferences for topic %s: %O', topicId, error);
    return {
      claim: accessFor(drive) ? null : (claim ?? (await claimFor(drive))),
      drive,
      mode: DEFAULT_SANDBOX_MODE,
    };
  }
};

/**
 * Where one run works, see {@link resolvePlacement}. A failed lookup degrades
 * to the ephemeral sandbox every session uses today; only a drive that may no
 * longer be written throws, and only when the run is about to execute there.
 */
export const resolveSandboxSessionConfig = async (
  input: SandboxSessionConfigInput,
): Promise<SandboxSessionConfig> => {
  const { serverDB, topic } = input;
  let topicPromise: Promise<TopicItem | undefined> | undefined;
  const readTopic = () => {
    if (!topicPromise) {
      const topicId = input.topicId;
      topicPromise =
        serverDB && topicId
          ? topic
            ? topic()
            : new TopicModel(serverDB, input.userId, input.workspaceId ?? undefined).findById(
                topicId,
              )
          : Promise.resolve(undefined);
    }
    return topicPromise;
  };

  const config = await resolvePlacement(input, readTopic);
  if (config.executionBlocked && input.forExecution)
    throw new SandboxExecutionBlockedError(config.executionBlocked);

  return config;
};
