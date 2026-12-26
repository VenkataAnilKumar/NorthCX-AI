import { type ToolStoreState } from '../../initialState';

const isPluginInstallLoading = (id: string) => (s: ToolStoreState) => s.pluginInstallLoading[id];

const getMCPConnectionTestState = (id: string) => (s: ToolStoreState) => ({
  error: s.mcpTestErrors[id],
  loading: s.mcpTestLoading[id] || false,
});

export const mcpStoreSelectors = {
  getMCPConnectionTestState,
  isPluginInstallLoading,
};
