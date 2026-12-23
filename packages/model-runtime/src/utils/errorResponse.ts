import type { ErrorResponse, ErrorType } from '@northcx/types';

import { getErrorCodeSpec } from '../errors';
import type { INorthCXAgentRuntimeErrorType } from '../types';

const getStatus = (errorType: INorthCXAgentRuntimeErrorType | ErrorType) => {
  // 1. Authoritative source: the unified spec table.
  const spec = getErrorCodeSpec(errorType as INorthCXAgentRuntimeErrorType);
  if (spec) return spec.httpStatus;

  // 2. Fallback: legacy `Invalid*APIKey` shorthand codes (InvalidAccessCode,
  //    InvalidAzureAPIKey, InvalidOpenAIAPIKey, …) that are still in use.
  if (errorType.toString().includes('Invalid')) return 401;

  // 3. Bare numeric ChatErrorType values (BadRequest=400, Unauthorized=401, …).
  return errorType as number;
};

export const createErrorResponse = (errorType: INorthCXAgentRuntimeErrorType, body?: any) => {
  const statusCode = getStatus(errorType);

  const data: ErrorResponse = { body, errorType };

  if (typeof statusCode !== 'number' || statusCode < 200 || statusCode > 599) {
    console.error(
      `current StatusCode: \`${statusCode}\` .`,
      'Please go to `./utils/errorResponse.ts` to defined the statusCode.',
    );
  }

  return new Response(JSON.stringify(data), { status: statusCode });
};
