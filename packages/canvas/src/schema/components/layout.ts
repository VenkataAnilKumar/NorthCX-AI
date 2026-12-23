import type { CanvasComponentSpec } from '../types';
import { gap, icon } from './shared';

export const CANVAS_LAYOUT_COMPONENTS: readonly CanvasComponentSpec[] = [
  {
    attributes: {
      align: {
        description: 'Cross-axis alignment.',
        type: 'enum',
        values: ['start', 'center', 'end', 'stretch', 'baseline'],
      },
      gap,
      horizontal: { description: 'Lay children out in a row.', type: 'boolean' },
      justify: {
        description: 'Main-axis distribution.',
        type: 'enum',
        values: ['start', 'center', 'end', 'space-between', 'space-around'],
      },
      wrap: { description: 'Wrap children onto new lines.', type: 'boolean' },
    },
    category: 'layout',
    children: 'content',
    description: 'Flex container. Vertical by default.',
    example: '<northcx-flex horizontal gap="12" align="center">…</northcx-flex>',
    tag: 'northcx-flex',
  },
  {
    attributes: {
      'gap': gap,
      'max-item-width': {
        description: 'Maximum item width in px before wrapping to more columns.',
        type: 'number',
      },
      'columns': {
        description: 'Number of columns. Steps down on narrow pages: 4 → 2, 3 → 2, all → 1.',
        type: 'enum',
        values: ['1', '2', '3', '4'],
      },
      'rows': { description: 'Deprecated alias of columns.', type: 'number' },
    },
    category: 'layout',
    children: 'content',
    description: 'Responsive grid. Use for stat rows and card grids.',
    example: '<northcx-grid columns="3" gap="12">…</northcx-grid>',
    tag: 'northcx-grid',
  },
  {
    attributes: {
      padding: { description: 'Inner padding in px. Default 16.', type: 'number' },
      title: { description: 'Card title.', type: 'string' },
      variant: {
        description: 'Surface style.',
        type: 'enum',
        values: ['outlined', 'filled', 'borderless'],
      },
    },
    category: 'layout',
    children: 'content',
    description: 'Card surface that groups related content.',
    example: '<northcx-card title="By model">…</northcx-card>',
    tag: 'northcx-card',
  },
  {
    attributes: {
      dashed: { description: 'Dashed line.', type: 'boolean' },
    },
    category: 'layout',
    children: 'none',
    description: 'Horizontal divider between sections.',
    example: '<northcx-divider></northcx-divider>',
    tag: 'northcx-divider',
  },
  {
    attributes: {
      value: { description: 'Key of the active tab.', type: 'string' },
    },
    category: 'layout',
    children: 'options',
    description: 'Tabs. Each <northcx-tab> child is one panel.',
    example:
      '<northcx-tabs value="model"><northcx-tab value="model" label="By model">…</northcx-tab><northcx-tab value="team" label="By team">…</northcx-tab></northcx-tabs>',
    tag: 'northcx-tabs',
  },
  {
    attributes: {
      label: { description: 'Tab label.', required: true, type: 'string' },
      value: { description: 'Tab key.', required: true, type: 'string' },
    },
    category: 'layout',
    children: 'content',
    description: 'One tab panel inside <northcx-tabs>.',
    example: '<northcx-tab value="model" label="By model">…</northcx-tab>',
    parents: ['northcx-tabs'],
    tag: 'northcx-tab',
  },
  {
    attributes: {},
    category: 'layout',
    children: 'options',
    description: 'Collapsible sections. Each <northcx-accordion-item> child is one section.',
    example:
      '<northcx-accordion><northcx-accordion-item title="Method">…</northcx-accordion-item></northcx-accordion>',
    tag: 'northcx-accordion',
  },
  {
    attributes: {
      open: { description: 'Expanded by default.', type: 'boolean' },
      title: { description: 'Section title.', required: true, type: 'string' },
    },
    category: 'layout',
    children: 'content',
    description: 'One collapsible section inside <northcx-accordion>.',
    example: '<northcx-accordion-item title="Method" open>…</northcx-accordion-item>',
    parents: ['northcx-accordion'],
    tag: 'northcx-accordion-item',
  },
  {
    attributes: {
      description: { description: 'Muted line under the title.', type: 'string' },
      eyebrow: {
        description: 'Small label above the title, e.g. a period or a category.',
        type: 'string',
      },
      icon,
      title: { description: 'Section title.', required: true, type: 'string' },
    },
    category: 'layout',
    children: 'content',
    description:
      'A titled section of the page with its content. Use it for the main parts of a long page, not around every block.',
    example:
      '<northcx-section eyebrow="October" title="Cost by team" description="All teams, USD">…</northcx-section>',
    tag: 'northcx-section',
  },
];
