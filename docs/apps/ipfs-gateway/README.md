---
id: docs-apps-ipfs-gateway-readme
title: ipfs-gateway
type: overview
status: active
scope: ipfs-gateway
tags: [ipfs-gateway, overview]
updated_at: 2026-12-07
related:
  - docs/README.md
  - docs/apps/ipfs-gateway/spec/overview.md
---

# ipfs-gateway

NestJS HTTP layer in front of Kubo — uploads, MFS namespaces, optional peer pin sync.

## Links

| Doc | Description |
|-----|-------------|
| [Developer guide](developer-guide.md) | Run, Docker, env, API |
| [Spec overview](spec/overview.md) | Normative gateway behavior |
| [Upload rate limit](spec/upload-rate-limit.md) | Upload authentication (JWT, API key, internal key) and per-account limit |
| [Storage](../../spec/storage.md) | Hive + IPFS overflow |
| [Architecture](../../architecture/overview.md) | Four-service model |

## App code

`apps/ipfs-gateway/`
