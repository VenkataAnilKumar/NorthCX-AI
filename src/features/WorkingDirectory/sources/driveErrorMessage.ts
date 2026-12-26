import { isMachineErrorMessage } from '@/utils/machineErrorMessage';

/** The refusals a folder action on the drive can get, as the sentence each stands for. */
const CODE_KEYS = {
  ENVIRONMENT_IN_USE: 'workingDirectory.drive.folderInUse',
  INSTANCE_IN_USE: 'workingDirectory.drive.folderInUse',
  // A folder that holds another member's private one, left on the public drive.
  PATH_HOLDS_HIDDEN: 'workingDirectory.drive.holdsHidden',
  PATH_NOT_FOUND: 'workingDirectory.drive.notFound',
} as const;

const INVALID_PATH_KEY = 'workingDirectory.drive.invalidPath';

type DriveErrorKey = (typeof CODE_KEYS)[keyof typeof CODE_KEYS] | typeof INVALID_PATH_KEY;

/** A bare machine code this build has no sentence for: a newer server's, say. */
const isUntranslatedCode = (message: string): boolean => /^[A-Z][\dA-Z_]{2,}$/.test(message);

/** The messages of a validation refusal, which arrives as the JSON of its issues. */
const readIssues = (message: string): string[] | undefined => {
  if (!message.startsWith('[')) return;
  try {
    const parsed = JSON.parse(message) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every((issue) => typeof (issue as { message?: unknown })?.message === 'string')
    ) {
      return parsed.map((issue) => (issue as { message: string }).message);
    }
  } catch {
    // not JSON: an ordinary message that happens to start with a bracket
  }
};

/**
 * What a failed folder action should say to the person. A refusal code or a
 * validation issue becomes its sentence, an ordinary message is shown as it
 * came, and anything that is plainly machine output, or no message at all,
 * falls back to the caller's own line, which names the action that failed.
 */
export const describeDriveError = (
  error: unknown,
  t: (key: DriveErrorKey) => string,
  fallback: string,
): string => {
  const message = (error as { message?: unknown })?.message;
  if (typeof message !== 'string' || !message) return fallback;

  if (Object.hasOwn(CODE_KEYS, message)) return t(CODE_KEYS[message as keyof typeof CODE_KEYS]);
  if (isMachineErrorMessage(message) || isUntranslatedCode(message)) return fallback;

  const issues = readIssues(message);
  if (!issues) return message;
  if (issues.some((issue) => /relative path inside the workspace/i.test(issue)))
    return t(INVALID_PATH_KEY);

  return issues.join('; ');
};
