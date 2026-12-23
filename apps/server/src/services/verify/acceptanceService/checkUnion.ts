import type { AcceptanceCheckRow as SharedAcceptanceCheckRow } from '@northcx/utils/verify/acceptanceCheckUnion';

import type { VerifyCheckResultItem } from '@/database/schemas/verify';

// The union is pure and shared with the CLI's local reports; the server reads
// it over its own result rows.
export type {
  AcceptanceCheckHistoryEntry,
  AcceptanceTimelineEntry,
} from '@northcx/utils/verify/acceptanceCheckUnion';
export {
  buildAcceptanceCheckUnion,
  tallyCheckUnion,
} from '@northcx/utils/verify/acceptanceCheckUnion';

export type AcceptanceCheckRow = SharedAcceptanceCheckRow<VerifyCheckResultItem>;
