import { useAgentStore } from '@/store/agent';
import { builtinAgentSelectors } from '@/store/agent/selectors';

/** The main agent a new project starts with: the workspace inbox agent, NorthCXAI. */
export const useDefaultMainAgent = () => useAgentStore(builtinAgentSelectors.inboxAgentId);
