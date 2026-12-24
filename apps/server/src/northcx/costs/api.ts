import type {
  AgentServer,
  NorthCXCosts,
  NorthCXLimitsInput,
  NorthCXPriceInput,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const PRICES = '/v1/models/prices';

/** What the agent server offers the page about AI costs. */
export class CostsApi extends NorthCXClient {
  costs = async (days: number): Promise<NorthCXCosts> => {
    const [usage, prices] = await Promise.all([
      this.request<AgentServer.Usage>(`/v1/usage?days=${days}`),
      this.request<AgentServer.ModelPriceList>(PRICES),
    ]);
    return { ...usage, prices };
  };

  removeLimits = async () => {
    await this.request('/v1/budgets', undefined, { method: 'DELETE' });
  };

  removePrice = async (model: string) => {
    await this.request(`${PRICES}?${new URLSearchParams({ model })}`, undefined, {
      method: 'DELETE',
    });
  };

  saveLimits = async (input: NorthCXLimitsInput) => {
    await this.request('/v1/budgets', input, { method: 'PUT' });
  };

  savePrice = async (input: NorthCXPriceInput) => {
    await this.request(PRICES, input satisfies AgentServer.ModelPriceBody, { method: 'PUT' });
  };
}
