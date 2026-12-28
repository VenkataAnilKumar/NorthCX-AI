export interface MCPStoreState {
  mcpTestErrors: Record<string, string>;
  mcpTestLoading: Record<string, boolean>;
}

export const initialMCPStoreState: MCPStoreState = {
  mcpTestErrors: {},
  mcpTestLoading: {},
};
