import { describe, expect, it, vi } from 'vitest';

import { openFilePicker, resolveAgentBackground } from './utils';

describe('openFilePicker', () => {
  it('uses the native picker while preserving click as a compatibility fallback', () => {
    const input = document.createElement('input');
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});
    const showPicker = vi.fn();
    input.showPicker = showPicker;

    openFilePicker(input);

    expect(showPicker).toHaveBeenCalledOnce();
    expect(click).not.toHaveBeenCalled();

    showPicker.mockImplementation(() => {
      throw new Error('showPicker is unavailable');
    });
    openFilePicker(input);

    expect(click).toHaveBeenCalledOnce();
  });
});

describe('resolveAgentBackground', () => {
  it.each(['#fff', 'rgb(0, 0, 0)', 'transparent', 'red', 'rgba(0,0,0,0)'])(
    'ignores the legacy color value %s',
    (value) => {
      expect(resolveAgentBackground(value)).toBeUndefined();
    },
  );

  it.each([
    'https://example.com/cover.webp',
    'http://example.com/cover.png',
    '/f/file-id',
    'data:image/png;base64,abc',
  ])('keeps the image source %s', (value) => {
    expect(resolveAgentBackground(value)).toBe(value);
  });
});
