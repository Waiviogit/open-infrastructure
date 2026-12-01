/** Who made a request, as far as rate limiting is concerned. */
export type CallerIdentity =
  | { kind: 'internal' }
  | { kind: 'account'; account: string; via: 'api-key' | 'jwt'; keyId?: string }
  /** `ipSubject` is a sha256 of the IPv4 address or IPv6 /64 prefix (`unknown` without an IP). */
  | { kind: 'anonymous'; ipSubject: string };

export type CountedIdentity = Exclude<CallerIdentity, { kind: 'internal' }>;

export interface RateLimitSubject {
  kind: 'acct' | 'ip';
  id: string;
}

export function rateLimitSubjectOf(identity: CountedIdentity): RateLimitSubject {
  return identity.kind === 'account'
    ? { kind: 'acct', id: identity.account }
    : { kind: 'ip', id: identity.ipSubject };
}

/** A presented API key is malformed, unknown, revoked or has a wrong secret. */
export class ApiKeyInvalidError extends Error {
  constructor() {
    super('api_key_invalid');
    this.name = 'ApiKeyInvalidError';
  }
}
