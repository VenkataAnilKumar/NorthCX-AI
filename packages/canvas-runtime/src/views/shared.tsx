import { memo } from 'react';

import type { CanvasViewContext } from '../element';
import type { CanvasChildItem } from '../props';

export const Slot = ({ slot }: Pick<CanvasViewContext, 'slot'>) => (
  <span data-northcx-canvas-slot="" ref={slot} />
);

export const NodesSlot = memo<{ nodes: Node[] }>(({ nodes }) => (
  <span
    data-northcx-canvas-flow=""
    data-northcx-canvas-slot=""
    ref={(node) => {
      if (node && node.childNodes.length === 0) node.append(...nodes);
    }}
  />
));

export const FlowSlot = ({ slot }: Pick<CanvasViewContext, 'slot'>) => (
  <span data-northcx-canvas-flow="" data-northcx-canvas-slot="" ref={slot} />
);

export const optionsOf = (items: CanvasChildItem[]) =>
  items
    .filter((item) => item.tag === 'northcx-option')
    .map((item) => ({
      disabled: 'disabled' in item.attrs && item.attrs.disabled !== 'false',
      label: item.label,
      value: item.attrs.value ?? item.label,
    }));

export const asArray = (value: unknown): any[] => (Array.isArray(value) ? value : []);
