import type { NorthCXDefaultAiModelListItem, Pricing } from 'model-bank';

import type { ModelPricingContext } from '../types';

interface BusinessModelConfigModule {
  loadModels: (options?: {
    pricingContext?: ModelPricingContext;
  }) => Promise<NorthCXDefaultAiModelListItem[]>;
}

/**
 * Find the model card that prices `model`:
 * 1. First try the specified provider
 * 2. If not found, try other providers with the same model name
 *
 * TODO: Add a fallback provider priority list. When no provider is specified,
 * first try official providers, then other providers. Same applies to getFallbackModelProperty
 */
const findModelCard = async (
  model: string,
  provider: string | undefined,
  pricingContext: ModelPricingContext | undefined,
  hasProperty: (card: NorthCXDefaultAiModelListItem) => boolean,
): Promise<NorthCXDefaultAiModelListItem | undefined> => {
  const { loadModels } =
    (await import('@northcx/business-model-bank/model-config')) as BusinessModelConfigModule;
  const models = await loadModels(pricingContext ? { pricingContext } : undefined);

  if (provider) {
    const exactMatch = models.find((m) => m.id === model && m.providerId === provider);
    if (exactMatch && hasProperty(exactMatch)) return exactMatch;
  }

  const fallbackMatch = models.find((m) => m.id === model);
  return fallbackMatch && hasProperty(fallbackMatch) ? fallbackMatch : undefined;
};

export async function getModelPricing(
  model: string,
  provider?: string,
  pricingContext?: ModelPricingContext,
): Promise<Pricing | undefined> {
  const card = await findModelCard(model, provider, pricingContext, (m) => !!m.pricing);
  return card?.pricing;
}

/**
 * Model type (`chat`, `decision`, …) of the model-bank card for `model`, resolved like
 * {@link getModelPricing}. Undefined when model-bank does not list the model.
 */
export async function getModelType(
  model: string,
  provider?: string,
  pricingContext?: ModelPricingContext,
): Promise<NorthCXDefaultAiModelListItem['type'] | undefined> {
  const card = await findModelCard(model, provider, pricingContext, (m) => !!m.type);
  return card?.type;
}
