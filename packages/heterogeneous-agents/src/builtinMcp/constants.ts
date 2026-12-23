import { ASK_USER_MCP_SERVER_NAME } from '../askUser/constants';

/** Read-only tool discovery API mounted on the `northcx_cc` builtin MCP server. */
export const NORTHCX_SEARCH_TOOL_NAME = 'northcx_search';

/** Tool execution bridge API mounted on the `northcx_cc` builtin MCP server. */
export const NORTHCX_EXEC_TOOL_NAME = 'northcx_exec';

/** Full Claude Code wire name for {@link NORTHCX_SEARCH_TOOL_NAME}. */
export const NORTHCX_SEARCH_TOOL_FULL_NAME = `mcp__${ASK_USER_MCP_SERVER_NAME}__${NORTHCX_SEARCH_TOOL_NAME}`;

/**
 * Claude Code `--allowed-tools` pattern matching every tool on NorthCX's
 * builtin `northcx_cc` MCP server. Claude Code's allow rules require an explicit
 * server prefix (`mcp__<server>__*`) and ignore bare `mcp__*`.
 */
export const NORTHCX_CC_MCP_ALLOW_PATTERN = `mcp__${ASK_USER_MCP_SERVER_NAME}__*`;
