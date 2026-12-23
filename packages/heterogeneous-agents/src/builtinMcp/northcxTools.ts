import { z } from 'zod';

import { NORTHCX_EXEC_TOOL_NAME, NORTHCX_SEARCH_TOOL_NAME } from './constants';
import type { McpExtraTool, McpToolResult } from './NorthCXBuiltinMcpServer';

export { NORTHCX_EXEC_TOOL_NAME, NORTHCX_SEARCH_TOOL_NAME } from './constants';

export interface NorthCXToolCategory {
  apiCount: number;
  description: string;
  identifier: string;
  source: 'builtin' | 'connector';
  title: string;
}

export interface NorthCXToolEntry {
  api: string;
  description: string;
  identifier: string;
  parameters?: unknown;
  source: 'builtin' | 'connector';
  title: string;
}

export type NorthCXToolSearchResult =
  | { categories: NorthCXToolCategory[]; kind: 'categories' }
  | { kind: 'tools'; tools: NorthCXToolEntry[]; total: number };

export interface NorthCXToolExecResult {
  content: string;
  error?: { message: string; type?: string };
  success: boolean;
}

/**
 * How the producer reaches the NorthCX server for a run (`aiAgent.heteroToolSearch` /
 * `aiAgent.heteroToolExec`), with whatever credential that producer holds: the run's operation
 * token in `lh hetero exec`, the signed-in session on the desktop.
 */
export interface NorthCXToolPort {
  exec: (
    operationId: string,
    input: { api: string; arguments?: Record<string, unknown>; identifier: string },
  ) => Promise<NorthCXToolExecResult>;
  search: (
    operationId: string,
    input: { category?: string; limit?: number; query?: string },
  ) => Promise<NorthCXToolSearchResult>;
}

const SEARCH_DESCRIPTION = [
  'Search the NorthCX tools available to you in this conversation: the user’s connected apps',
  '(GitHub, Linear, Notion, … connectors) and NorthCX’s own capabilities (knowledge bases,',
  'documents, memory, tasks, projects, messages, image generation, …).',
  'Call it with no arguments to list the tool categories. Pass `query` (keywords) to find',
  'tools; pass `category` (a category identifier) to list that category’s tools. Each result',
  'gives the `identifier`, `api` and JSON Schema `parameters` to call it with northcx_exec.',
].join(' ');

const EXEC_DESCRIPTION = [
  'Run one NorthCX tool found with northcx_search. Pass its `identifier`, its `api` name and',
  '`arguments` matching its parameter schema. Search first when you do not already have the',
  'exact schema from an earlier search in this conversation.',
].join(' ');

const text = (value: string, isError = false): McpToolResult => ({
  content: [{ text: value, type: 'text' }],
  ...(isError && { isError: true }),
});

const errorMessage = (error: unknown) =>
  (error as { message?: string })?.message ?? String(error ?? 'Unknown error');

export const formatSearchResult = (result: NorthCXToolSearchResult): string => {
  if (result.kind === 'categories') {
    if (result.categories.length === 0)
      return 'No NorthCX tools are available to this agent in this conversation.';
    return [
      'NorthCX tool categories (pass one as `category`, or search with `query`):',
      ...result.categories.map(
        (category) =>
          `- ${category.identifier} (${category.source}, ${category.apiCount} tools): ${category.title}${
            category.description ? ` — ${category.description}` : ''
          }`,
      ),
    ].join('\n');
  }

  if (result.tools.length === 0)
    return 'No matching NorthCX tools. Try other keywords, or search with no arguments to list categories.';

  return JSON.stringify(
    {
      shown: result.tools.length,
      tools: result.tools.map(({ api, description, identifier, parameters }) => ({
        api,
        description,
        identifier,
        parameters,
      })),
      total: result.total,
    },
    null,
    2,
  );
};

/**
 * `northcx_search` and `northcx_exec`: two tools instead of the hundreds a run's NorthCX tool
 * set holds, so the agent's context carries a search box and a runner rather than every schema.
 */
export const buildNorthCXMcpTools = (port: NorthCXToolPort): McpExtraTool[] => [
  {
    description: SEARCH_DESCRIPTION,
    handler: async (operationId, args) => {
      try {
        const result = await port.search(operationId, {
          category: typeof args.category === 'string' ? args.category : undefined,
          limit: typeof args.limit === 'number' ? args.limit : undefined,
          query: typeof args.query === 'string' ? args.query : undefined,
        });
        return text(formatSearchResult(result));
      } catch (error) {
        return text(`NorthCX tool search failed: ${errorMessage(error)}`, true);
      }
    },
    inputSchema: {
      category: z
        .string()
        .optional()
        .describe('A category identifier from the category list, to list or search within it'),
      limit: z.number().int().min(1).max(20).optional().describe('Results to return (default 8)'),
      query: z.string().optional().describe('Keywords describing what you want to do'),
    },
    name: NORTHCX_SEARCH_TOOL_NAME,
    title: 'Search NorthCX tools',
  },
  {
    description: EXEC_DESCRIPTION,
    handler: async (operationId, args) => {
      const identifier = typeof args.identifier === 'string' ? args.identifier : '';
      const api = typeof args.api === 'string' ? args.api : '';
      if (!identifier || !api) return text('Both `identifier` and `api` are required.', true);
      const toolArgs =
        args.arguments && typeof args.arguments === 'object' && !Array.isArray(args.arguments)
          ? (args.arguments as Record<string, unknown>)
          : {};
      try {
        const result = await port.exec(operationId, { api, arguments: toolArgs, identifier });
        if (result.success) return text(result.content || '(no output)');
        return text(result.content || result.error?.message || 'The tool call failed.', true);
      } catch (error) {
        return text(`NorthCX tool call failed: ${errorMessage(error)}`, true);
      }
    },
    inputSchema: {
      api: z.string().describe('The tool’s `api` name from northcx_search'),
      arguments: z
        .record(z.string(), z.unknown())
        .optional()
        .describe('Arguments matching the tool’s parameter schema'),
      identifier: z.string().describe('The tool’s `identifier` from northcx_search'),
    },
    name: NORTHCX_EXEC_TOOL_NAME,
    title: 'Run a NorthCX tool',
  },
];
