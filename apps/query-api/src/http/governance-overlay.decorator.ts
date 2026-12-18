import {
  BadRequestException,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import {
  InvalidGovernanceAdminError,
  parseGovernanceOverlay,
  type GovernanceOverlay,
} from '../domain/governance/governance-overlay';

/** Lowercase header names as seen on `IncomingMessage.headers`. */
export const GOVERNANCE_OBJECT_ID_HEADER = 'x-governance-object-id';
export const GOVERNANCE_ADMIN_HEADER = 'x-governance-admin';

type HeaderBag = Record<string, string | string[] | undefined>;

function headerValue(raw: string | string[] | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * Reads the governance overlay headers. Throws `BadRequestException` when `X-Governance-Admin`
 * is not a valid Hive account name.
 */
export function readGovernanceOverlayHeaders(
  headers: HeaderBag | undefined,
): GovernanceOverlay | undefined {
  try {
    return parseGovernanceOverlay({
      objectId: headerValue(headers?.[GOVERNANCE_OBJECT_ID_HEADER]),
      admin: headerValue(headers?.[GOVERNANCE_ADMIN_HEADER]),
    });
  } catch (error) {
    if (error instanceof InvalidGovernanceAdminError) {
      throw new BadRequestException(
        'X-Governance-Admin must be a valid Hive account name',
      );
    }
    throw error;
  }
}

/**
 * Optional per-request governance overlay from `X-Governance-Object-Id` and `X-Governance-Admin`.
 * @see docs/apps/query-api/spec/governance-headers.md
 */
export const ReqGovernanceOverlay = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): GovernanceOverlay | undefined => {
    const request = ctx.switchToHttp().getRequest<{ headers?: HeaderBag }>();
    return readGovernanceOverlayHeaders(request.headers);
  },
);
