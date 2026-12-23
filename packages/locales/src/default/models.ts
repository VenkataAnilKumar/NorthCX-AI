import { NORTHCX_DEFAULT_MODEL_LIST } from 'model-bank';

import { modelDescriptionOverrides } from '../modelDescriptionOverrides';
import { northcxHubOnlineModelDescriptions } from '../northcxOnlineModelDescriptions';

const locales: Record<`${string}.description`, string> = {};

NORTHCX_DEFAULT_MODEL_LIST.forEach((model) => {
  if (!model.description) return;

  locales[`${model.id}.description`] = model.description;
});

Object.assign(locales, modelDescriptionOverrides);
Object.assign(locales, northcxHubOnlineModelDescriptions);

export default locales;
