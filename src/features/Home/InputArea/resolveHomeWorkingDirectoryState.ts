export type HomeWorkingDirectoryView = 'hidden' | 'interactive' | 'readonly';

export interface ResolveHomeWorkingDirectoryStateParams {
  canConfigureResource: boolean;
  showsWorkingDirectory: boolean;
}

/**
 * Decide how the Home composer surfaces the working-directory picker beside the
 * device switcher:
 * - Only when the resolved execution target exposes a browsable working directory.
 * - Members without edit access to a workspace-shared agent still see the bound
 *   directory read-only behind the standard access tooltip.
 */
export const resolveHomeWorkingDirectoryState = ({
  canConfigureResource,
  showsWorkingDirectory,
}: ResolveHomeWorkingDirectoryStateParams): HomeWorkingDirectoryView => {
  if (!showsWorkingDirectory) return 'hidden';

  return canConfigureResource ? 'interactive' : 'readonly';
};
