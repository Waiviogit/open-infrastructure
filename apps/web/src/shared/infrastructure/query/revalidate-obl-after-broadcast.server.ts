'use server';

/**
 * Public Server Action endpoints: each one returns without a session, so an anonymous caller
 * cannot reset query-api caches of any account or object at will.
 */
import { updateTag } from 'next/cache';
import { getRequestUser } from '@/shared/infrastructure/auth/get-request-user.server';

import { queryApiCacheTags } from './query-api-cache-tags';

export async function revalidateOblAfterBroadcast(
  account: string,
  counterparty?: string,
  options?: {
    /** Offer whose own reads (detail, versions) change, e.g. an offer page now links it. */
    offerId?: string;
    contractId?: string;
    invoiceId?: string;
    disputeId?: string;
    serviceOrderId?: string;
    reportId?: string;
    discover?: boolean;
    drafts?: boolean;
    refreshArbitration?: boolean;
    refreshDisputeResolution?: boolean;
    ledgerPairs?: Array<{ accountA: string; accountB: string }>;
  },
): Promise<void> {
  if (!(await getRequestUser())) {
    return;
  }
  updateTag(queryApiCacheTags.oblOffers(account));
  updateTag(queryApiCacheTags.oblRelationships(account));
  if (options?.drafts !== false) {
    updateTag(queryApiCacheTags.oblDrafts(account));
  }
  if (options?.discover !== false) {
    updateTag(queryApiCacheTags.oblMarket('offer'));
    updateTag(queryApiCacheTags.oblMarket('request'));
  }
  if (counterparty) {
    updateTag(queryApiCacheTags.oblLedger(account, counterparty));
  }
  if (options?.offerId) {
    updateTag(queryApiCacheTags.oblOffer(options.offerId));
  }
  if (options?.contractId) {
    updateTag(queryApiCacheTags.oblContract(options.contractId));
  }
  if (options?.invoiceId) {
    updateTag(queryApiCacheTags.oblInvoice(options.invoiceId));
  }
  if (options?.disputeId) {
    updateTag(queryApiCacheTags.oblDispute(options.disputeId));
  }
  if (options?.serviceOrderId) {
    updateTag(queryApiCacheTags.oblServiceOrder(options.serviceOrderId));
  }
  if (options?.reportId) {
    updateTag(queryApiCacheTags.oblReport(options.reportId));
  }
  if (options?.refreshArbitration) {
    updateTag(queryApiCacheTags.oblArbitration(account, 'open'));
    updateTag(queryApiCacheTags.oblArbitration(account, 'resolved'));
  }
  if (options?.refreshDisputeResolution) {
    updateTag(queryApiCacheTags.oblDisputeResolution(account, 'open'));
    updateTag(queryApiCacheTags.oblDisputeResolution(account, 'resolved'));
  }
  if (options?.ledgerPairs) {
    for (const pair of options.ledgerPairs) {
      updateTag(queryApiCacheTags.oblLedger(pair.accountA, pair.accountB));
      updateTag(queryApiCacheTags.oblRelationships(pair.accountA));
      updateTag(queryApiCacheTags.oblRelationships(pair.accountB));
    }
  }
}
