# My Service Requests — Design Spec
**Date:** 2026-07-03
**Project:** MiL WEX + TitlesRegister Portal

---

## Overview

A read-only portal page that lets authenticated customers view their service requests (Salesforce Cases) with filtering, and navigate to a full detail view for each case.

---

## Architecture

Two LWC page components — one per existing Experience Cloud route — plus one shared utility child:

| Component | Route | Purpose |
|---|---|---|
| `milWexMyServiceRequests` | `/my-service-requests` | Filtered list of cases |
| `milWexRequestDetail` | `/request-detail` | Full case detail (collapsible sections) |
| `milWexStatusBadge` | — | Shared utility: renders coloured `External_Status__c` pill |

Both page components are embedded directly in their `sfdc_cms__view` content.json files (same pattern as `milWexAccountSelector`).

---

## Data Model

**Object:** `Case`

**Fields used:**

| Field | API Name | Notes |
|---|---|---|
| Case Number | `CaseNumber` | Auto-generated SF reference |
| CIRAS Case ID | `CIRAS_Case_ID__c` | External registry reference |
| Subject | `Subject` | Case title |
| Type | `Type` | From `CaseType` standard value set |
| Customer-Facing Status | `External_Status__c` | Picklist: Received, In Progress, Awaiting Information, Completed, Cancelled |
| Description | `Description` | Full case description |
| Created Date | `CreatedDate` | Date submitted |
| Last Modified | `LastModifiedDate` | Last updated |
| Completion Date | `Completion_Date__c` | When case was closed |
| Expected Settlement | `Expected_Settlement__c` | Expected completion date |
| Customer Name | `Customer_Name__c` | Denormalised customer name on case |
| Customer Email | `Customer_Email__c` | Denormalised email |
| Customer Phone | `Customer_Contact_Phone__c` | Denormalised phone |
| Account | `AccountId` | Used to scope query to current user's account |
| Actioning Account | `Actioning_Account__c` | Secondary account lookup; cases are shown where either field matches |

**Status values and badge colours:**

| Value | Colour |
|---|---|
| Received | Blue `#0065a4` |
| In Progress | Orange `#e67e22` |
| Awaiting Information | Yellow `#f0b429` |
| Completed | Green `#00a94f` |
| Cancelled | Grey `#6b7280` |

---

## Apex — `WEXPortalController` additions

### `getMyServiceRequests(statusFilter, typeFilter, fromDate, toDate)`

```apex
@AuraEnabled(cacheable=true)
public static List<Case> getMyServiceRequests(
    String statusFilter, String typeFilter, Date fromDate, Date toDate
)
```

- Scopes to `AccountId = currentAccountId OR Actioning_Account__c = currentAccountId`
- Applies optional filters (null = no filter)
- Returns: `Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type, External_Status__c, CreatedDate, LastModifiedDate`
- Ordered by `CreatedDate DESC`, limit 200

### `getServiceRequestDetail(caseId)`

```apex
@AuraEnabled(cacheable=true)
public static Case getServiceRequestDetail(Id caseId)
```

- Verifies `AccountId = currentAccountId OR Actioning_Account__c = currentAccountId` — throws `AuraHandledException('Access denied.')` if not
- Returns full field set: all fields listed in the data model table above

---

## Component: `milWexStatusBadge`

**Purpose:** Renders a coloured pill for any `External_Status__c` value. Reusable across the portal.

**Props:** `@api status` (String)

**Behaviour:** Maps status string → CSS class → background/text colour. Renders a `<span class="mil-badge mil-badge--{cssClass}">{status}</span>`.

**Targets:** `lightningCommunity__Page` (so it can be used on any portal page)

---

## Component: `milWexMyServiceRequests`

### Layout

```
[Page header: "My Service Requests"]
[Filters button]          ← toggles filter panel open/closed
  [Filter panel — collapsible]
    Status: [All] [Received] [In Progress] [Awaiting Information] [Completed] [Cancelled]
    Type:   [dropdown select]
    From:   [date input]   To: [date input]
    [Clear filters]

[Results: N requests]
[Table (desktop) / Cards (mobile)]
  Col: Case #  | CIRAS ID | Type | Subject | Status badge | Date
  Each row → navigates to /request-detail?caseId={Id}
[Empty state: "No service requests found"]
[Loading skeleton]
```

### State

- `@track isLoading`, `@track cases`, `@track error`
- `@track filtersOpen = false`
- `@track statusFilter = null`, `@track typeFilter = null`, `@track fromDate = null`, `@track toDate = null`
- Filter changes call `refreshApex` on the wired result (wire with reactive `$filters` object)

### Navigation to detail

Uses `window.location.href = \`${base}/request-detail?caseId=${id}\`` (same pattern as rest of portal, avoids NavigationMixin complexity with custom params).

### Responsive

- Desktop: `<table>` with 6 columns
- Mobile (`max-width: 768px`): stack as cards, 2-line layout (Case # + Status on top, Type + Date below, Subject as body)

---

## Component: `milWexRequestDetail`

### Layout

```
[← Back to My Service Requests]
[Header: CaseNumber  ·  CIRAS_Case_ID__c        [Status badge]]

[Section: Overview]          ← collapsible (open by default)
  Type | Submitted | Last Updated | Expected Settlement

[Section: Request Details]   ← collapsible (open by default)
  Subject | Description | Customer Name | Email | Phone

[Section: Key Dates]         ← collapsible (closed by default)
  Created | Expected Settlement | Completion Date
```

### State

- Reads `caseId` from `URLSearchParams`
- `@wire(getServiceRequestDetail, { caseId: '$caseId' })` — reactive
- `@track sections = { overview: true, details: true, dates: false }`
- Each section has a toggle button; `isOpen` controls a CSS class

### Error handling

- If `caseId` is missing or Apex throws: show inline error card with a back link
- Loading state: show skeleton matching section layout

---

## Experience Cloud View Updates

Both `sfdc_cms__view` content.json files need updating to embed the new LWC components (replacing the `community_builder:htmlEditor` placeholder):

- `sfdc_cms__view/my_service_requests/content.json` → `definition: "c:milWexMyServiceRequests"`
- `sfdc_cms__view/request_detail/content.json` → `definition: "c:milWexRequestDetail"`

---

## Files to Create / Modify

| Action | Path |
|---|---|
| Create | `lwc/milWexStatusBadge/` (html, js, css, js-meta.xml) |
| Create | `lwc/milWexMyServiceRequests/` (html, js, css, js-meta.xml) |
| Create | `lwc/milWexRequestDetail/` (html, js, css, js-meta.xml) |
| Modify | `classes/WEXPortalController.cls` — add 2 methods |
| Modify | `digitalExperiences/…/sfdc_cms__view/my_service_requests/content.json` |
| Modify | `digitalExperiences/…/sfdc_cms__view/request_detail/content.json` |

---

## Out of Scope

- Creating new service requests (separate form flows already exist)
- Case comments / correspondence thread
- File attachments
- Approval actions
