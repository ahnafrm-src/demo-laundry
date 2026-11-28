---
source_file: "server/app.ts"
type: "code"
community: "REST API & WhatsApp Bot"
tags:
  - graphify/code
  - graphify/EXTRACTED
  - community/REST_API__WhatsApp_Bot
---

# Orders Endpoints (/api/orders/*)

## Connections
- [[E2E Cashier, Receipt, Ready Status & WA Log Test]] - `calls` [EXTRACTED]
- [[SQLite Table customers]] - `references` [EXTRACTED]
- [[SQLite Table order_items]] - `references` [EXTRACTED]
- [[SQLite Table orders]] - `references` [EXTRACTED]
- [[SQLite Table services]] - `references` [EXTRACTED]
- [[WhatsAppManager.sendAndLog & sendDirect]] - `calls` [EXTRACTED]
- [[buildOrderMessage Helper]] - `calls` [EXTRACTED]
- [[normalizePhone (62-Prefix Normalizer)]] - `calls` [EXTRACTED]

#graphify/code #graphify/EXTRACTED #community/REST_API__WhatsApp_Bot