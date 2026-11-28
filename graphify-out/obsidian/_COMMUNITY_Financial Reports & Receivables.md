---
type: community
cohesion: 1.00
members: 3
---

# Financial Reports & Receivables

**Cohesion:** 1.00 - tightly connected
**Members:** 3 nodes

## Members
- [[ReportsPage()]] - code - src/pages/ReportsPage.tsx
- [[load()_1]] - code - src/pages/ReportsPage.tsx
- [[markPaid()]] - code - src/pages/ReportsPage.tsx

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Financial_Reports__Receivables
SORT file.name ASC
```

## Connections to other communities
- 3 edges to [[_COMMUNITY_API Client & Master Data]]
- 2 edges to [[_COMMUNITY_Order Types & Status Flow]]
- 1 edge to [[_COMMUNITY_React Shell & Navigation]]
- 1 edge to [[_COMMUNITY_Auth, Settings & Public Receipt]]

## Top bridge nodes
- [[ReportsPage()]] - degree 8, connects to 4 communities
- [[markPaid()]] - degree 3, connects to 1 community