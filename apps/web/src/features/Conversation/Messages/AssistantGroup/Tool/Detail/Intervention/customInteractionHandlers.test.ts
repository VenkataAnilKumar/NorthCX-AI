import { NorthCXAgentApiName, NorthCXAgentIdentifier } from '@northcx/builtin-tool-northcx-agent';
import {
  UserInteractionApiName,
  UserInteractionIdentifier,
} from '@northcx/builtin-tool-user-interaction';
import { describe, expect, it } from 'vitest';

import {
  isCustomInteractionIdentifier,
  prepareCustomInteractionSubmit,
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
});
