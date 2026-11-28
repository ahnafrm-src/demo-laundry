---
type: community
cohesion: 1.00
members: 3
---

# Payment Settlement Endpoints

**Cohesion:** 1.00 - tightly connected
**Members:** 3 nodes

## Members
- [[OrderDetailModal settlePayment Action]] - code - src/components/OrderDetailModal.tsx
- [[PATCH apiordersidpayment]] - code - src/components/OrderDetailModal.tsx
- [[ReportsPage markPaid Action]] - code - src/pages/ReportsPage.tsx

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Payment_Settlement_Endpoints
SORT file.name ASC
```
