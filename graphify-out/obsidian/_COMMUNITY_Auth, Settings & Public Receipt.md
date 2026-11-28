---
type: community
cohesion: 0.20
members: 10
---

# Auth, Settings & Public Receipt

**Cohesion:** 0.20 - loosely connected
**Members:** 10 nodes

## Members
- [[App()]] - code - src/App.tsx
- [[AuthenticatedApp()]] - code - src/App.tsx
- [[LoginPage()]] - code - src/pages/LoginPage.tsx
- [[PublicReceiptPage()]] - code - src/pages/PublicReceiptPage.tsx
- [[SettingsPage()]] - code - src/pages/SettingsPage.tsx
- [[handleDemoLogin()]] - code - src/pages/LoginPage.tsx
- [[handleLogout()]] - code - src/App.tsx
- [[handleResetDemo()]] - code - src/pages/SettingsPage.tsx
- [[handleSave()]] - code - src/pages/SettingsPage.tsx
- [[handleSubmit()_1]] - code - src/pages/LoginPage.tsx

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Auth_Settings__Public_Receipt
SORT file.name ASC
```

## Connections to other communities
- 9 edges to [[_COMMUNITY_React Shell & Navigation]]
- 8 edges to [[_COMMUNITY_API Client & Master Data]]
- 2 edges to [[_COMMUNITY_Order Types & Status Flow]]
- 1 edge to [[_COMMUNITY_Cashier Order Creation]]
- 1 edge to [[_COMMUNITY_Dashboard & Order Modal]]
- 1 edge to [[_COMMUNITY_Financial Reports & Receivables]]
- 1 edge to [[_COMMUNITY_WhatsApp Bot Controls]]

## Top bridge nodes
- [[AuthenticatedApp()]] - degree 13, connects to 6 communities
- [[PublicReceiptPage()]] - degree 6, connects to 3 communities
- [[SettingsPage()]] - degree 6, connects to 2 communities
- [[LoginPage()]] - degree 5, connects to 1 community
- [[App()]] - degree 4, connects to 1 community