---
type: community
cohesion: 0.09
members: 41
---

# REST API & WhatsApp Bot

**Cohesion:** 0.09 - loosely connected
**Members:** 41 nodes

## Members
- [[App BrowserRouter (notakode & )]] - code - src/App.tsx
- [[Auth Endpoints (apiauth)]] - code - server/app.ts
- [[AuthenticatedApp Shell & EventSource Listener]] - code - src/App.tsx
- [[Client TypeScript Configuration]] - code - tsconfig.json
- [[Customers Endpoints (apicustomers)]] - code - server/app.ts
- [[E2E Cashier, Receipt, Ready Status & WA Log Test]] - code - server/app.test.ts
- [[Express Server Bootstrap & SPA Fallback]] - code - server/index.ts
- [[NPM Scripts (dev, build, start, test)]] - code - package.json
- [[Orders Endpoints (apiorders)]] - code - server/app.ts
- [[Public Receipt Endpoint (apipublicreceiptcode)]] - code - server/app.ts
- [[React DOM Root Mount]] - code - src/main.tsx
- [[Reports Summary Endpoint (apireportssummary)]] - code - server/app.ts
- [[SPA HTML Entrypoint (root)]] - document - index.html
- [[SQLite Table customers]] - code - server/db.ts
- [[SQLite Table order_items]] - code - server/db.ts
- [[SQLite Table orders]] - code - server/db.ts
- [[SQLite Table services]] - code - server/db.ts
- [[SQLite Table settings]] - code - server/db.ts
- [[SQLite Table users]] - code - server/db.ts
- [[SQLite Table wa_logs]] - code - server/db.ts
- [[Server TypeScript Configuration]] - code - tsconfig.server.json
- [[Services Endpoints (apiservices)]] - code - server/app.ts
- [[Session Cookie Helpers (laundry_session)]] - code - server/auth.ts
- [[Settings & Demo Reset Endpoints (apisettings, apidemoreset)]] - code - server/app.ts
- [[Vite Dev Server & api Proxy]] - code - vite.config.ts
- [[WhatsApp Control & Logs Endpoints (apiwhatsapp)]] - code - server/app.ts
- [[WhatsApp Status SSE Endpoint (apiwhatsappevents)]] - code - server/app.ts
- [[WhatsAppManager (Baileys EventEmitter)]] - code - server/whatsapp.ts
- [[WhatsAppManager.connect & Reconnect Lifecycle]] - code - server/whatsapp.ts
- [[WhatsAppManager.retryLog]] - code - server/whatsapp.ts
- [[WhatsAppManager.sendAndLog & sendDirect]] - code - server/whatsapp.ts
- [[buildOrderMessage Helper]] - code - server/app.ts
- [[createApp Express Factory]] - code - server/app.ts
- [[createDatabase (SQLite WAL Setup)]] - code - server/db.ts
- [[hashPassword & verifyPassword (scrypt)]] - code - server/db.ts
- [[isDemoMode Flag]] - code - server/auth.ts
- [[normalizePhone (62-Prefix Normalizer)]] - code - server/db.ts
- [[renderWaTemplate Interpolator]] - code - server/whatsapp.ts
- [[requireAuth Express Middleware]] - code - server/auth.ts
- [[seedDemoData Transaction Seeder]] - code - server/db.ts
- [[signSession & verifySession (HMAC-SHA256)]] - code - server/auth.ts

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/REST_API__WhatsApp_Bot
SORT file.name ASC
```
