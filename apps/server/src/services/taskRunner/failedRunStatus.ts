import {
  DEVICE_OFFLINE_RUN_STATUS,
  QUOTA_LIMITED_RUN_STATUS,
  TRANSIENT_FAILED_RUN_STATUS,
} from '@northcx/const/taskRun';

import { HETERO_DISPATCH_ERROR_HEADLINES } from '@/server/services/aiAgent/helpers/heteroErrors';

/**
 * A dispatch failure reaches the run as a raw gateway code on one path and as
 * its readable headline on another, so match both off the one map.
 */
const matchesDispatchCode = (error: string, codes: readonly string[]) =>
  codes.some((code) => {
    const headline = HETERO_DISPATCH_ERROR_HEADLINES[code];
    return error.includes(code) || (!!headline && error.includes(headline));
  });

/** The device is not reachable right now; a reconnect fixes each of them. */
const DEVICE_UNAVAILABLE_CODES = [
  'DEVICE_OFFLINE',
  'DEVICE_CHANNEL_UNAVAILABLE',
  'DEVICE_NOT_FOUND',
];

const QUOTA_PATTERNS = [
  // Claude Code: "You've hit your session limit · resets 4:30am (Asia/Shanghai)";
  // Codex: "You've hit your usage limit. ... try again at 5:00 PM".
  /\byou'?ve (?:hit|reached) your (?:[\w-]+ )?limit\b/i,
  /\b(?:session|usage|weekly|daily|5-hour|five-hour) limit\b/i,
  /\bQuotaLimitReached\b/,
];

/** The setup is broken: a retry fails the same way until a person changes it. */
const SETUP_PATTERNS = [
  /Working directory (?:does not exist|is not a directory)/i,
  /\bwas not found\. Install it\b|\bcli_not_found\b/i,
  /\b(?:InvalidProviderAPIKey|NoAvailableProvider|InsufficientQuota|InsufficientBudgetForModel|AccountDeactivated|ModelNotFound)\b|not logged in|please run \/login|auth(?:entication)? required/i,
];
const SETUP_DISPATCH_CODES = [
  'DEVICE_GATEWAY_UNAUTHORIZED',
  'GATEWAY_NOT_CONFIGURED',
  // The device did not answer, so whether the run started is unknown.
  'DEVICE_RESPONSE_TIMEOUT',
];

/** Transport and runtime faults a fresh attempt usually gets past. */
const TRANSIENT_DISPATCH_CODES = [
  'DEVICE_GATEWAY_ERROR',
  'DEVICE_GATEWAY_UNREACHABLE',
  'DEVICE_GATEWAY_RATE_LIMITED',
];
const TRANSIENT_PATTERNS = [
  /"error"\s*:\s*"TIMEOUT"/,
  /\boperation-not-running\b|\bstale-operation\b/,
  /\bFailed to persist tool_result\b/i,
  /\b(?:RateLimitExceeded|ProviderServiceUnavailable|ProviderNetworkError|ProviderStreamInterrupted|GatewayTimeout)\b/,
  /ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|fetch failed|network error|socket hang up|service unavailable|bad gateway|gateway timeout|\boverloaded\b|\b50[234]\b/i,
];

/**
 * The `task_topics.status` a run that errored ends with. Every writer of a failed
 * run goes through this, so the dispatch result and a lifecycle hook delivered
 * later agree on why the run ended.
 */
export const resolveFailedRunStatus = (error?: string | null): string => {
  const text = error?.trim();
  if (!text) return 'failed';

  if (matchesDispatchCode(text, DEVICE_UNAVAILABLE_CODES)) return DEVICE_OFFLINE_RUN_STATUS;
  if (QUOTA_PATTERNS.some((pattern) => pattern.test(text))) return QUOTA_LIMITED_RUN_STATUS;
  if (
    SETUP_PATTERNS.some((pattern) => pattern.test(text)) ||
    matchesDispatchCode(text, SETUP_DISPATCH_CODES)
  )
    return 'failed';
  if (
    matchesDispatchCode(text, TRANSIENT_DISPATCH_CODES) ||
    TRANSIENT_PATTERNS.some((pattern) => pattern.test(text))
  )
    return TRANSIENT_FAILED_RUN_STATUS;
  return 'failed';
};
