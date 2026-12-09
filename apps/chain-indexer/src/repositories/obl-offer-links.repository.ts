import { Inject, Injectable, Logger } from '@nestjs/common';
import { OBJECT_TYPES, UPDATE_TYPES } from '@opden-data-layer/core';
import type { Kysely } from 'kysely';

import type { Database } from '../database';
import { KYSELY } from '../database';

export type DbExecutor = Kysely<Database>;

const WRAPPER_OBJECT_TYPES = [OBJECT_TYPES.SIGNED_OFFER, OBJECT_TYPES.SIGNED_REQUEST];

/**
 * Links between signed offer / request wrapper objects and OBL offers.
 *
 * A link is an `oblOffer` update (value = `offer_id`) written by the wrapper's creator that the
 * creator has not voted `against`. Only the creator can write or vote on a wrapper
 * (`SignedOfferWriteGuard`), so that vote alone decides whether the link holds.
 *
 * Reads re-throw: the callers enforce chain rules (one wrapper per offer, who may rate) and must
 * not treat a database failure as "no link".
 * @see docs/spec/obl/offer-objects.md
 */
@Injectable()
export class OblOfferLinksRepository {
  private readonly logger = new Logger(OblOfferLinksRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  executor(trx?: DbExecutor): DbExecutor {
    return trx ?? this.db;
  }

  /** Wrapper object that holds the link to `offerId`, oldest link first; null when unlinked. */
  async findLinkedObjectId(
    offerId: string,
    options: { excludeUpdateId?: string } = {},
    trx?: DbExecutor,
  ): Promise<string | null> {
    try {
      let query = this.linkedUpdatesQuery(trx)
        .where('ou.value_text', '=', offerId)
        .select('ou.object_id')
        .orderBy('ou.event_seq', 'asc')
        .limit(1);
      if (options.excludeUpdateId) {
        query = query.where('ou.update_id', '!=', options.excludeUpdateId);
      }
      const row = await query.executeTakeFirst();
      return row?.object_id ?? null;
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  /** True when `account` is a party of a contract on any offer linked to `objectId`. */
  async hasContractOnLinkedOffers(
    objectId: string,
    account: string,
    trx?: DbExecutor,
  ): Promise<boolean> {
    try {
      const linkedOfferIds = this.linkedUpdatesQuery(trx)
        .where('ou.object_id', '=', objectId)
        .select('ou.value_text');
      const row = await this.executor(trx)
        .selectFrom('obl_contracts as c')
        .where('c.offer_id', 'in', linkedOfferIds)
        .where((eb) => eb.or([eb('c.client', '=', account), eb('c.provider', '=', account)]))
        .select('c.contract_id')
        .limit(1)
        .executeTakeFirst();
      return row !== undefined;
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  private linkedUpdatesQuery(trx?: DbExecutor) {
    return this.executor(trx)
      .selectFrom('object_updates as ou')
      .innerJoin('objects_core as oc', 'oc.object_id', 'ou.object_id')
      .where('ou.update_type', '=', UPDATE_TYPES.OBL_OFFER)
      .where('oc.object_type', 'in', WRAPPER_OBJECT_TYPES)
      .whereRef('ou.creator', '=', 'oc.creator')
      .where(({ not, exists, selectFrom }) =>
        not(
          exists(
            selectFrom('validity_votes as vv')
              .select('vv.update_id')
              .whereRef('vv.update_id', '=', 'ou.update_id')
              .whereRef('vv.voter', '=', 'oc.creator')
              .where('vv.vote', '=', 'against'),
          ),
        ),
      );
  }
}
