# My Accounts — Design Spec

**Author:** Aiden Crook
**Date:** 2026-07-07
**Status:** Approved

---

## Purpose

Build the My Accounts section of the MiL WEX portal: a homepage primary page showing the active water account summary, all accessible accounts, and recent activity; and a Water Account Detail secondary page reachable by clicking any account row.

---

## Scope

**In scope:**
- Zone 1 — Customer Account Summary (active account stats)
- Zone 2 — Water Accounts List (all accessible accounts, row → detail)
- Zone 3A — Recent Activity (last 3 Cases, Water Orders, Trades)
- Zone 4 — Action navigation buttons
- Water Account Detail page (read-only account detail)

**Deferred:**
- Zone 3B — User Access Summary (owner-only panel, depends on Account_Access__c model)
- Manage Access button and flow
- Create Service Request flow launch from homepage (navigates to `/my-service-requests` for now)
- OSR PDF generation (placeholder button only)
- Internal Transfers page content
- Mobile-optimised layout (Phase 1 desktop-first per FDD)

---

## Architecture

Two new `milWex*` LWCs replace the existing `wexPortalMyAccounts` stub. One new `WEXAccountsController` Apex class handles all reads. Both portal view JSON stubs already exist and only need the LWC reference swapped in.

Active account context: the header stores the selected account ID in `localStorage` under key `wex_activeAccountId` and dispatches a DOM `accountswitch` CustomEvent. `milWexMyAccounts` reads localStorage on mount and re-renders when the event fires. To allow cross-shadow-DOM event listening, the header's `accountswitch` dispatch must include `composed: true`.

---

## Data Model

### Account fields used

| Field | Source | Zone |
|---|---|---|
| `Name` | Account | 1, 2, detail |
| `Preferred_Name__c` | Account | 1, detail |
| `Status__c` | Account | 1, 2, detail |
| `LRNO__c` | Account | 1, 2, detail |
| `Area__c` | Account | 1, 2, detail |
| `Available_Water_Allocation__c` | Account (DMS-synced) | 1, detail |
| `Water_Allocation__c` | Account | 1, detail |
| `Water_Entitlements__c` | Account | 1, 2, detail |
| `Delivery_Entitlements__c` | Account | 1, detail |
| `Shares__c` | Account | 1, 2, detail |
| `Water_Entitlement_Class__c` | Account | 1, detail |
| `ABN__c` | Account | detail |
| `Banned_From_Exchange__c` | Account | detail |

### Recent Activity sources

| Activity | Object | Account field | Fields shown |
|---|---|---|---|
| Service Requests | `Case` | `AccountId` | `CaseNumber`, `Type`, `External_Status__c`, `CreatedDate` |
| Water Orders | `Water_Order__c` | `Water_Account__c` | `Name`, `Status__c`, `Start_Date__c` |
| Trades | `Trade__c` | `Account__c` | `Name`, `Type__c`, `Status__c`, `CreatedDate` |

---

## Apex — WEXAccountsController

All methods `with sharing`, `@AuraEnabled(cacheable=true)`.

```
getAccountSummary(Id accountId) → Map<String, Object>
  Keys: id, name, preferredName, status, lrno, area,
        availableWaterAllocation, waterAllocation, waterEntitlements,
        deliveryEntitlements, shares, entitlementClass, abn, acn

getAccessibleAccountsList() → List<Map<String, Object>>
  Each item keys: id, name, lrno, status, area, waterEntitlements, shares
  Source: AccountContactRelation WHERE ContactId = running user's ContactId AND IsActive = true
  Fallback: User.AccountId if no ACR records

getRecentActivity(Id accountId) → Map<String, Object>
  Keys: cases (List<Map>), orders (List<Map>), trades (List<Map>)
  Each list: 3 items max, ordered by CreatedDate DESC

getWaterAccountDetail(Id accountId) → Map<String, Object>
  Keys: id, name, preferredName, status, lrno, area,
        availableWaterAllocation, waterAllocation, waterEntitlements,
        deliveryEntitlements, shares, entitlementClass, bannedFromExchange
```

---

## LWC — milWexMyAccounts

**Route:** `/my-accounts`
**View JSON:** `sfdc_cms__view/My_Accounts/content.json` (replace `community_builder:htmlEditor` stub with `c:milWexMyAccounts`)

### Zone 1 — Account Summary card
Header card with account name, LRNO, status badge, and 4 stat chips:
Available Balance (ML), Water Entitlements, Delivery Entitlements, Shares.
Label reads "Balance (last synced from DMS)" per FDD.

### Zone 2 — Water Accounts List
Table: Account Name | LRNO | Status | Area (ha) | Water Entitlements | Shares | →
Active account row highlighted. Clicking any row navigates to `/water-account-detail?id={accountId}`.

### Zone 3A — Recent Activity
Three side-by-side mini-cards (stack below 768px):
- Service Requests: CaseNumber, Type, Status, Date Submitted
- Water Orders: Order Name, Status, Start Date
- Water Trades: Trade Name, Type (Buy/Sell), Status, Date

Read-only per FDD — no row click-through.

### Zone 4 — Actions
Five navigation buttons in a button row:
- My Service Requests → `/my-service-requests`
- Water Orders → `/water-orders`
- Water Trades → `/available-trades`
- Invoices & Payments → `/invoices`
- Internal Transfers → `/internal-transfers`

### Active account reactivity
- `connectedCallback`: reads `localStorage.getItem('wex_activeAccountId')`, sets `_activeAccountId`
- Adds `window.addEventListener('accountswitch', this._onAccountSwitch)` 
- `disconnectedCallback`: removes the listener
- `_onAccountSwitch(evt)`: sets `_activeAccountId = evt.detail.accountId`
- Wire calls `getAccountSummary` and `getRecentActivity` use `'$_activeAccountId'` — reactive on change

---

## LWC — milWexWaterAccountDetail

**Route:** `/water-account-detail?id={accountId}`
**View JSON:** `sfdc_cms__view/water_account_detail/content.json` (replace stub with `c:milWexWaterAccountDetail`)

Reads account ID from `CurrentPageReference.state.id`. Calls `getWaterAccountDetail({accountId})`.

Layout:
- Back link → `/my-accounts`
- Header: Account Name + LRNO, Status badge
- Stats card: Available Water Balance (ML), Water Entitlements, Delivery Entitlements, Shares, Area
- OSR section: placeholder — "Ownership Status Report download is coming soon."

---

## milWexHeader modification

Add `composed: true` to the `accountswitch` CustomEvent dispatch so `milWexMyAccounts` can listen at the `window` level.

```js
this.dispatchEvent(new CustomEvent('accountswitch', {
    detail: { accountId: id, accountName: name },
    bubbles: true,
    composed: true   // ← add this
}));
```

---

## CSS Conventions

- Component prefix: `.acct-*` (milWexMyAccounts), `.wad-*` (milWexWaterAccountDetail)
- No global SLDS classes in templates
- Cards, tables, buttons follow `.prof-*` patterns already established
- `@media (max-width: 768px)`: activity mini-cards stack vertically
