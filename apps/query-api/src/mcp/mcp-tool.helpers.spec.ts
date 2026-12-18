import { z } from 'zod';
import { pickMcpContext, withMcpLocaleContext } from './mcp-tool.helpers';

describe('MCP governance context', () => {
  const schema = withMcpLocaleContext(z.object({ object_id: z.string() }));

  it('accepts a valid governance_admin and maps it to the overlay', () => {
    const args = schema.parse({ object_id: 'o1', governance_admin: '@Grampa' });

    expect(pickMcpContext(args).governanceOverlay).toEqual({ admin: 'grampa' });
  });

  it('combines governance_object_id and governance_admin', () => {
    const args = schema.parse({
      object_id: 'o1',
      governance_object_id: 'gov-1',
      governance_admin: 'alice',
    });

    expect(pickMcpContext(args).governanceOverlay).toEqual({
      objectId: 'gov-1',
      admin: 'alice',
    });
  });

  it('rejects an invalid governance_admin', () => {
    expect(
      schema.safeParse({ object_id: 'o1', governance_admin: 'Not_Valid!' })
        .success,
    ).toBe(false);
  });

  it('has no overlay without governance arguments', () => {
    expect(
      pickMcpContext(schema.parse({ object_id: 'o1' })).governanceOverlay,
    ).toBeUndefined();
  });
});
