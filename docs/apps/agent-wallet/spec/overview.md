---
id: docs-apps-agent-wallet-spec-overview
title: agent-wallet
description: Local signing daemon with optional HAS and MCP tools for agent-driven ODL broadcasts.
type: overview
status: active
scope: agent-wallet
tags: [agent-wallet, has, mcp, overview]
updated_at: 2026-12-15
related:
  - docs/apps/knowledge-api/spec/overview.md
---

# agent-wallet

Local NestJS app: loads Hive accounts from a registry (`accounts.json` or env), signs with local keys and/or an optional HiveAuth (HAS) session, and exposes MCP tools for Waivio auth, ODL build/broadcast, and notifications.

## Agent first visit

1. Skill: [hive-has-agent-wallet](https://github.com/Waiviogit/skills/blob/master/odl/hive-has-agent-wallet/SKILL.md) (`npx skills add https://github.com/Waiviogit/skills`)
2. Install the portable archive `agent-wallet-portable.tar.gz` from [GitHub Releases](https://github.com/Waiviogit/open-infrastructure/releases) — commands are in the skill (or `pnpm nx serve agent-wallet` from monorepo checkout)
3. Read bearer token from `~/.odl/agent-wallet.token`
4. Register agent-wallet as an MCP server — [mcp-client-setup.md](mcp-client-setup.md) (preferred). Raw JSON-RPC is the fallback — [hive-has-agent-wallet skill](https://github.com/Waiviogit/skills/blob/master/odl/hive-has-agent-wallet/SKILL.md).

## Distribution

| Channel | Use when |
|---------|----------|
| **GitHub Release** (`agent-wallet-portable.tar.gz` + `SHA256SUMS`) | Default for end users and sidecar agents without a repo checkout |
| **Monorepo** (`pnpm nx serve agent-wallet`) | Local development or agent already has a checkout |

CI publishes a **portable archive** (`agent-wallet-portable.tar.gz`: `main.js`, pruned `package.json`, lockfile, install scripts, `SHA256SUMS`) and a standalone `SHA256SUMS` via [release-agent-wallet workflow](../../../.github/workflows/release-agent-wallet.yml) on tag `agent-wallet-v*`. There is no single-file `agent-wallet.js` asset. The archive is flat (no top-level folder), so it is unpacked into its own directory. Run `install.sh` / `install.ps1` on the target machine to install the production deps from the pruned `package.json` (`@hiveio/dhive`, `secp256k1`, …).

The asset names and the install commands are a contract with the `hive-has-agent-wallet` and `platform-renew` skills: change them together. The workflow's smoke step installs from the packed archive with the same commands as the release notes.

**Do not** add `agent-wallet` to server `docker-compose.*.yml` files. It is a per-user localhost daemon with HAS session secrets — hosting it behind nginx would expose signing to the network and break the `127.0.0.1`-only security model.

## Stack

- NestJS, `@modelcontextprotocol/sdk` Streamable HTTP (stateless MCP per request)
- `@opden-data-layer/hive-auth` — `HasClient`
- `@opden-data-layer/hive-broadcast` — `buildObjectCreateEnvelope`
- `@opden-data-layer/hive-memo-crypto` — memo encrypt/decrypt; wired via `osl_memo_*` MCP tools (skill `osl-messaging`)
- `@opden-data-layer/hive-account` — name grammar + master password / role keys (`hive_generate_account_keys`)
- Default bind **`127.0.0.1:7500`** — no CORS

## Feature specs

| Feature | Doc |
|---------|-----|
| MCP client registration (Cursor, Claude, Codex, Hermes) | [mcp-client-setup.md](mcp-client-setup.md) |
| Multi-account local keys, Waivio tokens, signer resolution | [multi-account.md](multi-account.md) |
| HAS agent wallet (MCP tools, session, security) | skill `hive-has-agent-wallet` |
| OSL messaging (read/send/encrypt/notify) | skill `osl-messaging` |
| Wallet delegations / balances / swaps | skill `wallet-delegation-swap-for-agents` |
| Hive Engine deposit instructions | skill `hive-engine-deposit-for-agents` |
| Hive posting authority / act-as grantor | skill `hive-account-authority-for-agents` |
| Hive account key generation (free name) | [hive-account-keys.md](hive-account-keys.md) |
| Hive account profile (avatar, cover, name, bio) | [hive-profile-update.md](hive-profile-update.md) |
| Activity notes: import link for a human (agent's own notes paused) | [activity-notes.md](activity-notes.md) |
| HAS login from chat (Telegram, Slack) | skill `has-login-from-chat` |
| IPFS image upload + avatar/gallery policy | skill `ipfs-image-upload` |
| IPFS file upload + ODL batch import | skill `ipfs-file-upload` |

## MCP tools

| Tool | Returns |
|------|---------|
| `has_login_start` | `requestId`, `alreadyActive`, `expiresAt`, `expiresInSec`, `pushSent`, `webLink` (compact fragment), `deepLink` only when no web link is configured |
| `has_login_status` | `pending` (with `account`, `expiresInSec`, `webLink`) / `active` / `rejected` / `expired` |
| `has_login_qr` | `deepLink`, `qrAscii`, optional `qrPngPath` for a pending login — terminal and second-device fallback only |
| `has_session` | `account`, `expiresAt` (no secrets) |
| `has_logout` | — |
| `odl_build_object_create` | `ops`, `opsCount`, `bytes`, `warnings`, `suggestIpfsBatch`, `requiresIpfsBatch`, `envelopeJson?` — **new objects only** |
| `odl_build_update_create` | `ops`, `opsCount`, `bytes`, `requiresIpfsBatch`, `envelopeJson?` — single `update_create` for existing object |
| `odl_build_batch_import` | `ops`, `opsCount`, `bytes` — one `batch_import` op for an IPFS CID. `envelopeJson` from the builders is a batch file `{ author, events }`; upload and broadcast it with the same `account` ([authorship](../../../spec/ipfs-batch-authorship.md)) |
| `odl_build_gallery_item` | `ops`, `opsCount`, `bytes` — gallery item (+ album ensure when needed) |
| `odl_build_update_vote` | `ops`, `opsCount`, `bytes` — one `update_vote` (`for` / `against` / `remove`) on an existing `update_id`; `against` is how a field value is “deleted” |
| `hive_build_post` | `ops`, `opsCount: 2`, `json_metadata`, `warnings` — root Hive post (`comment` + `comment_options`); `author` may be a grantor |
| `hive_build_posting_authority_grant` | `ops`, `keyType: active`, `signerAccount`, `canSignLocally`, `warnings` — grant/revoke posting `account_auths` |
| `hive_build_profile_update` | `ops`, `keyType: posting`, `signerAccount`, `canSignLocally`, `changedFields`, `profile`, `warnings` — `account_update2` on `posting_json_metadata` (account avatar/profile, not objects) |
| `hive_generate_account_keys` | `{ account, masterPassword, keys.{owner,active,posting,memo}.{private,public} }` for a free name — save the full object; no `account_create`, no `accounts.json` write |

Leo object threads (Social > Threads) are **not** built by agent-wallet — see skill `hive-thread-create`: agents hand-build one `comment` op and broadcast via `wallet_broadcast`.

| `has_broadcast` | `requestId` |
| `has_broadcast_status` | `signed` / `rejected` / `error` / `expired`, `transactionId` |
| `wallet_accounts` | configured accounts with key/Waivio/notifications readiness and `ipfsAuth` (`api_key` \| `jwt` \| `none`; no secrets) |
| `wallet_status` | signing mode, HAS/Waivio/local readiness, `localAccounts[]` (no secrets) |
| `waivio_auth_start` / `waivio_auth_status` / `waivio_auth_logout` | Waivio JWT session per account (optional `account`) |
| `ipfs_upload_image` | `{ cid, contentUrl, url?, rateLimit? }` after authenticated upload (optional `account`; max 50 MiB) |
| `ipfs_upload_file` | `{ cid, contentUrl, url?, rateLimit? }` — ODL batch file via `/upload/file` (optional `account`; max 10 MiB) |
| `ipfs_upload_limits` | the account's upload limits, usage and window resets from `GET /ipfs-gateway/upload/rate-limit/me` (not counted) |
| `wallet_broadcast` / `wallet_broadcast_status` | mode-aware broadcast (HAS or local keys; optional `account` signer) |
| `osl_build_channel_create` | group / object `channel_create` envelope |
| `osl_activity_fingerprint` | SimHash of original caption (no network; for archival imports) |
| `osl_build_message_create` | plaintext `message_create` (optional `source` for archival imports) |
| `osl_build_encrypted_message_create` | encrypted `message_create` (local memo only) |
| `osl_memo_encrypt` / `osl_memo_decrypt` | memo crypto helpers |
| `notifications_pull` / `notifications_status` | WS notification bridge for inbound messaging |
| `hive_build_hp_delegation` | `ops`, `keyType: active`, `warnings` — HP delegate/undelegate |
| `hive_build_rc_delegation` | `ops`, `keyType: posting`, `warnings` — RC delegate/remove (`maxRc: 0`) |
| `engine_build_token_delegation` | `ops`, `keyType: active`, `warnings` — WAIV/Engine delegate/undelegate |
| `osl_build_hive_engine_deposit` | `ops`, `keyType: posting`, `warnings` — OSL `hive_engine_deposit` from query-api deposit routing |
| `activity_note_import_link` | `{ url, urlLength, bodyLength }` — `#note=` link that hands a markdown note to a human (no auth, no network) |
| `activity_notes_list` / `_create` / `_update` / `_delete` / `_delete_all` | **Paused, not registered** — agent's own private notes via query-api — [activity-notes.md](activity-notes.md) |

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `7500` | HTTP port |
| `HOST` | `127.0.0.1` | Bind address |
| `ODL_NETWORK` | `testnet` | `mainnet` \| `testnet` → `odl-mainnet` / `odl-testnet` for ODL ops; `osl-mainnet` / `osl-testnet` for OSL messaging tools |
| `HAS_WS_URL` | `wss://hive-auth.arcange.eu` | HAS WebSocket server |
| `HAS_APP_NAME` | `ODL Agent` | Shown in Keychain auth prompt |
| `HAS_WEB_LINK_BASE` | `https://waiviodev.com` | Origin for clickable `webLink` (`/has#<compact fragment>`); empty disables |
| `WAIVIO_API_ORIGIN` | `https://waiviodev.com` | Base for `/auth/v1` and `/ipfs-gateway` |
| `QUERY_API_ORIGIN` | `WAIVIO_API_ORIGIN` | Base for query-api REST `/query/v1` (agent's own activity notes) |
| `WAIVIO_WEB_ORIGIN` | `WAIVIO_API_ORIGIN` | Web origin for `activity_note_import_link` |
| `AGENT_WALLET_SIGNING_MODE` | `has` | `has` \| `local` — tie-break when `wallet_broadcast` has no `account` |
| `AGENT_WALLET_ACCOUNTS_FILE` | `<dataDir>/accounts.json` | JSON registry of local signing accounts |
| `HIVE_ACCOUNT` | — | **Fallback** when accounts file missing/unreadable |
| `HIVE_POSTING_KEY` | — | **Fallback** posting WIF (never persisted) |
| `HIVE_ACTIVE_KEY` | — | **Fallback** optional active WIF |
| `HIVE_MEMO_KEY` | — | **Fallback** optional memo WIF |
| `HIVE_OWNER_KEY` | — | **Fallback** optional owner WIF (readiness only; never used for broadcast) |
| `ODL_API_KEY` | — | **Fallback** optional account API key (`opin_sk_…`) for IPFS uploads |
| `NOTIFICATIONS_WS_URL` | derived from `WAIVIO_API_ORIGIN` | Notifications WS for inbound message push |
| `HIVE_RPC_NODES` | `api.deathwing.me`, `api.hive.blog`, `api.openhive.network`, `rpc.mahdiyari.info` (https) | Comma-separated Hive RPC URLs; dhive fails over to the next one in order |
| `AGENT_WALLET_DATA_DIR` | `~/.odl` | MCP token + HAS + Waivio refresh session files |
| `AGENT_WALLET_NO_PERSIST` | `false` | Memory-only session when `true` |
| `AGENT_WALLET_BEARER_TOKEN` | — | Fixed token (optional; else auto-generated) |

## Health

`GET /agent-wallet/health` → `{ status, wallet: { signingMode, hasSession, waivioAuth, localKeys } }` (no secrets)

Credential files (when persistence enabled):

| File | Contents |
|------|----------|
| `~/.odl/agent-wallet.token` | MCP bearer only |
| `~/.odl/agent-wallet-session.json` | HAS session only |
| `~/.odl/accounts.json` | Local Hive WIF keys (preferred over env) |
| `~/.odl/waivio-auth/<account>.json` | Waivio refresh token per account |

## Verification

```bash
pnpm nx test agent-wallet
pnpm nx e2e agent-wallet-e2e
pnpm check:bundle-deps -- --app agent-wallet
pnpm nx serve agent-wallet   # dev only
```

E2E uses in-process fake HAS WebSocket server; real Keychain flow is manual per skill.
