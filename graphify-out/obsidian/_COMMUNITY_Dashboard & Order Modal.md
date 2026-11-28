---
type: community
cohesion: 0.31
members: 10
---

# Dashboard & Order Modal

**Cohesion:** 0.31 - loosely connected
**Members:** 10 nodes

## Members
- [[DashboardPage()]] - code - src/pages/DashboardPage.tsx
- [[OrderDetailModal()]] - code - src/components/OrderDetailModal.tsx
- [[advanceOrder()]] - code - src/pages/DashboardPage.tsx
- [[changeStatus()]] - code - src/components/OrderDetailModal.tsx
- [[copyLink()]] - code - src/components/OrderDetailModal.tsx
- [[loadData()]] - code - src/pages/DashboardPage.tsx
- [[loadDetail()]] - code - src/components/OrderDetailModal.tsx
- [[resendWa()]] - code - src/components/OrderDetailModal.tsx
- [[settlePayment()]] - code - src/components/OrderDetailModal.tsx
- [[showToast()]] - code - src/pages/DashboardPage.tsx

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Dashboard__Order_Modal
SORT file.name ASC
```

## Connections to other communities
- 6 edges to [[_COMMUNITY_API Client & Master Data]]
- 5 edges to [[_COMMUNITY_Order Types & Status Flow]]
- 1 edge to [[_COMMUNITY_React Shell & Navigation]]
- 1 edge to [[_COMMUNITY_Auth, Settings & Public Receipt]]

## Top bridge nodes
- [[DashboardPage()]] - degree 10, connects to 4 communities
- [[OrderDetailModal()]] - degree 11, connects to 2 communities
- [[settlePayment()]] - degree 3, connects to 1 community
- [[loadData()]] - degree 3, connects to 1 community