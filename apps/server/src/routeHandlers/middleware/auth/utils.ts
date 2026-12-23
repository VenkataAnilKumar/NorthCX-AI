import { AgentRuntimeError } from '@northcx/model-runtime';
import { ChatErrorType } from '@northcx/types';

interface CheckAuthParams {
  betterAuthAuthorized?: boolean;
}

/**
 * Check if authentication is valid.
 * Only accepts a verified server-side session (Better Auth).
 */
export const checkAuthMethod = (params: CheckAuthParams) => {
  const { betterAuthAuthorized } = params;

  if (betterAuthAuthorized) return;

  throw AgentRuntimeError.createError(ChatErrorType.Unauthorized);
};
