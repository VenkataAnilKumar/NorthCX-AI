import { afterEach, describe, expect, it, vi } from 'vitest';

import { shouldHardNavigateToWorkbench } from './workbenchNavigation';

describe('shouldHardNavigateToWorkbench', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("leaves the phone app for the Workbench to open an assistant's document", () => {
    vi.stubGlobal('__MOBILE__', true);

    expect(shouldHardNavigateToWorkbench('/agent/agt_1/docs/doc_1')).toBe(true);
    expect(shouldHardNavigateToWorkbench('/settings/profile')).toBe(false);
  });

  it('stays in the app on a computer', () => {
    vi.stubGlobal('__MOBILE__', false);

    expect(shouldHardNavigateToWorkbench('/agent/agt_1/docs/doc_1')).toBe(false);
  });
});
