/**
 * NorthCX Skill Server connection status
 */
export enum NorthCXSkillStatus {
  /** Connected and ready to use */
  CONNECTED = 'connected',
  /** Connecting */
  CONNECTING = 'connecting',
  /** Connection failed or token expired */
  ERROR = 'error',
  /** Not connected */
  NOT_CONNECTED = 'not_connected',
}

/**
 * NorthCX Skill Tool definition (from Market API)
 */
export interface NorthCXSkillTool {
  /** Tool description */
  description?: string;
  /** JSON Schema for tool input */
  inputSchema: {
    additionalProperties?: boolean;
    properties?: Record<string, any>;
    required?: string[];
    type: string;
  };
  /** Tool name */
  name: string;
}

/**
 * NorthCX Skill Provider definition (from Market API)
 */
export interface NorthCXSkillProvider {
  /** Provider icon URL */
  icon?: string;
  /** Provider ID (e.g., 'linear', 'github') */
  id: string;
  /** Display name */
  name: string;
  /** Whether token refresh is supported */
  refreshSupported?: boolean;
  /** Provider type */
  type?: 'mcp' | 'rest';
}

/**
 * The member whose personal authorization a workspace uses for a provider,
 * instead of an authorization of its own.
 */
export interface NorthCXSkillConnectionReference {
  /** The member's display name on the market, when known */
  sourceDisplayName?: string | null;
  /** The member's user id, to look up their workspace profile */
  sourceUserId?: string | null;
}

/**
 * NorthCX Skill Server instance (user-connected provider)
 */
export interface NorthCXSkillServer {
  /** Cache timestamp */
  cachedAt?: number;
  /** Error message */
  errorMessage?: string;
  /** Provider icon URL */
  icon?: string;
  /** Provider ID (e.g., 'linear') */
  identifier: string;
  /** Whether authenticated */
  isConnected: boolean;
  /** Provider display name */
  name: string;
  /** Provider username (e.g., GitHub username) */
  providerUsername?: string;
  /**
   * Workspace only: the connection is a member's personal authorization the
   * workspace keeps using, not one the workspace granted itself.
   */
  reference?: NorthCXSkillConnectionReference;
  /**
   * Personal space only: ids of the workspaces that use this authorization, so
   * disconnecting it can say which workspaces lose it.
   */
  referencedByWorkspaceIds?: string[];
  /** Authorized scopes */
  scopes?: string[];
  /** Connection status */
  status: NorthCXSkillStatus;
  /** Token expiration time */
  tokenExpiresAt?: string;
  /** Tool list (available after connection) */
  tools?: NorthCXSkillTool[];
}

/**
 * Parameters for calling NorthCX Skill tool
 */
export interface CallNorthCXSkillToolParams {
  /** Agent the call runs for, so the server checks that agent's connector settings */
  agentId?: string;
  /** Tool arguments */
  args?: Record<string, unknown>;
  /** Provider ID (e.g., 'linear') */
  provider: string;
  /** Tool name */
  toolName: string;
  /** Topic ID from message context (not global active state) */
  topicId?: string;
}

/**
 * Result of calling NorthCX Skill tool
 */
export interface CallNorthCXSkillToolResult {
  /** Return data */
  data?: any;
  /** Error message */
  error?: string;
  /** Error code */
  errorCode?: string;
  /** Whether successful */
  success: boolean;
}
