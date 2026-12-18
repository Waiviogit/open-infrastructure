---
id: docs-apps-query-api-spec-governance-headers
title: Governance request headers
description: X-Governance-Object-Id and X-Governance-Admin — per-request additions to the platform governance (MCP governance_object_id, governance_admin).
type: spec
status: active
scope: query-api
tags: [query-api, governance, mcp, agent]
updated_at: 2026-12-18
related:
  - docs/apps/query-api/spec/overview.md
  - docs/spec/governance-resolution.md
  - docs/spec/content-moderation.md
  - docs/apps/query-api/spec/mcp.md
---

# Governance request headers

**Back:** [query-api overview](overview.md) · **Related:** [Governance resolution](../../../spec/governance-resolution.md), [Content moderation](../../../spec/content-moderation.md), [MCP](mcp.md)

Every read resolves objects under the platform governance object (`GOVERNANCE_OBJECT_ID`). Two optional request headers change that governance for one request. Both are accepted on every route that resolves objects, feeds or posts; the endpoint specs list them next to `Accept-Language` and `X-Viewer`.

| Header | MCP argument | Value | Effect |
|--------|--------------|-------|--------|
| `X-Governance-Object-Id` | `governance_object_id` | Governance object id | Resolves that object and merges it into the platform snapshot (lists unioned). Also adds its mute group. |
| `X-Governance-Admin` | `governance_admin` | One Hive account | Adds the account to the merged `admins`. Nothing else changes. |

## X-Governance-Admin

The caller sees objects as if the account were a governance admin: the account's validity votes are decisive (LWAW), its rank votes win, and under `object_control: full` it is an implicit owner ([governance-resolution.md](../../../spec/governance-resolution.md) §8). Typical use: a specialist or an agent checks an object the way the customer of a contract would see it as an admin, without creating a governance object.

- `admins = admins(platform ∪ X-Governance-Object-Id) ∪ { account }`. `trusted`, `moderators`, `banned`, `authorities`, `authors`, `validity_cutoff`, `muted` and `object_control` stay as resolved.
- Works with or without `X-Governance-Object-Id`, and when no platform governance is configured.
- Does **not** change moderation: mute groups, governance mutes and post hides ([content-moderation.md](../../../spec/content-moderation.md)) come only from governance objects. Admin is a data-curation role.
- Grants nothing beyond reading: every input is public chain data, and the same view is reachable with a governance object that lists the account in `admins`.

### Validation

The value is trimmed, a leading `@` is dropped and it is lowercased (`normalizeHiveAccountInput`). A value that is then not a valid Hive account name (`isHiveAccountName`) fails the request with **400** (HTTP) or an argument validation error (MCP). An empty value is the same as no header.

The web app does not send this header.

## Caching

- The in-memory snapshot cache in `GovernanceResolverService` is keyed by the platform id and `X-Governance-Object-Id` only. The admin is added to a copy after the cache, so arbitrary account names never grow it.
- Redis caches of data resolved under governance carry a governance segment from `governanceOverlayCacheSegment`: `default` without headers, else a 16-char sha256 of the object id and the admin. Raw values never become key segments. Keys: `obj-refs`, `list-count`, `affiliate-codes:{governance,personal}:v3`.

## Code

- Parsing: `apps/query-api/src/domain/governance/governance-overlay.ts` (`parseGovernanceOverlay`, `GovernanceOverlay`).
- HTTP: `@ReqGovernanceOverlay()` in `apps/query-api/src/http/governance-overlay.decorator.ts`.
- MCP: `governance_admin` in `mcpLocaleContextFields` (`apps/query-api/src/mcp/mcp-tool.helpers.ts`).
- Resolution: `GovernanceResolverService.resolveMergedForObjectView(overlay)` with `withGovernanceAdmin`.
