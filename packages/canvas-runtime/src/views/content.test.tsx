import { CANVAS_COMPONENT_MAP } from '@northcx/canvas';
import { act } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { defineCanvasElement } from '../element';
import { createHostRoot } from '../host';
import { wrapCanvasTree } from '../providers';
import { contentViews } from './content';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const hosts = createHostRoot({ onError: vi.fn(), wrap: wrapCanvasTree });
  for (const tag of Object.keys(contentViews))
    customElements.define(
      tag,
      defineCanvasElement(CANVAS_COMPONENT_MAP.get(tag)!, contentViews[tag], () => hosts),
    );
});

const mount = async (html: string) => {
  const main = document.createElement('main');
  main.innerHTML = html;
  await act(async () => {
    document.body.append(main);
  });
  return main;
};

describe('content views', () => {
  it.each(['northcx-empty', 'northcx-callout'])(
    '%s fires northcx-change "action" from its button',
    async (tag) => {
      const main = await mount(`<${tag} title="Nothing yet" action-label="Refresh"></${tag}>`);
      const values: unknown[] = [];
      main.addEventListener('northcx-change', (event) =>
        values.push((event as CustomEvent).detail.value),
      );

      const button = [...main.querySelectorAll('button')].find(
        (node) => node.textContent === 'Refresh',
      );
      await act(async () => {
        button!.click();
      });

      expect(values).toEqual(['action']);
    },
  );

  it('quotes its text with the attribution', async () => {
    const main = await mount(
      '<northcx-quote author="Ana" role="CFO">Costs are predictable.</northcx-quote>',
    );

    expect(main.querySelector('blockquote')?.textContent).toBe('Costs are predictable.');
    expect(main.querySelector('figcaption')?.textContent).toBe('Ana, CFO');
  });

  it('draws one key cap per key', async () => {
    const main = await mount(`<northcx-kbd keys='["Cmd","K"]' label="Search"></northcx-kbd>`);

    expect([...main.querySelectorAll('kbd')].map((node) => node.textContent)).toEqual(['Cmd', 'K']);
  });

  it('shows the link host when no domain is given and drops unsafe links', async () => {
    const main = await mount(
      '<northcx-link-card href="https://www.example.com/docs" title="Docs"></northcx-link-card><northcx-link-card href="javascript:alert(1)" title="Bad"></northcx-link-card>',
    );
    const links = main.querySelectorAll('a[data-northcx-canvas-link-card]');

    expect(links).toHaveLength(1);
    expect(links[0].textContent).toContain('example.com');
  });
});
