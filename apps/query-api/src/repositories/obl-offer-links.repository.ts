import { Inject, Injectable, Logger } from '@nestjs/common';
import { OBJECT_TYPES, UPDATE_TYPES } from '@opden-data-layer/core';
import type { Kysely } from 'kysely';

import type { Database } from '../database';
import { KYSELY } from '../database';

const WRAPPER_OBJECT_TYPES = [OBJECT_TYPES.SIGNED_OFFER, OBJECT_TYPES.SIGNED_REQUEST];

/**
 * Read side of links between signed offer / request wrapper objects and OBL offers.
 * A link is an `oblOffer` update by the wrapper's creator that the creator has not voted
 * `against`; same rule as chain-indexer `OblOfferLinksRepository`.
 * @see docs/spec/obl/offer-objects.md
 */
@Injectable()
export class OblOfferLinksRepository {
  private readonly logger = new Logger(OblOfferLinksRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** offer_id → wrapper object_id (oldest valid link) for the given offers. */
  async findObjectIdsByOfferIds(offerIds: readonly string[]): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (offerIds.length === 0) {
      return result;
    }
    try {
      const rows = await this.linkedUpdatesQuery()
        .where('ou.value_text', 'in', [...offerIds])
        .select(['ou.value_text as offer_id', 'ou.object_id'])
        .orderBy('ou.event_seq', 'asc')
        .execute();
      for (const row of rows) {
        if (row.offer_id && !result.has(row.offer_id)) {
          result.set(row.offer_id, row.object_id);
        }
      }
      return result;
    } catch (e) {
      this.logger.error((e as Error).message);
      return result;
    }
  }

  /** Offer ids linked to a wrapper, in link order. */
  async listLinkedOfferIds(objectId: string): Promise<string[]> {
    try {
      const rows = await this.linkedUpdatesQuery()
        .where('ou.object_id', '=', objectId)
        .select('ou.value_text as offer_id')
        .orderBy('ou.event_seq', 'asc')
        .execute();
      return rows.flatMap((row) => (row.offer_id ? [row.offer_id] : []));
    } catch (e) {
      this.logger.error((e as Error).message);
      return [];
    }
  }

  /** Of `offerIds`, those on which `account` is a contract party (client or provider). */
  async listOfferIdsWithContractParty(
    offerIds: readonly string[],
    account: string,
  ): Promise<string[]> {
    if (offerIds.length === 0) {
      return [];
    }
    try {
      const rows = await this.db
        .selectFrom('obl_contracts')
        .where('offer_id', 'in', [...offerIds])
        .where((eb) => eb.or([eb('client', '=', account), eb('provider', '=', account)]))
        .select('offer_id')
        .distinct()
        .execute();
      return rows.map((row) => row.offer_id);
    } catch (e) {
      this.logger.error((e as Error).message);
      return [];
    }
  }

  private linkedUpdatesQuery() {
    return this.db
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
