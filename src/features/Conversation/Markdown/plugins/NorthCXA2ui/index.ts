import { type MarkdownElement } from '../type';
import { NORTHCX_A2UI_TAG, remarkA2uiFence } from './remarkA2uiFence';
import Component from './Render';

const NorthCXA2uiElement: MarkdownElement = {
  Component,
  remarkPlugin: remarkA2uiFence,
  scope: 'assistant',
  tag: NORTHCX_A2UI_TAG,
};

export default NorthCXA2uiElement;
