import { QUERY_API_MCP_INSTRUCTIONS } from './mcp-instructions';

describe('QUERY_API_MCP_INSTRUCTIONS', () => {
  it('distinguishes live data from knowledge-api', () => {
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('**not** knowledge-api');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('search_knowledge');
  });

  it('includes decision table tools', () => {
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('resolve_object');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('discover_objects');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('get_post_discussion');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('get_user_authority_grantors');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('get_user_authority_grantees');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('post_user_hive_deposit_create');
  });

  it('explains how to send an API key', () => {
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('X-API-Key');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('Authorization: Bearer opin_sk_');
  });

  it('documents context params', () => {
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('governance_object_id');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('governance_admin');
    expect(QUERY_API_MCP_INSTRUCTIONS).toContain('odl-query://routing');
  });
});
