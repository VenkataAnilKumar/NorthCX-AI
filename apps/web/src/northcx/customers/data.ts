import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useCustomersEnabled = () =>
  useClientDataSWR(['northcx', 'customersEnabled'], api.customersEnabled);
