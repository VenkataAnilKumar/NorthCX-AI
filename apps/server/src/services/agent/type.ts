import { type NorthCXAgentConfig } from '@/types/agent';

export interface UpdateAgentResult {
  agent?: NorthCXAgentConfig;
  success: boolean;
}
