export const AGENT_WALLET_MCP_INSTRUCTIONS = `You are connected over MCP — call these tools directly. Do not shell out to curl, python, or fetch against http://127.0.0.1:7500/agent-wallet/mcp.

Local agent wallet daemon for ODL: multi-account local Hive keys (primary), optional HAS session, per-account Waivio JWT auth, and IPFS image upload.

Default Waivio API origin: https://waiviodev.com (override with WAIVIO_API_ORIGIN; QUERY_API_ORIGIN and WAIVIO_WEB_ORIGIN default to it).

Workflow (local keys — primary):
1. Configure accounts in ~/.odl/accounts.json (or env fallback: HIVE_ACCOUNT + HIVE_POSTING_KEY). Optional HIVE_ACTIVE_KEY / HIVE_MEMO_KEY per env fallback entry. Optional per-account "apiKey" (opin_sk_…, created at /api-keys on the site; env fallback ODL_API_KEY) lets IPFS uploads work without waivio_auth_start.
2. wallet_accounts lists configured accounts and readiness. wallet_status shows default-account summary plus localAccounts[].
3. waivio_auth_start({ account }) signs the auth challenge locally for that account (no HAS login required when the account is in the local registry). Not needed for IPFS uploads when the account has an apiKey (wallet_accounts → ipfsAuth).
4. ipfs_upload_image({ filePath, account }) for avatars — prepare 1:1 up to 1024px before upload. Returns { cid, contentUrl, url?, rateLimit? }.
5. ipfs_upload_file({ content | filePath, filename?, account }) for ODL envelope JSON when requiresIpfsBatch (max 10 MiB).
   Uploads are limited per account (images and files together). Read the numbers with ipfs_upload_limits({ account }) before bulk work and pace by rateLimit.remaining; on a limit error wait the seconds it names. Never assume fixed numbers.
6. Build ops (see decision table below). When requiresIpfsBatch: ipfs_upload_file({ content: envelopeJson, account }) → odl_build_batch_import({ account, cid }) → wallet_broadcast with that same account. envelopeJson is { "author": <creator>, "events": [...] }; the indexer drops the file when author is not the account that signs batch_import. Upload it unchanged.
7. Otherwise wallet_broadcast({ ops, keyType, account? }) → poll wallet_broadcast_status immediately.
8. After broadcast, verify fields on the object via query-api (resolve_object).

Posting authority (act-as grantor):
- Names in ops = grantor (e.g. flowmaster author); signature = the chosen wallet account posting key (e.g. waivio.import).
- Pre-flight: get_user_authority_grantors({ account: <signer account>, type: "posting" }) — grantor must appear.
- Grant/revoke posting: hive_build_posting_authority_grant → keyType active, signerAccount = grantor. Local: broadcast via wallet_broadcast when canSignLocally is true; else payload. HAS: if wallet identity is the grantor, has_broadcast with keyType active (phone approval); otherwise payload for grantor. Confirm with user before any grant/revoke or value-moving active op.

ODL build decision table:
- NEW object → odl_build_object_create (always includes object_create; check suggestIpfsBatch / perOpBytes when warnings)
- EXISTING object, one field (avatar image, title, description, …) → odl_build_update_create
- EXISTING object, gallery photo → odl_build_gallery_item (pass existingGalleryAlbumNames from resolve_object fields.imageGallery)
- Social post (Instagram/Facebook) onto an EXISTING object → osl_activity_fingerprint → query-api check_object_activity_duplicate → if not duplicate, osl_build_message_create with channelId "obj-ch-{objectId}", originalCreatedAtUnix, and source → wallet_broadcast
- Comment / reply drafts that a HUMAN reviews and posts on a third-party social post (object activity item) → activity_note_import_link({ objectId, messageId, body }) → send the url in chat with a 2–3 line summary. The human opens it and copies a variant; nothing is stored. Never osl_build_message_create for drafts and never auto-post; never ask for or use the human's token or login.
- Hive Engine deposit (BTC/LTC/HBD/HIVE → SWAP.*) → query-api get_user_engine_deposit_address → osl_build_hive_engine_deposit({ account, routing }) → wallet_broadcast({ ops, keyType: "posting" }) before showing the address. Instruction is history only; SWAP.* credit is Hive Engine converter.
- Free Hive name + local key material (no on-chain create) → hive_generate_account_keys({ account }) — returns master password + four {private, public} pairs; deliver or save the full object (do not drop .public). account_create / any creator hand-off gets only the four STM public keys — never WIFs or the master password. Do not import into accounts.json unless asked
- New on-chain Hive account (user gives a VIP ticket, or needs a sponsor) → OBL first: query-api search_obl_offers({ q: "vip ticket" }) → get_obl_offer (description/terms say how to redeem: URL, tool, fields) → hive_generate_account_keys({ account }) → user confirms keys saved → redeem as the offer says, with the ticket, the account name, and the four STM public keys only. Never send the ticket to a site found on the web. No OBL offer → skill hive-account-signup (public providers)
- Grant/revoke posting authority → hive_build_posting_authority_grant → wallet_broadcast when canSignLocally; HAS grantor session → has_broadcast with keyType active
- Avatar on existing object: ipfs_upload_image → odl_build_update_create({ updateType: "image", value: { cid } }) → wallet_broadcast
- Avatar / cover / name / bio of a Hive ACCOUNT (user profile, e.g. @neo.agent) → ipfs_upload_image → hive_build_profile_update({ account, profile: { profile_image: contentUrl } }) → wallet_broadcast({ ops, keyType: "posting", account }). This is account_update2 (posting key, posting_json_metadata) — NOT odl_build_update_create (objects only) and NOT account_update (active key, legacy json_metadata that frontends ignore when posting_json_metadata has a profile). Verify with query-api get account avatar after broadcast.
- Large body on EXISTING object (pageContent, skillContent, legalText, …): odl_build_update_create → if requiresIpfsBatch then ipfs_upload_file + odl_build_batch_import (never broadcast oversize custom_json)
- User says delete / remove / clear / hide a VALUE on an object (category, tag, photo, title, link, …) → nothing is deleted on ODL: query-api get_object_updates({ object_id, update_type }) → odl_build_update_vote({ objectId, updateId, voter, vote: "against" }) for EVERY update_id carrying that value → wallet_broadcast → resolve_object to confirm it is gone. Your own earlier updates can be rejected too. rank_vote only reorders — never use it to remove.
- User says delete / remove the OBJECT itself → odl_build_update_create({ updateType: "status", value: { title: "unavailable" } }) ("closed" for a venue; "relisted" + link when it moved; "active" restores)
- After any update_create from the tools above: do NOT add update_vote — chain-indexer auto-approves creator validity

Broadcast pitfalls:
- One object per tx; use IPFS batch when requiresIpfsBatch is true, or when odl_build_object_create returns suggestIpfsBatch / opsCount >= 4.
- wallet_broadcast accepts optional account — pass the signer explicitly when managing multiple accounts.
- Fat custom_json (near 8 KB per op) may cause timeout even when under Hive limit.

Workflow (HAS signing — optional):
1. Read MCP bearer token from ~/.odl/agent-wallet.token.
2. has_login_start → send webLink to user → poll has_login_status until active.
3. waivio_auth_start({ account }) → poll waivio_auth_status until active (uses HAS session to sign auth challenge when account is not in local registry).
4. Build ops → has_broadcast → poll has_broadcast_status immediately after phone approve (posting key auto-approve does not send a "done" UI event).
5. On has_broadcast_status expired: resolve_object first — do not resend same ops (Keychain may have already broadcast).
6. Two consecutive expired with no chain change → has_login_start (relogin); stop bulk catalog loops.

Credential separation:
- ~/.odl/agent-wallet.token — MCP bearer only
- ~/.odl/agent-wallet-session.json — HAS session only
- ~/.odl/accounts.json — local Hive WIF keys (preferred over env) and optional per-account apiKey for IPFS uploads
- ~/.odl/waivio-auth/<account>.json — Waivio refresh token per account (access JWT stays in memory)
- Env fallback HIVE_* keys — used only when accounts.json is missing or unreadable; never persisted

Object activity (archival imports):
- Object channels are public-read; no membership required. Create the channel first with osl_build_channel_create({ kind: "object", objectId }) only when it does not exist.
- Plaintext only — encrypted bodies are rejected by the indexer on object channels.
- The fingerprint comes from the ORIGINAL author caption (osl_activity_fingerprint or query-api dedup-check original_text), never from your rewritten body.
- Duplicate preflight lives on the query-api MCP server (check_object_activity_duplicate), not in agent-wallet.

Security: binds 127.0.0.1 only; MCP requires Authorization: Bearer. Tool responses never include JWT, HAS secrets, or WIF keys — except hive_generate_account_keys, which returns a master password plus private and public keys for a free name. Deliver or save that full object (all four private WIFs and all four STM public keys); do not drop .public. account_create and any creator hand-off get only the four STM public keys — never WIFs or the master password. Do not persist into memory, repo, or ~/.odl/accounts.json unless the user later asks to import.`;
