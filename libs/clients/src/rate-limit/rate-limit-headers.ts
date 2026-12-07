import type { RateLimitDecision } from './rate-limit-decision';

/** The part of an HTTP response the headers are written to (Express `Response` fits). */
export interface HeaderWritable {
  setHeader(name: string, value: string): unknown;
}

/** `RateLimit-*` headers of the more constrained window (docs/spec/rate-limiting.md). */
export function setRateLimitHeaders(
  res: HeaderWritable,
  decision: RateLimitDecision,
): void {
  res.setHeader('RateLimit-Limit', String(decision.limit));
  res.setHeader('RateLimit-Remaining', String(decision.remaining));
  res.setHeader('RateLimit-Reset', String(decision.resetSec));
}
