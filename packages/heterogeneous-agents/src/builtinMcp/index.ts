/**
 * Producer-side MCP server the desktop exposes to external CLI agents (CC).
 * One process-wide HTTP server, per-op routing via `?op=<opId>`; hosts the
 * built-in tool surface: `ask_user_question` (AskUserQuestion replacement)
 * plus any producer-mounted extra tools (e.g. in-app browser control).
 */
export {
  CallerToolBridge,
  type CallerToolBridgeOptions,
  type CallerToolCancelReason,
  type CallerToolImage,
  type CallerToolResult,
  DEFAULT_CALLER_TOOL_TIMEOUT_MS,
  formatCallerToolResult,
} from './CallerToolBridge';
export {
  type McpExtraTool,
  type McpToolResult,
  NorthCXBuiltinMcpServer,
  type NorthCXBuiltinMcpServerOptions,
  type RegisterOperationOptions,
  type StartedServer,
} from './NorthCXBuiltinMcpServer';
export {
  buildNorthCXMcpTools,
  formatSearchResult,
  NORTHCX_EXEC_TOOL_NAME,
  NORTHCX_SEARCH_TOOL_NAME,
  type NorthCXToolCategory,
  type NorthCXToolEntry,
  type NorthCXToolExecResult,
  type NorthCXToolPort,
  type NorthCXToolSearchResult,
} from './northcxTools';
