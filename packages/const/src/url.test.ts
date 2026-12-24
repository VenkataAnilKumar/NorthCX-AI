import { describe, expect, it } from 'vitest';

import { CHANNEL_URL, FEEDBACK, GITHUB, GITHUB_ISSUES } from './url';

describe('GitHub links', () => {
  it('point to the NorthCX repository', () => {
    expect(GITHUB).toBe('https://github.com/VenkataAnilKumar/NorthCX-AI');
    expect(GITHUB_ISSUES).toBe('https://github.com/VenkataAnilKumar/NorthCX-AI/issues/new/choose');
    expect(FEEDBACK).toBe('https://github.com/VenkataAnilKumar/NorthCX-AI/issues/new');
  });
});

describe('CHANNEL_URL', () => {
  it('builds the channel and thread paths', () => {
    expect(CHANNEL_URL('chn_1')).toBe('/channels/chn_1');
    expect(CHANNEL_URL('chn_1', 'cht_1')).toBe('/channels/chn_1/threads/cht_1');
  });

  it('opens a project Channel inside its project', () => {
    expect(CHANNEL_URL('chn_1', null, 'pro_1')).toBe('/project/pro_1/channels/chn_1');
    expect(CHANNEL_URL('chn_1', 'cht_1', 'pro_1')).toBe(
      '/project/pro_1/channels/chn_1/threads/cht_1',
    );
  });
});
