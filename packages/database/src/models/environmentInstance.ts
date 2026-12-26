import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { EnvironmentInstanceItem } from '../schemas';
import { environmentInstances, environments } from '../schemas';
import type { NorthCXDatabase } from '../type';
import { buildWorkspaceWhere } from '../utils/workspace';

/** The drive a folder is on, as the row records it. */
export type EnvironmentInstanceBinding = Pick<
  EnvironmentInstanceItem,
  'provider' | 'providerResourceId' | 'providerScope'
>;

/**
 * Folders on a drive that old conversations are bound to by id. Read only:
 * none are made any more. A folder has no owner column and takes its scope
 * from the environment it was made for: the member's own, plus what the
 * workspace published.
 */
export class EnvironmentInstanceModel {
  private db: NorthCXDatabase;
  private userId: string;
  private workspaceId?: string;
  /**
   * A workspace-public agent runs on its caller's session, and a private
   * folder can hold that caller's credentials, so `public` narrows the read to
   * published ones.
   */
  private callerAgentVisibility?: 'private' | 'public' | null;

  constructor(
    db: NorthCXDatabase,
    userId: string,
    workspaceId?: string,
    callerAgentVisibility?: 'private' | 'public' | null,
  ) {
    this.db = db;
    this.userId = userId;
    this.workspaceId = workspaceId;
    this.callerAgentVisibility = callerAgentVisibility;
  }

  private visible = () => {
    const { callerAgentVisibility, userId, workspaceId } = this;
    return inArray(
      environmentInstances.environmentId,
      this.db
        .select({ id: environments.id })
        .from(environments)
        .where(buildWorkspaceWhere({ callerAgentVisibility, userId, workspaceId }, environments)),
    );
  };

  findById = async (id: string): Promise<EnvironmentInstanceItem | undefined> => {
    const [row] = await this.db
      .select()
      .from(environmentInstances)
      .where(and(eq(environmentInstances.id, id), this.visible()))
      .limit(1);

    return row;
  };

  /**
   * Every instance directory on one storage, whoever's environment it belongs
   * to, with whether that environment is a workspace member's private one.
   *
   * Not filtered by visibility, because the question is about the folders
   * rather than the rows: every environment directory on a drive is read-only
   * to its file routes, whoever may run in it. A private one on a workspace's
   * public drive is a leftover from before members had drives of their own —
   * its home directory can hold its owner's credentials, so it stays hidden
   * from everyone until it is rebuilt on its owner's personal drive. Only the
   * id and the directory leave — nothing a hidden row says about itself.
   */
  listStorageDirectories = async (
    binding: Partial<EnvironmentInstanceBinding>,
  ): Promise<{ id: string; isPrivate: boolean; workingDirectory: string }[]> => {
    const rows = await this.db
      .select({
        environmentVisibility: environments.visibility,
        environmentWorkspaceId: environments.workspaceId,
        id: environmentInstances.id,
        workingDirectory: environmentInstances.workingDirectory,
      })
      .from(environmentInstances)
      .innerJoin(environments, eq(environments.id, environmentInstances.environmentId))
      .where(
        and(
          eq(environmentInstances.kind, 'sandbox'),
          isNull(environmentInstances.deviceId),
          eq(environmentInstances.provider, binding.provider ?? ''),
          eq(environmentInstances.providerScope, binding.providerScope ?? ''),
          eq(environmentInstances.providerResourceId, binding.providerResourceId ?? ''),
        ),
      );

    return rows.map(({ environmentVisibility, environmentWorkspaceId, id, workingDirectory }) => ({
      id,
      isPrivate: !!environmentWorkspaceId && environmentVisibility === 'private',
      workingDirectory,
    }));
  };
}
