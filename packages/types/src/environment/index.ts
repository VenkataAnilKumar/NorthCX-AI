/** Abstract source material; paths are relative destinations within an instance. */
export type EnvironmentSource =
  | {
      kind: 'git';
      path?: string;
      ref?: string;
      /**
       * Setup for this repository alone, run inside its folder once it is
       * checked out and before the environment's own
       * {@link EnvironmentConfiguration.bootstrapCommand}. Folded into that one
       * command by {@link withRepositorySetup} before anything reaches the
       * execution plane, which only knows the environment-wide one.
       */
      setupCommand?: string;
      url: string;
    }
  | { kind: 'files'; path?: string; uri: string };

export interface EnvironmentResourceRequirements {
  cpu?: number;
  gpu?: { count: number; memoryGiB?: number; model?: string };
  memoryGiB?: number;
}

/**
 * What an environment is for. New environments are `code` — checking out a
 * repository and running setup — since a folder someone hands files to is a
 * folder on the drive, not an environment. `files` is what the previous
 * release stored for such an environment; rows keep it and an edit sends it
 * back, so it stays a value the type admits. Presentation only: it never
 * reaches the execution plane.
 */
export type EnvironmentKind = 'code' | 'files';

/** Portable definition, shared by device, sandbox and cluster instances. No credentials. */
export interface EnvironmentConfiguration {
  bootstrapCommand?: string;
  /**
   * Non-secret values exported before anything else runs — a region, a mirror,
   * a feature switch. Credentials are excluded by the same rule that governs
   * the rest of this object: it is stored in plain text and copied into every
   * instance snapshot, so a token written here is a token in the database and
   * in every copy of it. Secrets are resolved by the runtime at use time.
   */
  env?: Record<string, string>;
  /**
   * Paths the author declares REGENERABLE, relative to an instance's own root.
   *
   * Not merely "skip these". What is named here is kept apart from the work
   * that cannot be remade, and what is kept apart may be discarded to reclaim
   * space — so a path listed here that cannot in fact be rebuilt is work its
   * owner can lose. Read it as a promise about the path, not an optimization.
   *
   * Declarative rather than a cleanup command run just before capture, which
   * deletes unattended and then immediately makes the result permanent.
   */
  excludePaths?: string[];
  /**
   * Whether work in this environment may reach the network. Omitted means the
   * adapter decides, which is not uniform: a sandbox runs connected so that a
   * bootstrap can install anything, while a device simply has whatever network
   * the machine has and cannot enforce a restriction at all.
   */
  internetAccess?: boolean;
  /**
   * Stored at creation; absent on environments made before there was one.
   * Stored with the rest of the definition but stripped from every copy sent
   * to the execution plane, so adding it changes no build's digest.
   */
  kind?: EnvironmentKind;
  /**
   * Run every time work resumes in an instance, after whatever was built is
   * restored — refreshing a checkout, reapplying a migration.
   *
   * Emphatically not {@link EnvironmentConfiguration.bootstrapCommand} run
   * again: bootstrap is what makes an empty instance usable and is expensive by
   * nature, so running it per task would discard the whole point of building
   * once. This is the short reconciliation that follows.
   */
  maintenanceCommand?: string;
  /**
   * Free-text notes for whoever picks where the work runs, the agent included:
   * what a run needs from a machine ("`dev` needs at least 8 GB of memory"),
   * which device suits which task. Read, not enforced — and, like
   * {@link EnvironmentConfiguration.kind}, the product's own, so it is stripped
   * before the execution plane digests the definition.
   */
  notes?: string;
  /** Requirements, not a selection of a particular machine or provider. */
  requirements?: EnvironmentResourceRequirements;
  sources?: EnvironmentSource[];
}

/**
 * Remote hosts connected through lh are devices too. A cluster instance runs
 * on infrastructure a cluster provider manages; a managed cloud device is one
 * (`provider: MANAGED_CLOUD_CLUSTER_PROVIDER_V1`, `providerScope`: region,
 * `providerResourceId`: managed device id — see `../managedDevice`).
 */
export type EnvironmentInstanceKind = 'device' | 'sandbox' | 'cluster';

export type EnvironmentInstanceStatus = 'pending' | 'ready' | 'stopped' | 'error';

/** Instance-specific choices. Actual resource observation belongs to the runtime adapter. */
export interface EnvironmentInstanceConfiguration {
  /** Omitted means no automatic idle shutdown is requested. */
  idleTimeoutSeconds?: number;
  image?: string;
  resources?: EnvironmentResourceRequirements;
}
