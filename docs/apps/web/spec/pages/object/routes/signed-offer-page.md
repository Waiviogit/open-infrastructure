---
id: web-pages-object-routes-signed-offer-page
title: Object page — signed offer / request
description: "Object page of a signed_offer / signed_request wrapper: descriptions, For AI agents, Commitments with the sign panel, contract-only rating, mobile stack."
tags: [web, page, object, obl]
related:
  - docs/spec/obl/offer-objects.md
  - docs/apps/web/spec/pages/object/page-shell.md
  - docs/apps/web/spec/pages/business/offers.md
type: spec
status: active
scope: web
updated_at: 2026-12-10
---

# Signed offer / request page

Object page of a `signed_offer` or `signed_request` wrapper (`/object/:id`). Wrapper model and rules: [offer objects](../../../../../spec/obl/offer-objects.md).

## Data

`POST /objects/resolve` returns `linked_offers[]` (latest version of each linked OBL offer, `viewer_signed`) and `viewer_can_rate` for wrapper types only ([objects resolve](../../../../query-api/spec/objects-resolve.md#signed-offer--request-wrappers)). `projectedObjectWithCountsToPageModel` maps them, with the `agentDescription` field, to `model.signedOffer` (`null` for every other type).

## Details tab

The wrapper keeps the regular **Details** landing. Instead of the description alone it renders `ObjectSignedOfferDetails` (object module):

1. the description for people (`description`, with the photo interleave);
2. **For AI agents**: the `agentDescription` field;
3. **Commitments**: `SignedOfferCommitments` (business module, passed in by `object-page-tab-pane.tsx`). One card per linked offer: kind, version link, status, price, earlier version links (`/offers|requests/:id/versions/:v`), `OfferTermsSummary`, then `OfferSignPanel` for the latest version.

`OfferSignPanel` is the same panel as on the version page (`PublicOfferPageClient`). The author sees **You published this offer** with a Manage link: `viewer_signed` counts any contract party, so the provider of a signed offer is a party too. After a confirmed `contract_sign` the panel shows the signed state at once, because the cached resolve may still report `viewer_signed: false` for up to a minute.

The left rail shows no description block for wrapper types (`resolveAboutSectionBlockOrder`): the center renders it as markdown.

## Mobile

Below `lg` the Details landing uses the `detailsWithCenter` stack: the left-rail blocks (rating, tags, price), then the center with the descriptions, Commitments and sign panel. Standard types hide the center on mobile Details; a wrapper cannot, because the terms and the sign panel live there ([page shell](../page-shell.md#mobile-stacking-below-lg)).

## Rating

`ObjectLeftRailPanel` gets `ratingRequiresContract` when `viewerCanRate` is false: the stars are read-only and a hint says only contract parties can rate. The indexer enforces the same rule ([write rules](../../../../../spec/obl/offer-objects.md#write-rules-chain-indexer)).

## Editing

`agentDescription` is a left-rail text block in edit mode (`BLOCK_KIND_TO_UPDATE_TYPES.agentDescription`); in view mode it shows only in the Details tab. Links (`oblOffer`) are written by the offer publish flow, not from the left rail.

## Version page link

The version page `/offers/:id/versions/:v` shows **Open the offer page** when the offer has an `object_id`.
