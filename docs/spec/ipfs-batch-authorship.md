---
id: docs-spec-ipfs-batch-authorship
title: Authorship of IPFS batch files
description: An ODL batch file on IPFS names its author; chain-indexer imports it only when that author signed the batch_import. How the proof works and how to check it by hand.
type: spec
status: active
scope: cross-cutting
tags: [odl, ipfs, batch-import, chain-indexer, security]
updated_at: 2026-12-07
related:
  - docs/apps/chain-indexer/spec/odl-pipeline.md
  - docs/apps/web/spec/object-create-broadcast.md
  - docs/apps/agent-wallet/spec/overview.md
  - docs/apps/ipfs-gateway/spec/upload-rate-limit.md
---

# Authorship of IPFS batch files

**Back:** [Spec index](README.md) · **Related:** [ODL pipeline § batch import](../apps/chain-indexer/spec/odl-pipeline.md#8-batch-import-batch_import), [object create broadcast](../apps/web/spec/object-create-broadcast.md)

ODL writes that do not fit in a Hive `custom_json` go through IPFS: the client uploads a batch file, gets its CID, and broadcasts one `batch_import` event `{ "type": "ipfs", "ref": "<CID>" }` signed with the account's posting key. chain-indexer then applies every event of the file as that signer's.

The CID is the hash of the file, so nobody can change the content behind a published `batch_import`. Without an author inside the file, though, any account could broadcast `batch_import` with **someone else's** CID and have those events written under its own name. The `author` field closes that.

## File format

```json
{ "author": "alice", "events": [ { "action": "object_create", "v": 1, "payload": { } } ] }
```

| Field | Rule |
|-------|------|
| `author` | Hive account name of the account that signs the `batch_import` (`required_posting_auths[0]`, else `required_auths[0]`). One string, exact match. |
| `events` | Same events as an on-chain ODL envelope (plus OSL replay actions); at most `BATCH_IMPORT_MAX_EVENTS`, file at most `BATCH_IMPORT_MAX_BYTES`. Producers keep a file at **250 events or fewer** so event ids do not overlap the next operation ([batch import queue § limits](../apps/chain-indexer/spec/batch-import-queue.md#limits-for-producers)). |

`author` must come **before** `events`: the indexer streams the file and decides before it applies the first event. Builders write it first: `buildOdlBatchFileJson` and `buildOdlBatchFileFromOp` in `@opden-data-layer/hive-broadcast` (used by `apps/web` and `apps/agent-wallet`). A hand-built file must do the same. `creator` fields inside events are ignored; the signer is the creator of every event.

## What the indexer does

`BatchImportWorker` (`apps/chain-indexer/src/domain/odl-parser/`) reads the top-level `author` with `BatchFileAuthorReader` and checks it with `checkBatchFileAuthor`:

| File | Result |
|------|--------|
| `author` = signer | events applied as the signer's |
| `author` = another account | **whole file rejected**: nothing applied, `warn` log, no `batch_import_completed` notification |
| `author` not one valid account name (wrong type, repeated key, bad grammar) | rejected |
| no `author`, or `author` after `events`, from block `BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK` on | rejected |
| no `author` in an earlier block | applied as the signer's (files published before the rule) |

The rule depends only on the block number and the file bytes, so a reindex gives the same result.

## Why the transaction signature is enough

1. Alice's posting key signs the transaction; Hive consensus accepts it only with that signature.
2. The transaction contains the CID.
3. The CID is the hash of the file bytes.
4. The bytes contain `"author": "alice"`.

So alice has signed "I am the author of this file". bob cannot use that CID (its author is not bob), and cannot change `author` without producing a different CID. A second signature inside the file would add a wallet prompt, would not work with HiveSigner (it cannot sign messages), and would make the indexer look up the account's keys as of that block.

**Limit.** Content on IPFS is public: bob can copy alice's events into his own file with `"author": "bob"`. That is a new file under bob's name, and the chain shows which `batch_import` came first. The rule guarantees that one file is imported only for its author.

## Check it by hand

Anyone can verify an imported batch without our services:

1. Read the transaction (`condenser_api.get_transaction` on any Hive node, or the block): the signer is `required_posting_auths[0]` of the `custom_json`, the CID is `events[0].payload.ref` in its `json`.
2. Fetch the file: `ipfs cat <CID> > batch.json`. IPFS checks every block against the CID while fetching, so these are the published bytes.
3. Compare: `jq -r .author batch.json` must equal the signer. Otherwise the indexer did not import the file.

## Code

| Piece | Path |
|-------|------|
| File builders | `libs/hive-broadcast/src/odl-batch-file.ts` |
| Author reader + check | `apps/chain-indexer/src/domain/odl-parser/batch-file-author.ts` |
| Worker gate | `apps/chain-indexer/src/domain/odl-parser/batch-import.worker.ts` (`authorGate`) |
| Activation block | `apps/chain-indexer/src/constants/batch-import.constants.ts` |
| Tests | `batch-file-author.spec.ts`, `batch-import.worker.spec.ts` (`file author`), `odl-batch-file.spec.ts` |
