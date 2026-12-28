import { openFeedbackModal } from '@/components/FeedbackModal';

/**
 * In-app CTA actions a billboard item can trigger. The platform configures one
 * of these enum values in the item's `action` field; the client runs the
 * registered handler instead of opening `linkUrl`.
 */
export const BILLBOARD_ACTIONS = ['openFeedback'] as const;

export type BillboardAction = (typeof BILLBOARD_ACTIONS)[number];

export const isBillboardAction = (value: unknown): value is BillboardAction =>
  typeof value === 'string' && (BILLBOARD_ACTIONS as readonly string[]).includes(value);

/**
 * Narrow a platform-configured value to an action this client can actually run:
 * unknown values return null, so the CTA falls back to `linkUrl`.
 */
export const resolveBillboardAction = (value: unknown): BillboardAction | null => {
  return isBillboardAction(value) ? value : null;
};

const billboardActionHandlers: Record<BillboardAction, () => Promise<void> | void> = {
  openFeedback: () => {
    openFeedbackModal();
  },
};

export const runBillboardAction = (action: BillboardAction): Promise<void> | void => {
  return billboardActionHandlers[action]();
};
