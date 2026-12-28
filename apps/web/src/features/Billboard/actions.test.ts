import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BILLBOARD_ACTIONS,
  isBillboardAction,
  resolveBillboardAction,
  runBillboardAction,
} from './actions';

const { openFeedbackModal } = vi.hoisted(() => ({ openFeedbackModal: vi.fn() }));

vi.mock('@/components/FeedbackModal', () => ({
  default: openFeedbackModal,
  openFeedbackModal,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('isBillboardAction', () => {
  it('should accept every registered action', () => {
    for (const action of BILLBOARD_ACTIONS) {
      expect(isBillboardAction(action)).toBe(true);
    }
  });

  it('should reject unknown strings', () => {
    expect(isBillboardAction('openSettings')).toBe(false);
    expect(isBillboardAction('')).toBe(false);
    expect(isBillboardAction('OPENFEEDBACK')).toBe(false);
  });

  it('should reject non-string values', () => {
    expect(isBillboardAction(null)).toBe(false);
    expect(isBillboardAction(undefined)).toBe(false);
    expect(isBillboardAction(0)).toBe(false);
    expect(isBillboardAction({})).toBe(false);
  });
});

describe('resolveBillboardAction', () => {
  it('should resolve every registered action', () => {
    for (const action of BILLBOARD_ACTIONS) {
      expect(resolveBillboardAction(action)).toBe(action);
    }
  });

  it('should return null for unknown values so the CTA falls back to linkUrl', () => {
    expect(resolveBillboardAction('notARealAction')).toBeNull();
    expect(resolveBillboardAction(null)).toBeNull();
    expect(resolveBillboardAction(undefined)).toBeNull();
  });
});

describe('runBillboardAction', () => {
  it('should open the feedback modal for openFeedback', () => {
    runBillboardAction('openFeedback');

    expect(openFeedbackModal).toHaveBeenCalledTimes(1);
  });
});
