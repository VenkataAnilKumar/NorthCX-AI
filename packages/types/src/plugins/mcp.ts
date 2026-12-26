import { z } from 'zod';

import type { CustomPluginMetadata, McpConnectVia } from '../tool/plugin';

/**
 * MCP client error categories. Owned here so shared packages don't reach into
 * the app-layer MCP lib; `src/libs/mcp` re-exports this for its own consumers.
 */
export type MCPErrorType =
  | 'CONNECTION_FAILED'
  | 'PROCESS_SPAWN_ERROR'
  | 'INITIALIZATION_TIMEOUT'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN_ERROR'
  | 'AUTHORIZATION_ERROR'
  /** The MCP server address resolves to a private/reserved IP refused by the SSRF policy */
  | 'SSRF_BLOCKED';

export interface MCPErrorInfoMetadata {
  errorLog?: string;

  /**
   * Original error message
   */
  originalError?: string;

  /**
   * MCP connection parameters
   */
  params?: {
    args?: string[];
    command?: string;
    type?: string;
  };
  /**
   * Process-related information
   */
  process?: {
    exitCode?: number;
    signal?: string;
  };

  /**
   * Step where the error occurred
   */
  step?: string;

  /**
   * Timestamp
   */
  timestamp?: number;
}
/**
 * Structured error information
 */
export interface MCPErrorInfo {
  /**
   * Core error message (user-friendly brief description)
   */
  message: string;

  /**
   * Structured error metadata
   */
  metadata?: MCPErrorInfoMetadata;

  /**
   * Error type
   */
  type: MCPErrorType;
}

export interface McpConnection {
  args?: string[];
  auth?: {
    accessToken?: string;
    token?: string;
    type: 'none' | 'bearer' | 'oauth2';
  };
  /**
   * The device a server that runs on the user's device (stdio, or HTTP reached
   * from the device) is pinned to. Absent: the device is picked automatically.
   */
  boundDeviceId?: string;
  // STDIO connection parameters
  command?: string;
  /** HTTP only: `device` reaches the server from the user's device (`McpConnectVia`). */
  connectVia?: McpConnectVia;
  env?: Record<string, string>;
  headers?: Record<string, string>;
  type: 'http' | 'stdio';
  // HTTP connection parameters
  url?: string;
}

// Test connection parameter type
export interface McpConnectionParams {
  connection: McpConnection;
  identifier: string;
  metadata?: CustomPluginMetadata;
}

// ============ Zod Schemas ============

/**
 * Zod schema for HTTP MCP authentication
 */
export const StreamableHTTPAuthSchema = z
  .object({
    accessToken: z.string().optional(), // OAuth2 Access Token
    token: z.string().optional(), // Bearer Token
    type: z.enum(['none', 'bearer', 'oauth2']),
  })
  .optional();

/**
 * Zod schema for getStreamableMcpServerManifest input
 */
export const GetStreamableMcpServerManifestInputSchema = z.object({
  auth: StreamableHTTPAuthSchema,
  headers: z.record(z.string(), z.string()).optional(),
  identifier: z.string(),
  metadata: z
    .object({
      avatar: z.string().optional(),
      description: z.string().optional(),
    })
    .optional(),
  url: z.string().url(),
});
