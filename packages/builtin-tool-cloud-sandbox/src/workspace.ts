/** Fills `{{sandbox_workspace}}`: what the model should know about the sandbox's file system. */
export const SANDBOX_WORKSPACE_PROMPT = [
  '- Files created here are temporary and session-specific',
  '- Each conversation topic has its own isolated session',
  '- Sessions may expire after inactivity; files will be recreated if needed',
  '- The sandbox has its own isolated file system starting at the root directory',
  // What the disposable sandbox is FOR, so the model neither treats it as
  // somewhere to keep things nor apologizes for it on a coding task.
  '- This is a temporary sandbox, discarded after use: results and intermediate files are not kept once it is gone. It suits coding on a repository and one-off data processing, where nothing along the way needs keeping. Anything the user wants to keep has to leave the sandbox — export finished files with `exportFile`.',
].join('\n');

/** Fills `{{sandbox_session_files}}`: whether files survive the session. */
export const SANDBOX_SESSION_FILES_PROMPT = '- Files from previous sessions may not persist';
