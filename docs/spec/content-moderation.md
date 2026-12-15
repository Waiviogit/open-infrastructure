---
id: docs-spec-content-moderation
title: Content moderation (hide post, mute account)
description: Hide a post by `author/permlink`, mute an account, who counts as a moderator, and how every read path filters the result.
type: spec
status: active
scope: platform
tags: [platform, domain, moderation]
updated_at: 2026-12-15
related:
  - docs/spec/governance-resolution.md
  - docs/spec/social-account-ingestion.md
  - docs/apps/query-api/spec/user-moderation-lists.md
  - docs/apps/web/spec/content-moderation.md
---

# Content moderation: hide post, mute account

Two actions, available to every signed-in account:

| Action | Target | Chain operation | Storage |
| ------ | ------ | --------------- | ------- |
| Hide / unhide | One post, comment or thread, by `author/permlink` | OSL event `post_hide` | `post_hides` |
| Mute / unmute | An account (all its content) | Hive `follow` custom_json, `what: ['ignore']` / `what: []` | `user_account_mutes` |

**Effect.** An action hides the content for the account that made it. When that account is a
governance moderator, the content is hidden for every viewer, in feeds and on the direct link.

The legacy Waivio ids `hide_post` / `hide_comment` are not parsed, and legacy hides stored by Mongo
`_id` are not migrated.

## `post_hide` event

OSL envelope action `post_hide`, version 1, strict payload:

```json
{ "author": "alice", "permlink": "my-post", "action": "hide" }
```

- `action` is `hide` or `unhide`; `author` is a Hive account name, `permlink` at most 256 characters.
- The hider is the account that signed the operation (posting auth), never a payload field.
- The target does not have to be indexed: a hide also works for content that query-api would load
  from Hive on demand.
- The event is accepted from a `custom_json` and from an IPFS batch import alike.

Builder: `buildOslPostHideOp` in `@opden-data-layer/hive-broadcast`. Mute: `buildHiveMuteOp`; unmute
is `buildHiveUnfollowOp` (Hive has one `follow` relation: an empty `what` clears a mute and a follow,
and following an account again clears its mute).

## Storage

```
post_hides(hider, author, permlink, hidden_at_unix, event_seq)
PRIMARY KEY (author, permlink, hider)
INDEX idx_post_hides_hider (hider, hidden_at_unix DESC, author, permlink)
```

- One row per hider: when two moderators hide a post, an unhide by one of them leaves it hidden.
- `hide` inserts with `ON CONFLICT DO NOTHING` (the first hide time is kept); `unhide` deletes the
  hider's own row.
- No foreign key to `posts`: one table covers posts, comments and threads.
- Moderation never writes to `posts` or `threads`. The indexer stores posts of muted authors like any
  other post; filtering happens when content is read.

`user_account_mutes(muter, muted)` is described in
[social-account-ingestion.md](social-account-ingestion.md).

## Whose actions count

For one request query-api builds a **moderation scope**:

| Part | Content |
| ---- | ------- |
| `viewer` | Account from `X-Viewer` (MCP: `viewer`), or none for a guest |
| mute groups | One per governance object in effect: its muters and its `whitelist` |
| `hiders` | The viewer plus the muters of every group |

Governance objects in effect: the platform object (`GOVERNANCE_OBJECT_ID`) and, when sent, the object
from `X-Governance-Object-Id` (MCP: `governance_object_id`). The muters of a governance object are its
resolved `moderators` plus the moderators of objects it inherits with scope `muted`
(see [governance-resolution.md](governance-resolution.md)).

Rules:

- Content is **hidden** when a `post_hides` row exists for it with a hider from `hiders`.
- An author is **muted** when the viewer muted them, or when a muter of a group muted them and the
  author is not on that group's `whitelist`.
- `whitelist` lifts only the mutes of its own governance object. It does not lift the viewer's own
  mute, a hide of a single post, or the mutes of another governance object.
- Without governance and without a viewer the scope is empty and nothing is filtered.
- Account names are compared exactly.

The list of moderators is cached for 30 seconds; hides and mutes are read from the tables on every
request.

## Read paths

Feeds add two anti-joins to their query instead of loading a list of muted accounts:

```sql
NOT EXISTS (SELECT 1 FROM user_account_mutes m
            WHERE m.muted = p.author AND (m.muter = $viewer OR <group conditions>))
AND NOT EXISTS (SELECT 1 FROM post_hides h
                WHERE h.author = p.author AND h.permlink = p.permlink
                  AND h.hider = ANY($hiders))
```

Each candidate row costs two index probes (`idx_user_account_mutes_muted`, the primary key of
`post_hides`); the feed's own index and `LIMIT` are untouched, and the plan does not depend on how
many accounts are muted. Helpers: `apps/query-api/src/repositories/moderation-visibility.sql.ts`.

| Surface | Behaviour |
| ------- | --------- |
| Hub posts and threads feeds (every filter), home feed | Blocked items are left out; pages stay full |
| User blog (own posts and reblogs), blog object filters, mentions | Same |
| Object posts feed, its pinned rows, featured post | Same; a blocked pin is skipped |
| Object, user and followed-objects threads feeds | Same |
| `GET /posts/:author/:permlink` | `404`, also when the post would come from Hive |
| `GET /posts/:author/:permlink/discussion` | `404` for a blocked root; a blocked comment is removed with all its replies |
| `GET /posts/:author/:permlink/voters` | `404` |
| `POST /users/:name/comments` | Empty page for a muted account; blocked comments are dropped |
| Profile unread counters | Blocked replies are not counted |
| `GET /users/:name/profile` | Flags `muted_by_viewer`, `muted_by_governance` |

Activity and messaging keep their own governance filter and do not use hides.

The viewer's own lists are read without this filter:
[user-moderation-lists.md](../apps/query-api/spec/user-moderation-lists.md).

## Limits

- Rail counters (`feed_activity_buckets`, scheduler) do not apply governance mutes or hides, so a
  counter can be higher than the number of visible items.
- Other viewers see a moderator's action with a delay. The moderators cache lasts up to 30 seconds.
  The web keeps a query-api response for 60 seconds and then answers one more request with the old
  copy while it refreshes ([web caching](../apps/web/spec/caching.md)). The web instance that sent
  the action drops the single-post cache of that post (or of every post of the muted author) for all
  viewers as soon as the indexer confirms it; feeds of other viewers are left to refresh.
- Ranked hub feeds (`trending`, `hot`) check every post of their time window, so their extra cost
  grows with the window; keyset feeds check only the rows they return.
- Posts of governance-muted authors that the indexer skipped before this feature are not restored by
  an unmute.
- Guest accounts cannot hide or mute.
