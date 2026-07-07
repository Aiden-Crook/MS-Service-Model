# Water Orders — Design Spec

**Author:** Aiden Crook
**Date:** 2026-07-07
**Status:** Approved

---

## Purpose

Build the Water Orders tab of the MiL WEX portal: a primary list page showing all Water Orders (current and historical) for the active Customer Account, an Order Detail page with the Flow Request sub-list, and the three Screen Flows that create and cancel orders.

Source design docs (authoritative for field-level and flow-element detail — this spec summarises, it does not replace them):
- `01. Design and Decisions/Order History & Trade History Presentation v1.docx` — list/detail page shape, columns, filters, status values
- `01. Design and Decisions/Flow Execution & Technical Design - Customer Portal.docx` — Create Standard/Multiflow Water Order flow technical design
- `01. Design and Decisions/Draft Flow Execution & Technical Design - Cancel Water Order and Cancel Trade v1.docx` — Cancel Water Order flow technical design
- `01. Design and Decisions/User Interaction & Screen Flow Design v1.docx` and `.../ - Cancel Water Order and Cancel Trade.docx` — user-facing walkthroughs for the above

---

## Scope

**In scope:**
- Water Orders primary page (list, all statuses, filterable)
- Order Detail page (order fields + Flow Request sub-list)
- `FLO_CreateStandardWaterOrder` Screen Flow
- `FLO_CreateMultiflowWaterOrder` Screen Flow
- `FLO_CancelWaterOrder` Screen Flow, launched via Quick Action from Order Detail
- New reusable `SUB_UserAccessCheck` subflow (permission gate, shared by all three flows above)
- `Total_Volume_Requested_ML__c` roll-up field on `Water_Order__c`
- Retiring the legacy `wexWaterOrder` LWC and its `WEXPortalController` methods

**Deferred / explicitly out of scope (per source docs):**
- Order amendment ("alter" a submitted order) — not supported under the current data dictionary; cancel + recreate is the only path
- DMS integration and Platform Event status processing internals — already implemented (`DMS_*` fields, `Flow_Request_Submit__e`), not touched by this spec
- Water Trades and Invoices & Payments tabs — separate specs
- `Crop_Usage__c` picklist values — TBC with DMS team, tracked separately

---

## Architecture

Two new `milWex*` LWCs replace the legacy `wexWaterOrder` component, following the same split used for My Accounts (one LWC per DXP page). One new `WEXWaterOrdersController` Apex class (`without sharing` + `isAccountAccessible()` guard, same shape as `WEXAccountsController`) handles all reads. Both DXP view JSON stubs (`water_orders`, `order_detail` under the `Portal1` site) already exist and only need the LWC reference swapped in — `portal11` is a dead duplicate site from the original scaffold commit and is not touched.

Order creation and cancellation are handled entirely by Screen Flows launched from the LWC pages (buttons on the list page for the two Create flows, a button on Order Detail for Cancel) — the LWCs never write `Water_Order__c` or `Flow_Request__c` directly. This matches the documented design and is the reason the legacy `wexWaterOrder` wizard (which does direct Apex DML) is being retired rather than adapted.

**No Screen Flow has actually been wired into this portal yet.** The Form 9/11/14/25/27/29/6E and Service Request Start DXP routes reference host components (e.g. `c:milForm9Host`) that don't exist in the codebase either — those routes are placeholders in the same state as `water_orders`/`order_detail` were before this spec. So there's no working precedent to follow here, just the standard LWR mechanism: three new DXP routes (`/create-water-order`, `/create-multiflow-water-order`, `/cancel-water-order?id={orderId}`), each hosting its flow via Experience Builder's built-in Flow component (no custom Apex/LWC wrapper needed) — set the `recordId`/URL-param input variable in the component's property panel. List/detail LWC buttons navigate to these routes via `NavigationMixin`.

Active account context follows the existing pattern: `localStorage['wex_activeAccountId']` + `accountswitch` window event, same as `milWexMyAccounts`.

---

## Data Model

### Fields used (all already exist)

| Field | Object | Notes |
|---|---|---|
| `Name`, `Status__c`, `Water_Account__c`, `Start_Date__c`, `Season__c`, `Crop_Usage__c`, `DMS_Id__c`, `Cancellation_Reason__c`, `Total_Volume_Delivered_ML__c` | `Water_Order__c` | |
| `Outlet__c`, `Flow_Rate__c`, `Start_Time__c`, `End_Time__c`, `Duration__c`, `Volume_ML__c`, `Status__c`, `Water_Order__c` | `Flow_Request__c` | |
| `PersonAccount__c`, `Water_Account__c`, `Land_Account__c`, `Create_Water_Orders__c`, `View_Water_Orders__c`, `Access_Expiry__c` | `Account_Access__c` | |

### New field required

| Field | Object | Type | Definition |
|---|---|---|---|
| `Total_Volume_Requested_ML__c` | `Water_Order__c` | Roll-Up Summary | SUM of `Flow_Request__c.Volume_ML__c` for child records. Required by both the list page and Order Detail. |

### Status values (already correct, no change needed)

- `Water_Order__c.Status__c`: Draft → Submitted to DMS → In Progress → Partially Delivered → Completed | Cancelled | Failed
- `Flow_Request__c.Status__c`: Draft | Submitted to DMS | DMS Acknowledged | In Progress | Completed | Rejected by DMS | Cancelled | Failed

---

## Apex — WEXWaterOrdersController

`without sharing`, all methods `@AuraEnabled(cacheable=true)` except the flow-adjacent action methods. Enforces `isAccountAccessible(accountId)` (same check as `WEXAccountsController`) on every method, plus `Account_Access__c.View_Water_Orders__c` — this is stricter than the existing `WEXAccountsController`/`WEXServiceRequestController` precedent (which only check account accessibility, not the specific View/Create flag); doing the flag check properly here since it's a fresh build and the source docs call for it explicitly.

```
getWaterOrdersList(Id accountId, Map<String,Object> filters) → List<Map<String, Object>>
  filters: status (List<String>), dateFrom, dateTo
  Each item: id, name, waterAccount, volumeRequested, status, startDate
  Default sort: Start_Date__c DESC

getOrderDetail(Id accountId, Id orderId) → Map<String, Object>
  Keys: id, name, waterAccount, season, status, startDate, cropUsage,
        totalVolumeRequested, totalVolumeDelivered, dmsId, cancellationReason,
        flowRequests (List<Map>: id, outlet, flowRate, startTime, endTime, duration, volume, status)
```

No create/update/cancel methods on this controller — those are Screen Flow responsibilities per Architecture above.

---

## Screen Flows

### SUB_UserAccessCheck (new, reusable)
Gate subflow used by all three flows below. Retrieves the running user's `Account_Access__c` record (`PersonAccount__c = {!$User.AccountId}`), checks the caller-supplied permission field (`Create_Water_Orders__c` for all three flows here) is `true` and `Access_Expiry__c` has not passed. Ends the flow with an access-denied screen on failure. Built once, intended for reuse by future Trade flows too (the source docs describe this as "the pattern used by every other transactional flow on the Portal").

### FLO_CreateStandardWaterOrder
Outlet-first single-segment order. User selects an Active, DMS-synced Outlet → Water Account derived from `Outlet.Account__c` → delivery details captured → one `Water_Order__c` (Draft) + one `Flow_Request__c` (Draft) created. `Duration__c`/`Volume_ML__c` are formulas — never set directly. Ends → Water Orders list.

### FLO_CreateMultiflowWaterOrder
Same outlet-first flow, but Crop Usage is captured once for the whole order and delivery segments are captured via a repeating screen into a collection, then one `Flow_Request__c` per segment is inserted in a loop. All records Draft. Ends → Water Orders list.

### FLO_CancelWaterOrder
Launch: Cancel button on `milWexOrderDetail`, navigating to `/cancel-water-order?id={orderId}` (the source FDD specifies a Quick Action, but Order Detail is a custom LWC page with no native Quick Action surface — a routed flow page is the equivalent in this architecture). `Draft`-only — any other status routes to a "not eligible" screen. Retrieves all child `Flow_Request__c` records (no status filter), shows them on the confirmation screen when there's more than one, captures a required cancellation reason (max 1000 chars), then bulk-updates the order and every Flow Request to `Cancelled` in the same transaction. Fault handling distinguishes a retrieval error (nothing attempted) from a save error (order cancelled but Flow Requests not updated → flagged for ops remediation, not silently retried). Full element/screen/fault spec already written in the Cancel technical design doc — build to that spec as-is.

---

## LWC — milWexWaterOrders

**Route:** `/water-orders`
**View JSON:** `sfdc_cms__view/water_orders/content.json` (replace `community_builder:htmlEditor` stub with `c:milWexWaterOrders`)

Table: Water Order Number | Water Account | Volume (ML) | Status | Start Date | →
Default sort: Start Date descending. Filters: Status (multi-select), Water Account, Date Range (aligned to DMS API retrieval params per source doc). Row click → `/order-detail?id={orderId}`. "Create Standard Water Order" and "Create Multiflow Water Order" buttons navigate (via `NavigationMixin`) to the new `/create-water-order` and `/create-multiflow-water-order` routes.

Active account reactivity: same `wex_activeAccountId` / `accountswitch` pattern as `milWexMyAccounts`.

---

## LWC — milWexOrderDetail

**Route:** `/order-detail?id={orderId}`
**View JSON:** `sfdc_cms__view/order_detail/content.json` (replace stub with `c:milWexOrderDetail`)

Reads order ID from `CurrentPageReference.state.id`. Calls `getOrderDetail({accountId, orderId})`.

Layout:
- Back link → `/water-orders`
- Header: Water Order Number, Status badge, Water Account, Season, Start Date
- Stats: Total Volume Requested (ML), Total Volume Delivered (ML), DMS Order ID
- Cancellation Reason field — shown only when Status = Cancelled
- Flow Requests sub-list table: Outlet, Flow Rate, Start Time, End Time, Duration, Volume, Status — filterable by Outlet and Flow Rate
- Cancel button, visible only when Status = Draft, navigates to `/cancel-water-order?id={orderId}` (hosts `FLO_CancelWaterOrder`)

---

## Permissions

- `WEXWaterOrdersController` methods check `isAccountAccessible(accountId)` and `Account_Access__c.View_Water_Orders__c = true`.
- All three Screen Flows check `Create_Water_Orders__c = true` via `SUB_UserAccessCheck`.
- No guest/unauthenticated access — unlike Available Trades, Water Orders has no public-access requirement.

---

## Legacy Retirement

- Delete `wexWaterOrder` LWC entirely.
- Remove `getMyOutlets`, `saveDraftWaterOrder`, `submitWaterOrder`, `getMyWaterOrders` from `WEXPortalController`. Leave the rest of that class untouched (Trade/Invoice methods are out of scope here — addressed when those tabs get their own spec).

---

## Error Handling

Follows the documented fault-handling model exactly:
- Retrieval faults (`GET_WaterOrder`, `GET_FlowRequests`) → generic error screen, nothing attempted, safe to retry.
- Save faults on the order update → error screen, no partial state, safe to retry.
- Save faults on the Flow Request cascade (order already updated) → error screen explicitly distinct from the above, flagged for ops remediation rather than auto-retried.
- LWC side: standard `wire` error states (loading / error / empty) matching `milWexMyAccounts` conventions.

---

## Testing

Apex test class for `WEXWaterOrdersController`: permission enforcement (accessible/inaccessible account, missing `View_Water_Orders__c`), filter combinations, empty states.

Flow QA scenarios (lifted from the Cancel technical design doc, extend the same pattern to the Create flows):
- Happy path — Draft order, single segment
- Happy path — Draft Multiflow order, 3 segments
- Validation — blank Cancellation Reason blocks submission
- Ineligible — Submitted to DMS / Completed order routes to not-eligible screen
- Fault — Flow Request cascade update fails after order update succeeds (partial-save path)

---

## CSS Conventions

- Component prefix: `.wo-*` (milWexWaterOrders), `.wod-*` (milWexOrderDetail)
- No global SLDS classes in templates
- Cards, tables, buttons follow `.acct-*` / `.prof-*` patterns already established
- `@media (max-width: 768px)`: Flow Request sub-list table scrolls horizontally rather than reflowing
