# Graph Report - laundry-demo  (2026-11-27)

## Corpus Check
- Corpus is ~14,316 words - fits in a single context window. You may not need a graph.

## Summary
- 303 nodes · 616 edges · 15 communities (14 shown, 1 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.82)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Express Server & SQLite
- NPM Packages & Dependencies
- REST API & WhatsApp Bot
- UI Pages & API Flows
- React Shell & Navigation
- Order Types & Status Flow
- API Client & Master Data
- Server TypeScript Config
- Client TypeScript Config
- Auth, Settings & Public Receipt
- Dashboard & Order Modal
- WhatsApp Bot Controls
- Cashier Order Creation
- Payment Settlement Endpoints
- Financial Reports & Receivables

## God Nodes (most connected - your core abstractions)
1. `api()` - 32 edges
2. `WhatsAppManager` - 16 edges
3. `react` - 15 edges
4. `createApp()` - 15 edges
5. `formatRp()` - 15 edges
6. `AuthenticatedApp()` - 13 edges
7. `lucide-react` - 12 edges
8. `OrderDetailModal()` - 11 edges
9. `formatDateTime()` - 11 edges
10. `DashboardPage()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Express Server Bootstrap & SPA Fallback` --references--> `SPA HTML Entrypoint (#root)`  [INFERRED]
  server/index.ts → index.html
- `SPA HTML Entrypoint (#root)` --references--> `React DOM Root Mount`  [EXTRACTED]
  index.html → src/main.tsx
- `Client TypeScript Configuration` --conceptually_related_to--> `App BrowserRouter (/nota/:kode & /*)`  [INFERRED]
  tsconfig.json → src/App.tsx
- `Vite Dev Server & /api Proxy` --references--> `Express Server Bootstrap & SPA Fallback`  [INFERRED]
  vite.config.ts → server/index.ts
- `buildOrderMessage Helper` --references--> `App BrowserRouter (/nota/:kode & /*)`  [INFERRED]
  server/app.ts → src/App.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Order Creation & Siap Ambil WhatsApp Notification Flow** — server_app_orders_routes, server_app_build_order_message, wa_render_template, wa_manager_send_and_log, server_db_orders_table, server_db_wa_logs_table [EXTRACTED 1.00]
- **Cookie HMAC-SHA256 Authentication & Protected API Gate** — server_app_auth_routes, server_auth_cookie_helpers, server_auth_session_hmac, server_auth_require_auth, src_app_authenticated_app [EXTRACTED 1.00]
- **Baileys WhatsApp Status SSE Streaming Pipeline** — wa_manager_class, wa_manager_connect, server_app_whatsapp_sse_route, src_app_authenticated_app [EXTRACTED 1.00]
- **Order Lifecycle & Automated WhatsApp Notification Flow** — CashierPage_CashierPage, DashboardPage_DashboardPage, OrderDetailModal_OrderDetailModal, WhatsAppPage_WhatsAppPage, SettingsPage_SettingsPage, PublicReceiptPage_PublicReceiptPage [INFERRED 0.88]
- **Order Billing & Receivables Settlement Flow** — CashierPage_CashierPage, OrderDetailModal_OrderDetailModal, ReportsPage_ReportsPage, DashboardPage_DashboardPage, types_ReportSummary [INFERRED 0.85]
- **Multi-Channel Order Receipt (Thermal Print, Public Web & WA Link)** — OrderDetailModal_OrderDetailModal, OrderDetailModal_thermalReceipt, PublicReceiptPage_PublicReceiptPage, SettingsPage_SettingsPage [INFERRED 0.85]

## Communities (15 total, 1 thin omitted)

### Community 0 - "Express Server & SQLite"
Cohesion: 0.07
Nodes (37): express@^5.1.0, express, AppDeps, buildOrderMessage(), createApp(), formatDateTimeId(), formatRupiah(), getPublicBaseUrl() (+29 more)

### Community 1 - "NPM Packages & Dependencies"
Cohesion: 0.06
Nodes (46): dependencies, lucide-react@^0.511.0, pino@^9.6.0, qrcode@^1.5.4, react@^19.1.0, react-dom@^19.1.0, react-router-dom@^7.6.0, @whiskeysockets/baileys@^6.7.16 (+38 more)

### Community 2 - "REST API & WhatsApp Bot"
Cohesion: 0.09
Nodes (41): SPA HTML Entrypoint (#root), NPM Scripts (dev, build, start, test), Auth Endpoints (/api/auth/*), buildOrderMessage Helper, createApp Express Factory, Customers Endpoints (/api/customers/*), Orders Endpoints (/api/orders/*), Public Receipt Endpoint (/api/public/receipt/:code) (+33 more)

### Community 3 - "UI Pages & API Flows"
Cohesion: 0.08
Nodes (39): CashierPage, CustomersPage, DashboardPage, DashboardPage advanceOrder Action, Layout Shell & Navigation, LoginPage, OrderDetailModal, OrderDetailModal changeStatus Action (+31 more)

### Community 4 - "React Shell & Navigation"
Cohesion: 0.21
Nodes (12): lucide-react, react, react-router-dom, Layout(), LayoutProps, NAV_ITEMS, LoginPageProps, SettingsPageProps (+4 more)

### Community 5 - "Order Types & Status Flow"
Cohesion: 0.26
Nodes (14): OrderDetailModalProps, DashboardPageProps, PublicReceiptResponse, formatDateTime(), NEXT_ORDER_STATUS, Order, ORDER_STATUSES, OrderItem (+6 more)

### Community 6 - "API Client & Master Data"
Cohesion: 0.27
Nodes (12): api(), DraftItem, CustomersPage(), handleAdd(), load(), ServicesPage(), handleAdd(), handleDeactivate() (+4 more)

### Community 7 - "Server TypeScript Config"
Cohesion: 0.17
Nodes (11): compilerOptions, esModuleInterop, module, moduleResolution, outDir, rootDir, skipLibCheck, strict (+3 more)

### Community 8 - "Client TypeScript Config"
Cohesion: 0.18
Nodes (10): compilerOptions, jsx, module, moduleResolution, noEmit, skipLibCheck, strict, target (+2 more)

### Community 9 - "Auth, Settings & Public Receipt"
Cohesion: 0.20
Nodes (7): App(), AuthenticatedApp(), handleLogout(), LoginPage(), PublicReceiptPage(), SettingsPage(), handleResetDemo()

### Community 10 - "Dashboard & Order Modal"
Cohesion: 0.31
Nodes (9): OrderDetailModal(), changeStatus(), loadDetail(), resendWa(), settlePayment(), DashboardPage(), advanceOrder(), loadData() (+1 more)

### Community 11 - "WhatsApp Bot Controls"
Cohesion: 0.47
Nodes (6): WhatsAppPage(), connectBot(), handleTestSend(), loadLogs(), logoutBot(), retryLog()

### Community 13 - "Payment Settlement Endpoints"
Cohesion: 1.00
Nodes (3): OrderDetailModal settlePayment Action, ReportsPage markPaid Action, PATCH /api/orders/:id/payment

### Community 14 - "Financial Reports & Receivables"
Cohesion: 1.00
Nodes (3): ReportsPage(), load(), markPaid()

## Knowledge Gaps
- **15 isolated node(s):** `Client TypeScript Configuration`, `Server TypeScript Configuration`, `Vite Dev Server & /api Proxy`, `createDatabase (SQLite WAL Setup)`, `renderWaTemplate Interpolator` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 72 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `Express Server & SQLite` to `NPM Packages & Dependencies`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **What connects `Client TypeScript Configuration`, `Server TypeScript Configuration`, `Vite Dev Server & /api Proxy` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Express Server & SQLite` be split into smaller, more focused modules?**
  _Cohesion score 0.06994535519125683 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React Shell & Navigation` to `NPM Packages & Dependencies`, `Order Types & Status Flow`, `API Client & Master Data`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Should `NPM Packages & Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.057624113475177305 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `React Shell & Navigation` to `NPM Packages & Dependencies`, `Order Types & Status Flow`, `API Client & Master Data`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `REST API & WhatsApp Bot` be split into smaller, more focused modules?**
  _Cohesion score 0.08658536585365853 - nodes in this community are weakly interconnected._