import { BRANDING_NAME } from '@northcx/business-const';
import { describe, expect, it } from 'vitest';

import { createShareT } from '../../src/shell/createShareI18n';
import { shareMetaDescription } from './seo';

describe('shareMetaDescription', () => {
  it('uses the chat texts', () => {
    const t = createShareT({
      chat: { 'sharePage.meta.pageDescription': 'Page from {{appName}}' },
    });
    expect(shareMetaDescription(t, 'pageDescription')).toBe(`Page from ${BRANDING_NAME}`);
  });

  it('has a text of its own when the chat texts are missing', () => {
    expect(shareMetaDescription(createShareT({ chat: {} }), 'topicDescription')).toBe(
      `A conversation shared from ${BRANDING_NAME}.`,
    );
    expect(shareMetaDescription(undefined, 'artifactDescription')).toBe(
      `An artifact shared from ${BRANDING_NAME}.`,
    );
  });
});
