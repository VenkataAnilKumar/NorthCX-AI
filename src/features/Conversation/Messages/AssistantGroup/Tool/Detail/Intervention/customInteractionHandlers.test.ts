import { CredsApiName, CredsIdentifier } from '@northcx/builtin-tool-creds';
import { NorthCXAgentApiName, NorthCXAgentIdentifier } from '@northcx/builtin-tool-northcx-agent';
import {
  UserInteractionApiName,
  UserInteractionIdentifier,
} from '@northcx/builtin-tool-user-interaction';
import { describe, expect, it } from 'vitest';

import {
  isApprovalBackedInteraction,
  isCustomInteractionIdentifier,
  prepareCustomInteractionSubmit,
  toApprovalDecision,
} from './customInteractionHandlers';

describe('customInteractionHandlers', () => {
  it.each([
    [NorthCXAgentIdentifier, NorthCXAgentApiName.askUserQuestion],
    [UserInteractionIdentifier, UserInteractionApiName.askUserQuestion],
  ])('persists structured ask-user answers for %s', async (identifier, apiName) => {
    const payload = {
      'How broad should this pass be?': 'Focused',
      'Which surfaces?': ['Chat', 'Settings'],
      '__supplement__': 'Keep the existing behavior.',
    };

    const result = await prepareCustomInteractionSubmit(identifier, payload, apiName);

    expect(result).toEqual({
      // createUserMessage must stay false: the completed tool card already
      // renders the answers, so a synthetic user message would duplicate them
      // in the client runtime.
      options: { createUserMessage: false, pluginState: { askUserAnswers: payload } },
      payload,
    });
  });

  it.each(['codex', 'devin', 'droid', 'opencode', 'qoder'])(
    'routes %s tools through the heterogeneous custom flow',
    (type) => {
      expect(isCustomInteractionIdentifier(type, 'askUserQuestion')).toBe(true);
    },
  );

  describe('approval-backed forms (northcx-creds requestCredsInput)', () => {
    it('renders as a custom form', () => {
      expect(isApprovalBackedInteraction(CredsIdentifier, CredsApiName.requestCredsInput)).toBe(
        true,
      );
      expect(isCustomInteractionIdentifier(CredsIdentifier, CredsApiName.requestCredsInput)).toBe(
        true,
      );
      expect(isApprovalBackedInteraction(CredsIdentifier, CredsApiName.injectCredsToSandbox)).toBe(
        false,
      );
    });

    it('turns submit into a plain approval that drops the payload', () => {
      const decision = toApprovalDecision({
        payload: { OPENAI_API_KEY: 'sk-test-secret-value' },
        type: 'submit',
      });

      expect(decision).toEqual({ type: 'approve' });
      expect(JSON.stringify(decision)).not.toContain('sk-test-secret-value');
    });

    it('turns skip and cancel into reject-and-continue', () => {
      expect(toApprovalDecision({ reason: 'not now', type: 'skip' })).toEqual({
        reason: 'not now',
        type: 'reject',
      });
      expect(toApprovalDecision({ type: 'cancel' })).toEqual({ reason: undefined, type: 'reject' });
    });
  });
});
