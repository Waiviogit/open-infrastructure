---
id: chain-indexer-obl-parser
title: OBL parser (chain-indexer)
description: obl-parser module, handlers, HE payment attribution.
type: spec
status: active
scope: chain-indexer
tags: [obl, indexer]
updated_at: 2026-12-09
related:
  - docs/spec/open-business-layer.md
  - docs/apps/chain-indexer/spec/overview.md
---

# OBL parser

Module: `apps/chain-indexer/src/domain/obl-parser/`

## Custom JSON

Registered ids: `obl-mainnet`, `obl-testnet` (see `hive.oblCustomJsonId`). Dispatches via shared `EnvelopeDispatcher` in `odl-shared`.

## Handlers

`offer_publish`, `offer_update`, `offer_retire`, `contract_sign`, `service_order_create`, `service_order_cancel`, `report_create`, `invoice_issue`, `payment_declare`, `payment_confirm`, `dispute_open`, `dispute_resolve`.

`service_order_create` skips when the contract’s signed offer version is missing or not `active`. `service_order_cancel` payload is `{ service_order_id }` only; `cancelled_by` is the Hive signer (`ctx.creator`). `report_create` / `invoice_issue` that reference a cancelled service order are skipped entirely (see [service orders](../../../spec/obl/service-orders.md)).

After a successful persist, handlers emit `obl_*` notifications via `OblNotificationService` — see [OBL lifecycle notifications](../../../spec/obl/notifications.md). `offer_update` / `offer_retire` set `objectId` to the offer's `signed_offer` / `signed_request` wrapper (`OblNotificationService.offerObjectId`), so its bell followers are notified — see [OBL offer objects](../../../spec/obl/offer-objects.md).

`payment_declare` may be signed by a third account on behalf of `payer`; `OblOnBehalfPayerResolver` checks the debtor↔receiver ledger and sets `paid_by` (see [payment on behalf](../../../spec/obl/payment-on-behalf.md)).

Repository: `OblRepository` (`obl_*` tables).

## Non–custom_json ingestion

| Parser | Path |
|--------|------|
| WAIV transfer | `hive-engine-parser/parsers/obl-token-transfer.parser.ts` (passes `memo`; `obl:on-behalf:<debtor>` → debtor↔receiver ledger) |
| Upvote reward | `waiv-post-reward.service.ts` → `OblPaymentAttributionService` |

## Verification

```bash
pnpm nx build chain-indexer
pnpm nx test chain-indexer
```
