import { z } from 'zod';
import './registry';

/**
 * `X-Governance-Admin` request header, documented next to every `X-Governance-Object-Id`.
 * @see docs/apps/query-api/spec/governance-headers.md
 */
export const governanceAdminHeader = z.string().optional().openapi({
  description:
    'Optional Hive account added to the governance `admins` for this request: objects resolve as if this account were a governance admin (its validity and rank votes decide). Combines with `X-Governance-Object-Id`; does not change mutes or hidden posts. A value that is not a valid Hive account name returns 400.',
  example: 'alice',
});
