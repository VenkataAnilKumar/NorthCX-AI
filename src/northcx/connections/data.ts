import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

const REFRESH = { refreshInterval: 15_000 };

export const useChannels = () => useClientDataSWR(['northcx', 'channels'], api.channels, REFRESH);

export const useEmailChannel = () =>
  useClientDataSWR(['northcx', 'emailChannel'], api.emailChannel, REFRESH);

export const useShop = () => useClientDataSWR(['northcx', 'shop'], api.shop, REFRESH);

export const useSystems = () => useClientDataSWR(['northcx', 'systems'], api.systems, REFRESH);
