---
id: obl-offer-objects
title: OBL offer objects (signed_offer / signed_request)
description: Single-author ODL wrapper objects for OBL offers — terms, link, write rules, ratings, notifications.
type: spec
status: active
scope: platform
tags: [obl, objects]
updated_at: 2026-12-09
related:
  - docs/spec/open-business-layer.md
  - docs/spec/obl/contracts.md
  - docs/spec/obl/catalog.md
  - docs/spec/reject-codes.md
---

# OBL offer objects

**Back:** [Open Business Layer](../open-business-layer.md)

An OBL offer is a signed, versioned record: any change to it is a new version. To give an offer a page that people can link, favorite, follow, tag and rate — without a new version on every wording change — the offer gets a **wrapper object** on ODL.

## Terms

| Term | What it is | Where |
|------|------------|-------|
| Wrapper / offer page | ODL object `signed_offer` (offer) or `signed_request` (request), one author | `objects_core`, `object_updates` |
| Offer / Commitment | What is signed: terms, versions v1, v2… | `obl_offers` |
| Contract | A counterparty's signature on one offer version | `obl_contracts` |

## Wrapper fields

Registry: `SIGNED_OFFER_OBJECT_TYPE` / `SIGNED_REQUEST_OBJECT_TYPE` in `@opden-data-layer/core`.

| Update | Meaning |
|--------|---------|
| `name`, `description` | For people |
| `agentDescription` | For AI agents: why buying beats doing it yourself, the real amount of work |
| `price` | Reference price for display (≤ 64 chars); not binding |
| `oblOffer` (multi) | One OBL `offer_id` per row — the Commitments shown on the page (tiers) |
| `provider` | Business object that provides / requests the service |
| `tagCategory`, `tagCategoryItem`, `category` | Chosen by the author, no community voting |
| `aggregateRating` | Ratings from contract parties (below) |
| `image`, gallery, `status`, `pin`, `remove` | As for other objects |

## Write rules (chain-indexer)

Guards in `apps/chain-indexer/src/domain/odl-parser/guards/`:

- **`SignedOfferWriteGuard`** — only the object creator may `update_create`, `update_vote` and `rank_vote`. Exception: `rank_vote` on `aggregateRating` is open to any account that is a party (`client` or `provider`) of an `obl_contracts` row on an offer linked to the object, and closed to the creator.
- **`OblOfferLinkGuard`** — an `oblOffer` row must name an existing offer whose `author` is the object creator and whose `kind` matches the type (`offer` ↔ `signed_offer`, `request` ↔ `signed_request`). An offer is linked to one wrapper only.

Reject codes: [reject-codes.md](../reject-codes.md#signed-offer--request-objects-object_type--signed_offer--signed_request).

## Link

A link is valid while the creator has not voted `against` its `oblOffer` row (no votes, or `for`, is valid). Unlink = creator votes `against`; `for` or `remove` makes the row valid again only if the offer is not linked elsewhere. When two rows name the same offer, the oldest valid one wins.

Lookup: `OblOfferLinksRepository` (chain-indexer), partial index `idx_object_updates_obl_offer` (migration 00084).

## Notifications

`obl_offer_update` and `obl_offer_retire` carry `objectId` = the linked wrapper, so the wrapper's bell followers are notified when terms change or the offer is retired.

## Web page

Wrapper page: [signed offer page](../../apps/web/spec/pages/object/routes/signed-offer-page.md). The version page `/offers/:id/versions/:v` links to the wrapper when `object_id` is set.

## Market

The Market (`/business/offers`, `/business/requests`) lists wrappers, not OBL offers: Discover with the wrapper type, text and `creator` filters ([business offers](../../apps/web/spec/pages/business/offers.md#discover-catalog)). An offer without a wrapper stays reachable by its version URL.

## Publishing

Offer and wrapper can be published in one Hive transaction: the `offer_publish` op **first**, then the ODL ops that create the wrapper and its `oblOffer` row. The indexer processes the ops of a transaction in order (`hive-main-parser.ts`), so the link sees the offer.

Web: the offer editor's **page** step and **Create offer page** in Manage ([business offers](../../apps/web/spec/pages/business/offers.md)).
