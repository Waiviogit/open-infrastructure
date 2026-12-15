---
id: docs-apps-query-api-spec-user-moderation-lists
title: User moderation lists
description: Posts an account hid and accounts it muted — the two lists behind the web settings tabs.
type: spec
status: active
scope: query-api
tags: [query-api, moderation]
updated_at: 2026-12-15
related:
  - docs/spec/content-moderation.md
  - docs/apps/query-api/spec/overview.md
---

# User moderation lists (`hidden-posts`, `muted`)

What one account hid and muted. Both lists are public on-chain data, so the routes need no session.
Rules of hide and mute: [content-moderation.md](../../../spec/content-moderation.md).

## Routes

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/query/v1/users/{name}/hidden-posts` | Posts, comments and threads `{name}` hid, newest hide first |
| `GET` | `/query/v1/users/{name}/muted` | Accounts `{name}` muted, by account name |

Query parameters (both routes):

- `limit` — 1…50, default 20
- `cursor` — opaque value from the previous page

The moderation filter is **not** applied to these lists: a post that is also hidden by a moderator
still appears in the hider's own list.

## Responses

`hidden-posts`:

```json
{
  "items": [
    { "author": "alice", "permlink": "my-post", "title": "My post", "hiddenAt": "2026-12-15T10:00:00.000Z" }
  ],
  "cursor": null,
  "hasMore": false
}
```

- `title` is `null` for comments, threads and content that is not indexed.
- `hiddenAt` is the time of the block that carried the hide.
- Order: `hidden_at_unix` descending, then `author`, `permlink` descending.

`muted`:

```json
{
  "items": [{ "name": "spam", "avatarUrl": null }],
  "cursor": "spam",
  "hasMore": true
}
```

- Order: account name ascending. The cursor is the last name of the page.
- `avatarUrl` comes from the shared avatar resolver (`loadAccountAvatarUrls`).

A malformed `cursor` gives an empty page.

## Implementation

| Part | Location |
| ---- | -------- |
| Endpoints | `domain/moderation/get-user-hidden-posts.endpoint.ts`, `get-user-muted-accounts.endpoint.ts` |
| Query schema | `domain/moderation/moderation-list.schema.ts` |
| Repositories | `PostHidesRepository.listByHider`, `UserAccountMutesRepository.listMutedByMuter` |
| OpenAPI | `openapi/users-moderation.openapi.ts` |
| MCP tools | `get_user_hidden_posts`, `get_user_muted_accounts` |
