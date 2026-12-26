export type HomeWorkingDirectoryView = 'hidden' | 'interactive' | 'readonly';

export interface ResolveHomeWorkingDirectoryStateParams {
  canConfigureResource: boolean;
  surfaces: readonly string[];
}

/**
 * Decide how the Home composer surfaces the working-directory picker beside the
 * device switcher:
 * - Only when the resolved execution target exposes a browsable `workingDirectory`.
 * - Members without edit access to a workspace-shared agent still see the bound
 *   directory read-only behind the standard access tooltip.
 */
export const resolveHomeWorkingDirectoryState = ({
  canConfigureResource,
  surfaces,
}: ResolveHomeWorkingDirectoryStateParams): HomeWorkingDirectoryView => {
  if (!surfaces.includes('workingDirectory')) return 'hidden';

  return canConfigureResource ? 'interactive' : 'readonly';
};
