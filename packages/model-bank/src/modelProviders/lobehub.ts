import { BRANDING_NAME } from '@northcx/business-const';

import type { ModelProviderCard } from '../types';

/** Models this deployment serves itself. Off unless business features are on. */
const LobeHub: ModelProviderCard = {
  chatModels: [],
  enabled: true,
  id: 'lobehub',
  name: BRANDING_NAME,
  settings: {
    modelEditable: false,
    showAddNewModel: false,
    showModelFetcher: false,
  },
  showConfig: false,
  url: '',
};

export default LobeHub;

export const planCardModels = [
  'deepseek-v4-pro',
  'claude-sonnet-4-6',
  'gemini-3.1-pro-preview',
  'gpt-5.5',
];
