import { describe, expect, it } from 'vitest';

import { createPictureCdn } from './pictureCdn';

describe('createPictureCdn', () => {
  it('draws an emoji without another host, keeping joined emoji whole', () => {
    const url = createPictureCdn()({
      path: 'assets/1f469-200d-1f4bb.webp',
      pkg: '@lobehub/fluent-emoji-3d',
      version: 'latest',
    });

    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(url)).toContain('>👩‍💻</text>');
  });

  it('takes the formula stylesheet from this app', () => {
    const asset = { path: 'dist/katex.min.css', pkg: 'katex', version: '0.19.0' };

    expect(createPictureCdn()(asset)).toBe('/katex/katex.min.css');
  });

  it('keeps the address of other assets', () => {
    const asset = { path: 'assets/logo-3d.webp', pkg: '@lobehub/assets-logo', version: '1.0.0' };

    expect(createPictureCdn('unpkg')(asset)).toBe(
      'https://unpkg.com/@lobehub/assets-logo@1.0.0/assets/logo-3d.webp',
    );
  });
});
