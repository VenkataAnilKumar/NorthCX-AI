import { CANVAS_COMPONENT_MAP } from '@northcx/canvas';
import { act } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { defineCanvasElement } from '../element';
import { createHostRoot } from '../host';
import { recordViews } from './records';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const hosts = createHostRoot({ onError: vi.fn(), wrap: (children) => children });
  customElements.define(
    'northcx-avatar',
    defineCanvasElement(
      CANVAS_COMPONENT_MAP.get('northcx-avatar')!,
      recordViews['northcx-avatar'],
      () => hosts,
    ),
  );
});

describe('northcx-avatar', () => {
  it('shows the image of a preview blob URL rather than reading it as a name', async () => {
    const main = document.createElement('main');
    main.innerHTML =
      '<northcx-avatar name="Ana Ruiz" src="blob:https://app.test/1"></northcx-avatar>';
    await act(async () => {
      document.body.append(main);
    });

    expect(main.querySelector('img')?.getAttribute('src')).toBe('blob:https://app.test/1');
  });
});
