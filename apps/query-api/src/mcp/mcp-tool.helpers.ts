import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { isHiveAccountName, normalizeHiveAccountInput } from '@opden-data-layer/common';
import { z } from 'zod';
import {
  parseGovernanceOverlay,
  type GovernanceOverlay,
} from '../domain/governance/governance-overlay';
import type { McpToolDeps } from './mcp-tool.deps';

export const mcpLocaleContextFields = {
  locale: z
    .string()
    .default('en-US')
    .describe('Locale for content projection (e.g. en-US)'),
  viewer: z.string().optional().describe('Hive account name of the viewer'),
  governance_object_id: z
    .string()
    .optional()
    .describe('Governance object id override (X-Governance-Object-Id)'),
  governance_admin: z
    .string()
    .optional()
    .refine(
      (value) =>
        value === undefined ||
        value.trim().length === 0 ||
        isHiveAccountName(normalizeHiveAccountInput(value)),
      { message: 'governance_admin must be a valid Hive account name' },
    )
    .describe(
      'Hive account added to governance admins for this call: objects resolve as if this account were an admin (X-Governance-Admin)',
    ),
} as const;

export function withMcpLocaleContext<T extends z.ZodObject<z.ZodRawShape>>(
  schema: T,
): z.ZodObject<
  T['shape'] & {
    locale: (typeof mcpLocaleContextFields)['locale'];
    viewer: (typeof mcpLocaleContextFields)['viewer'];
    governance_object_id: (typeof mcpLocaleContextFields)['governance_object_id'];
    governance_admin: (typeof mcpLocaleContextFields)['governance_admin'];
  }
> {
  return schema.extend(mcpLocaleContextFields);
}

export function jsonToolResult(data: unknown): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

export function toolError(message: string): CallToolResult {
  return {
    content: [{ type: 'text', text: message }],
    isError: true,
  };
}

export function resolveMcpCountry(deps: McpToolDeps, override?: string): string | null {
  return deps.countryResolver.resolve(deps.clientIp, override);
}

/**
 * Governance overlay from tool arguments (`governance_object_id`, `governance_admin`).
 * `governance_admin` is already validated by the tool input schema.
 */
export function pickMcpGovernanceOverlay(args: {
  governance_object_id?: string;
  governance_admin?: string;
}): GovernanceOverlay | undefined {
  return parseGovernanceOverlay({
    objectId: args.governance_object_id,
    admin: args.governance_admin,
  });
}

export function pickMcpContext(args: {
  locale?: string;
  viewer?: string;
  governance_object_id?: string;
  governance_admin?: string;
}): {
  locale: string;
  viewerAccount?: string;
  governanceOverlay?: GovernanceOverlay;
} {
  return {
    locale: args.locale ?? 'en-US',
    viewerAccount: args.viewer?.trim() || undefined,
    governanceOverlay: pickMcpGovernanceOverlay(args),
  };
}
