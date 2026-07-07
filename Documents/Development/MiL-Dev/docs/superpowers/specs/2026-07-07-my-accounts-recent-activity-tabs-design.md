# My Accounts — Recent Activity Tabs — Design Spec

## Purpose
Zone 3A of `milWexMyAccounts` ("Recent Activity", see [2026-07-07-my-accounts-design.md](2026-07-07-my-accounts-design.md)) currently renders Service Requests, Water Orders, and Water Trades as three side-by-side mini-tables. This spec converts that zone into tabs, adds a couple of useful columns per tab, and makes rows clickable/servicable.

## Scope
- `WEXAccountsController.getRecentActivity` (Apex)
- `milWexMyAccounts` LWC (JS/HTML/CSS)
- No new Apex classes, no new LWCs, no changes to routing/CMS pages.

## Backend — `WEXAccountsController.getRecentActivity`

Same method signature (`accountId` in, `{cases, orders, trades}` map out). Changes:

1. **Row limit:** `LIMIT 3` → `LIMIT 5` on all three queries (only one tab is visible at a time now, so there's more vertical room per tab than the old 3-column layout had).
2. **Record Id on every row:** add `'id' => c.Id` / `'id' => wo.Id` / `'id' => t.Id` to each map. `Id` is implicitly available on any queried sObject without adding it to the SELECT list — no SOQL field-list change needed for this.
3. **New fields:**
   - Water Orders — add `Season__r.Name` (Season__c is a lookup to `Season__c`, not a picklist — must traverse the relationship) and `Total_Volume_Delivered_ML__c` to the SELECT and map as `seasonName` / `volumeDeliveredMl`.
   - Water Trades — add `Quantity__c` and `Total_Price__c` to the SELECT and map as `quantityMl` / `totalPrice`.
   - Service Requests — no new fields.

Resulting shapes:
```
cases:  { id, caseNumber, type, status, date }
orders: { id, name, status, date, seasonName, volumeDeliveredMl }
trades: { id, name, type, status, date, quantityMl, totalPrice }
```

## Frontend — `milWexMyAccounts`

### State
- New `@track activeTab = 'cases'` (one of `'cases' | 'orders' | 'trades'`).
- Reset `activeTab` back to `'cases'` inside the existing `_onAccountSwitch` handler, so switching the active account doesn't leave a stale tab selected against new data.

### Tabs (replacing the `.acct-activity` 3-column grid)
- A row of 3 custom tab buttons: **Service Requests**, **Water Orders**, **Water Trades**. Each shows a small count badge (e.g. "Service Requests (3)") when its list is non-empty.
- Custom-styled underline tabs matching the existing `acct-card` visual language (same fonts/colors as `.acct-card__title` / `.acct-table thead th`) — **not** `lightning-tabset`, to stay visually consistent with the rest of this component (which uses no base Lightning styling anywhere else), even though `wexInvoiceList` elsewhere in the portal does use `lightning-tabset`. This is a deliberate per-component inconsistency, accepted because `milWexMyAccounts` is fully custom-styled end to end.
- Only the active tab's table renders below the tab row. Each still uses the existing `acct-mini-table` styling, with two new columns:
  - Water Orders: **Season**, **Volume Delivered (ML)**
  - Water Trades: **Volume (ML)**, **Total Price**
- Each tab keeps its existing empty state ("No recent service requests." etc.) when its list is empty.
- A **"View all →"** link at the bottom of each tab's table, pointing to that record type's existing list page.

### Row click behavior (servicable rows)
Case/Order/Trade detail pages are not equally built — only Service Request Detail is a real page today (Order Detail / Trade Detail portal routes exist but are unstyled placeholder stubs). Click targets reflect that:

| Tab | Row click target |
|---|---|
| Service Requests | `${base}/request-detail?caseId=${row.id}` (matches the pattern used by `milWexRequestDetail`) |
| Water Orders | `${base}/water-orders` (existing list page — not per-record, since Order Detail isn't built) |
| Water Trades | `${base}/available-trades` (existing list page — not per-record, since Trade Detail isn't built) |

The "View all" link at the bottom of each tab goes to the same three destinations respectively (My Service Requests / Water Orders / Available Trades).

If Order Detail / Trade Detail pages get built later, the Water Orders / Water Trades row click and their "View all" link can be pointed at per-record URLs the same way Service Requests already is — the `id` field is already being returned by Apex in anticipation of that.

### New JS
- `selectTab(evt)` — reads `evt.currentTarget.dataset.tab`, sets `activeTab`.
- `navigateActivityRow(evt)` — reads `data-tab` off the row, routes to the corresponding destination above.
- Getters: `isCasesTab` / `isOrdersTab` / `isTradesTab` for template branching; `casesCount` / `ordersCount` / `tradesCount` for tab badges.
- New formatter `fmtCurrency(val)` (`toLocaleString('en-AU', {style:'currency', currency:'AUD'})`) for `totalPrice`; existing `fmtNum` reused for `volumeDeliveredMl` / `quantityMl`.

### New CSS
- `.acct-tabs`, `.acct-tab`, `.acct-tab--active`, `.acct-tab__count` — underline-style tabs matching existing typography/color tokens already in `milWexMyAccounts.css`.
- Mini-table rows get `cursor:pointer` and a hover background, reusing the existing `.acct-table__row:hover` treatment (`#f0f7ff`).
- `.acct-activity__viewall` link style, matching `.acct-action-btn`'s color/hover treatment but as inline text-link rather than a button.

## Out of scope
- Building the Order Detail / Trade Detail pages themselves.
- Changing what data other components (e.g. `wexWaterOrder`, `wexTradeMarketplace`) show.
