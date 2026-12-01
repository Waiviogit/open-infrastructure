import type { McpGetGuide } from '@opden-data-layer/clients';

export const QUERY_MCP_PATH = 'mcp';
export const QUERY_MCP_PUBLIC_PATH = '/query/mcp';
export const KNOWLEDGE_MCP_PUBLIC_PATH = '/mcp';

/** Answer to a plain GET on the MCP URL. @see docs/deployment/mcp-endpoints.md */
export const QUERY_MCP_GET_GUIDE: McpGetGuide = {
  serverName: 'odl-query',
  title: 'ODL Query MCP server (live data)',
  summary:
    'Read-only live data mirror of query-api: objects, users, feeds, posts, Favorites, currency rates. Returns current platform state, not documentation. Public; without an API key requests are rate limited per IP.',
  firstSteps: [
    'Optional, for a higher limit: create an API key at `/api-keys` on the site (sign in with Hive) and send it with every request as header `X-API-Key: opin_sk_…`, or as `Authorization: Bearer opin_sk_…` if your client only accepts a bearer token.',
    'POST `initialize` and read `result.instructions` (decision table: intent → tool).',
    'Read resource `odl-query://routing`, then `odl-query://catalog/tools` for the full tool list.',
    'Pass `locale` / `viewer` as tool arguments; they replace HTTP headers.',
    'To learn how a feature works, use the knowledge MCP below, not search here.',
  ],
  related: [
    {
      title: 'Docs, specs and skills (knowledge)',
      path: KNOWLEDGE_MCP_PUBLIC_PATH,
    },
  ],
};
