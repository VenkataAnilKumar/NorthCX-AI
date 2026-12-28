import { describe, expect, it } from 'vitest';

import { parseNorthCXLink } from './parse';

describe('parseNorthCXLink', () => {
  it('parses github pull request', () => {
    expect(parseNorthCXLink('https://github.com/northcx/northcx/pull/15557')).toEqual({
      canonicalLabel: 'northcx/northcx#15557',
      kind: 'github',
    });
  });

  it('parses github issue', () => {
    expect(parseNorthCXLink('https://github.com/northcx/northcx/issues/15554')).toEqual({
      canonicalLabel: 'northcx/northcx#15554',
      kind: 'github',
    });
  });

  it('parses github commit (short sha)', () => {
    expect(parseNorthCXLink('https://github.com/northcx/northcx/commit/d36aa75701abc')).toEqual({
      canonicalLabel: 'northcx/northcx@d36aa75',
      kind: 'github',
    });
  });

  it('parses github repo root', () => {
    expect(parseNorthCXLink('https://github.com/northcx/northcx')).toEqual({
      canonicalLabel: 'northcx/northcx',
      kind: 'github',
    });
  });

  it('parses linear issue', () => {
    expect(
      parseNorthCXLink('https://linear.app/northcx/issue/TST-10001/codex-pptx-preview'),
    ).toEqual({
      canonicalLabel: 'TST-10001',
      kind: 'linear',
    });
  });

  it('parses github user / org pages with the github icon', () => {
    expect(parseNorthCXLink('https://github.com/northcx')).toEqual({
      canonicalLabel: 'northcx',
      kind: 'github',
    });
  });

  it('uses the full URL as label for generic http links', () => {
    expect(parseNorthCXLink('https://example.com/foo')).toEqual({
      canonicalLabel: 'https://example.com/foo',
      kind: 'generic',
    });
    // bare github.com (no owner) → generic
    expect(parseNorthCXLink('https://github.com')?.kind).toBe('generic');
  });

  it('labels npm packages by package name', () => {
    expect(parseNorthCXLink('https://www.npmjs.com/package/@lobehub/ui')).toEqual({
      canonicalLabel: '@lobehub/ui',
      kind: 'generic',
    });
    expect(parseNorthCXLink('https://www.npmjs.com/package/react/v/18.0.0')?.canonicalLabel).toBe(
      'react',
    );
  });

  it('labels figma links by file name', () => {
    expect(parseNorthCXLink('https://www.figma.com/file/abc123/Design-File')?.canonicalLabel).toBe(
      'Design File',
    );
    expect(parseNorthCXLink('https://www.figma.com/design/abc123/My-Board')?.canonicalLabel).toBe(
      'My Board',
    );
  });

  it('parses mailto links as email', () => {
    expect(parseNorthCXLink('mailto:hi@example.com')).toEqual({
      canonicalLabel: 'hi@example.com',
      kind: 'email',
    });
    expect(parseNorthCXLink('mailto:hi@example.com?subject=Hello')?.canonicalLabel).toBe(
      'hi@example.com',
    );
  });

  it('keeps root-relative links for the internal-link renderer', () => {
    expect(parseNorthCXLink('/foo/bar')).toEqual({
      canonicalLabel: '/foo/bar',
      kind: 'generic',
    });
  });

  it('ignores citation, footnote and non-http hrefs', () => {
    expect(parseNorthCXLink('citation-1')).toBeNull();
    expect(parseNorthCXLink('#user-content-fn-1')).toBeNull();
    expect(parseNorthCXLink(undefined)).toBeNull();
  });
});
