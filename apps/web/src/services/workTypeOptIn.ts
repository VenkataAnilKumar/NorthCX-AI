import { WORK_TYPES_HEADER } from '@northcx/const';

/** Work types this client can show beyond the ones every released client knows. */
export const WORK_TYPE_OPT_IN = { includeFileWorks: true } as const;

export const workTypeOptInHeaders = (): Record<string, string> => ({ [WORK_TYPES_HEADER]: 'file' });
