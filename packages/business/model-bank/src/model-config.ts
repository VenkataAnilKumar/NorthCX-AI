import type { AiFullModelCard, AiModelType } from 'model-bank';
import { loadModels as loadModelBankModels, ModelProvider } from 'model-bank';

interface NorthCXModelConfig {
  models: AiFullModelCard[];
  planCardModels: string[];
  updatedAt?: string;
  version: number;
}

export interface NorthCXModelPricingContext {
  plan: string;
  scope: 'personal';
}

export interface NorthCXModelPricingOptions {
  pricingContext?: NorthCXModelPricingContext;
}

const getDefaultNorthCXModelConfig = (): NorthCXModelConfig => ({
  models: [],
  planCardModels: [],
  version: 1,
});

const loadNorthCXModelConfig = async (): Promise<NorthCXModelConfig> =>
  getDefaultNorthCXModelConfig();

export const loadModels = async (_options?: NorthCXModelPricingOptions) =>
  loadModelBankModels({
    providerLoaders: {
      [ModelProvider.NorthCX]: loadNorthCXModels,
    },
  });

const loadNorthCXModels = async (): Promise<AiFullModelCard[]> =>
  (await loadNorthCXModelConfig()).models;

export const loadNorthCXPlanCardModels = async (): Promise<string[]> =>
  (await loadNorthCXModelConfig()).planCardModels;

export const isNorthCXModelAvailable = (
  _id: string,
  _expectedType: AiModelType,
  _options?: {
    getUserEmail?: () => Promise<string | null | undefined>;
    userEmail?: string | null;
  },
): boolean => false;
