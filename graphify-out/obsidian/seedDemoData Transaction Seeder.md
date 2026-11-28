---
source_file: "server/db.ts"
type: "code"
community: "REST API & WhatsApp Bot"
tags:
  - graphify/code
  - graphify/EXTRACTED
  - community/REST_API__WhatsApp_Bot
---

# seedDemoData Transaction Seeder

## Connections
- [[SQLite Table customers]] - `references` [EXTRACTED]
- [[SQLite Table order_items]] - `references` [EXTRACTED]
- [[SQLite Table orders]] - `references` [EXTRACTED]
- [[SQLite Table services]] - `references` [EXTRACTED]
- [[SQLite Table settings]] - `references` [EXTRACTED]
- [[SQLite Table users]] - `references` [EXTRACTED]
- [[SQLite Table wa_logs]] - `references` [EXTRACTED]
- [[Settings & Demo Reset Endpoints (apisettings, apidemoreset)]] - `calls` [EXTRACTED]
- [[createDatabase (SQLite WAL Setup)]] - `calls` [EXTRACTED]
- [[hashPassword & verifyPassword (scrypt)]] - `calls` [EXTRACTED]

#graphify/code #graphify/EXTRACTED #community/REST_API__WhatsApp_Bot