import type { CanvasComponentSpec } from '../types';
import { CANVAS_CODE_LANGUAGES, CANVAS_PALETTE, icon } from './shared';

export const CANVAS_TEXT_COMPONENTS: readonly CanvasComponentSpec[] = [
  {
    attributes: {
      title: { description: 'Bold first line.', type: 'string' },
      type: {
        description: 'Meaning of the message.',
        type: 'enum',
        values: ['info', 'success', 'warning', 'error'],
      },
    },
    category: 'text',
    children: 'content',
    description: 'Callout for a warning, a risk or a result the reader must not miss.',
    example:
      '<northcx-alert type="info" title="Cost is up 23%">Almost all from Opus.</northcx-alert>',
    tag: 'northcx-alert',
  },
  {
    attributes: {
      color: { description: 'Palette color.', type: 'enum', values: CANVAS_PALETTE },
    },
    category: 'text',
    children: 'content',
    description: 'Short label or status tag.',
    example: '<northcx-tag color="green">Stable</northcx-tag>',
    tag: 'northcx-tag',
  },
  {
    attributes: {
      count: { description: 'Number shown in the badge.', type: 'number' },
      status: {
        description: 'Status dot.',
        type: 'enum',
        values: ['success', 'processing', 'default', 'error', 'warning'],
      },
      text: { description: 'Text next to the status dot.', type: 'string' },
    },
    category: 'text',
    children: 'content',
    description: 'Status dot or count badge.',
    example: '<northcx-badge status="success" text="Healthy"></northcx-badge>',
    tag: 'northcx-badge',
  },
  {
    attributes: {
      filename: {
        description: 'File name shown in the header instead of the language.',
        type: 'string',
      },
      language: {
        description: `Code language or a common alias (ts, js, py, sh). Highlighted: ${CANVAS_CODE_LANGUAGES.join(', ')}; any other shows as plain text.`,
        type: 'string',
      },
    },
    category: 'text',
    children: 'text',
    description:
      'Code block with syntax highlighting and a copy button. The code is the text content: write < as &lt; and & as &amp;.',
    example:
      '<northcx-code language="ts">const ids: Array&lt;string&gt; = rows.map((row) =&gt; row.id);</northcx-code>',
    tag: 'northcx-code',
  },
  {
    attributes: {
      'action-label': {
        description: 'Label of a button; clicking it fires northcx-change with value "action".',
        type: 'string',
      },
      icon,
      'title': { description: 'Bold first line.', type: 'string' },
      'type': {
        description: 'Meaning. Omit for a neutral tip.',
        type: 'enum',
        values: ['info', 'success', 'warning', 'error'],
      },
    },
    category: 'text',
    children: 'content',
    description:
      'Highlighted tip or note. Neutral by default; use <northcx-alert> for risks and results the reader must not miss.',
    example:
      '<northcx-callout icon="lightbulb" title="Tip">Turn on prompt caching for review jobs.</northcx-callout>',
    tag: 'northcx-callout',
  },
  {
    attributes: {
      author: { description: 'Who said it.', type: 'string' },
      role: { description: 'Their role or source.', type: 'string' },
    },
    category: 'text',
    children: 'text',
    description: 'Pull quote with attribution: a testimonial, a review or a reviewer comment.',
    example:
      '<northcx-quote author="Ana Ruiz" role="CFO">Costs are finally predictable.</northcx-quote>',
    tag: 'northcx-quote',
  },
  {
    attributes: {
      keys: {
        description: 'JSON array of key names, e.g. ["Cmd","K"].',
        required: true,
        type: 'json',
      },
      label: { description: 'What the shortcut does.', type: 'string' },
    },
    category: 'text',
    children: 'none',
    description: 'Keyboard shortcut chips.',
    example: '<northcx-kbd keys=\'["Cmd","K"]\' label="Search"></northcx-kbd>',
    tag: 'northcx-kbd',
  },
  {
    attributes: {
      'description': { description: 'One or two lines.', type: 'string' },
      'domain': {
        description: 'Shown above the title. Default: the host of href.',
        type: 'string',
      },
      'href': { description: 'The URL.', required: true, type: 'string' },
      'image-src': { description: 'Thumbnail: a project image path.', type: 'string' },
      'title': { description: 'The page title.', required: true, type: 'string' },
    },
    category: 'text',
    children: 'none',
    description: 'Preview card for a link: domain, title, description and an optional thumbnail.',
    example:
      '<northcx-link-card href="https://example.com/docs" title="NorthCX docs" description="Guides and API reference"></northcx-link-card>',
    tag: 'northcx-link-card',
  },
  {
    attributes: {
      'action-label': {
        description: 'Label of a button; clicking it fires northcx-change with value "action".',
        type: 'string',
      },
      'description': { description: 'Hint under the title.', type: 'string' },
      icon,
      'title': { description: 'What is empty.', required: true, type: 'string' },
    },
    category: 'text',
    children: 'none',
    description: 'Empty or zero-results state. Use it only when the data really is empty.',
    example: '<northcx-empty icon="circle-check" title="No incidents this month"></northcx-empty>',
    tag: 'northcx-empty',
  },
  {
    attributes: {
      block: { description: 'Centered formula on its own line.', type: 'boolean' },
    },
    category: 'text',
    children: 'text',
    description:
      'TeX math formula typeset with KaTeX. The TeX is the text content: write < as &lt; and & as &amp;.',
    example: '<northcx-math block>\\text{cost} = \\sum_i p_i \\cdot t_i</northcx-math>',
    tag: 'northcx-math',
  },
];
