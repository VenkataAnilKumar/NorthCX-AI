import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useAccessKeys = () => useClientDataSWR(['northcx', 'accessKeys'], api.accessKeys);
