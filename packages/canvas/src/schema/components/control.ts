import type { CanvasComponentSpec } from '../types';
import { disabled, fieldLabel, optionValue, size } from './shared';

export const CANVAS_CONTROL_COMPONENTS: readonly CanvasComponentSpec[] = [
  {
    attributes: {
      block: { description: 'Full width.', type: 'boolean' },
      disabled,
      size,
      type: {
        description: 'Visual weight.',
        type: 'enum',
        values: ['primary', 'default', 'text', 'link'],
      },
      value: { description: 'Value sent with the change event when clicked.', type: 'string' },
    },
    category: 'control',
    children: 'content',
    description: 'Button. Clicking fires northcx-change with its value.',
    example: '<northcx-button type="primary" value="refresh">Recalculate</northcx-button>',
    tag: 'northcx-button',
  },
  {
    attributes: {
      label: fieldLabel,
      disabled,
      placeholder: { description: 'Placeholder text.', type: 'string' },
      size,
      value: optionValue,
    },
    category: 'control',
    children: 'options',
    description: 'Dropdown select with <northcx-option> children.',
    example:
      '<northcx-select id="range" value="30d"><northcx-option value="7d">7 days</northcx-option><northcx-option value="30d">30 days</northcx-option></northcx-select>',
    tag: 'northcx-select',
  },
  {
    attributes: { label: fieldLabel, disabled, size, value: optionValue },
    category: 'control',
    children: 'options',
    description: 'Segmented switch between a few views, with <northcx-option> children.',
    example:
      '<northcx-segmented id="view" value="chart"><northcx-option value="chart">Chart</northcx-option><northcx-option value="table">Table</northcx-option></northcx-segmented>',
    tag: 'northcx-segmented',
  },
  {
    attributes: { label: fieldLabel, disabled, value: optionValue },
    category: 'control',
    children: 'options',
    description: 'Radio group with <northcx-option> children.',
    example:
      '<northcx-radio-group value="a"><northcx-option value="a">A</northcx-option><northcx-option value="b">B</northcx-option></northcx-radio-group>',
    tag: 'northcx-radio-group',
  },
  {
    attributes: {
      disabled,
      value: { description: 'Option value.', required: true, type: 'string' },
    },
    category: 'control',
    children: 'content',
    description:
      'One option inside a select, segmented, radio group, chip select or combobox. Text content is the label.',
    example: '<northcx-option value="7d">7 days</northcx-option>',
    parents: [
      'northcx-select',
      'northcx-segmented',
      'northcx-radio-group',
      'northcx-chip-select',
      'northcx-combobox',
    ],
    tag: 'northcx-option',
  },
  {
    attributes: {
      checked: { description: 'On by default.', type: 'boolean' },
      disabled,
      label: { description: 'Label next to the switch.', type: 'string' },
    },
    category: 'control',
    children: 'none',
    description: 'On/off switch.',
    example: '<northcx-switch id="cached" label="Include cached" checked></northcx-switch>',
    tag: 'northcx-switch',
  },
  {
    attributes: {
      checked: { description: 'Checked by default.', type: 'boolean' },
      disabled,
    },
    category: 'control',
    children: 'content',
    description: 'Checkbox. Text content is the label.',
    example: '<northcx-checkbox id="opus" checked>Opus</northcx-checkbox>',
    tag: 'northcx-checkbox',
  },
  {
    attributes: {
      label: fieldLabel,
      disabled,
      placeholder: { description: 'Placeholder text.', type: 'string' },
      size,
      value: { description: 'Initial value.', type: 'string' },
    },
    category: 'control',
    children: 'none',
    description: 'Single-line text input.',
    example: '<northcx-input id="q" placeholder="Filter models"></northcx-input>',
    tag: 'northcx-input',
  },
  {
    attributes: {
      label: fieldLabel,
      disabled,
      max: { description: 'Maximum. Default 100.', type: 'number' },
      min: { description: 'Minimum. Default 0.', type: 'number' },
      step: { description: 'Step. Default 1.', type: 'number' },
      value: { description: 'Initial value.', type: 'number' },
    },
    category: 'control',
    children: 'none',
    description: 'Slider for a numeric parameter.',
    example: '<northcx-slider id="share" min="0" max="100" value="40"></northcx-slider>',
    tag: 'northcx-slider',
  },
  {
    attributes: {
      disabled,
      label: fieldLabel,
      placeholder: { description: 'Placeholder text.', type: 'string' },
      rows: { description: 'Visible lines. Default 3.', type: 'number' },
      value: { description: 'Initial value.', type: 'string' },
    },
    category: 'control',
    children: 'none',
    description: 'Multi-line text input. Fires northcx-change with the text as it is typed.',
    example:
      '<northcx-textarea id="notes" label="Notes" placeholder="Anything to add"></northcx-textarea>',
    tag: 'northcx-textarea',
  },
  {
    attributes: {
      disabled,
      label: fieldLabel,
      value: { description: 'JSON array of the selected option values.', type: 'json' },
    },
    category: 'control',
    children: 'options',
    description:
      'Multi-select chips with <northcx-option> children. Fires northcx-change with the array of selected values.',
    example:
      '<northcx-chip-select id="models" value=\'["opus"]\'><northcx-option value="opus">Opus</northcx-option><northcx-option value="sonnet">Sonnet</northcx-option></northcx-chip-select>',
    tag: 'northcx-chip-select',
  },
  {
    attributes: {
      disabled,
      label: fieldLabel,
      placeholder: { description: 'Placeholder text.', type: 'string' },
      value: { description: 'Initial date, YYYY-MM-DD.', type: 'string' },
    },
    category: 'control',
    children: 'none',
    description: 'Date picker. Fires northcx-change with the date as YYYY-MM-DD.',
    example:
      '<northcx-date-picker id="from" label="From" value="2026-10-01"></northcx-date-picker>',
    tag: 'northcx-date-picker',
  },
  {
    attributes: {
      disabled,
      label: fieldLabel,
      placeholder: { description: 'Placeholder text.', type: 'string' },
      value: optionValue,
    },
    category: 'control',
    children: 'options',
    description: 'Searchable dropdown for long option lists, with <northcx-option> children.',
    example:
      '<northcx-combobox id="team" placeholder="Find a team"><northcx-option value="core">Core</northcx-option><northcx-option value="growth">Growth</northcx-option></northcx-combobox>',
    tag: 'northcx-combobox',
  },
];
