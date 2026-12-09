import { Inject, Injectable } from '@nestjs/common';

export interface WriteGuardContext {
  action: 'update_create' | 'update_vote' | 'rank_vote';
  object_type: string;
  object_id: string;
  object_creator: string;
  /** Hive account that signed the event. */
  event_creator: string;
  /** update_create: the new update's type; update_vote / rank_vote: the voted update's type. */
  update_type?: string;
  /** update_vote / rank_vote: the voted update. */
  update_id?: string;
  /** update_create: raw `value_text` from the payload (not yet schema-validated). */
  value_text?: unknown;
  /** update_vote: `for` / `against` / `remove`. */
  vote?: string;
}

export type WriteGuardResult = string | null;

export interface WriteGuard {
  /** Return true if this guard applies to the given context. */
  supports(ctx: WriteGuardContext): boolean;
  /** Return null if allowed, or a rejection reason string if blocked. */
  check(ctx: WriteGuardContext): WriteGuardResult | Promise<WriteGuardResult>;
}

export const WRITE_GUARDS = Symbol('WRITE_GUARDS');

@Injectable()
export class WriteGuardRunner {
  constructor(@Inject(WRITE_GUARDS) private readonly guards: WriteGuard[]) {}

  async check(ctx: WriteGuardContext): Promise<WriteGuardResult> {
    for (const guard of this.guards) {
      if (guard.supports(ctx)) {
        const rejection = await guard.check(ctx);
        if (rejection) return rejection;
      }
    }
    return null;
  }
}
