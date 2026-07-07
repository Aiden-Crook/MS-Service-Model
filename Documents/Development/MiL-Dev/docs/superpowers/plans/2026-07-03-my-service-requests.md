# My Service Requests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a read-only My Service Requests portal page: a filterable list of the user's Salesforce Cases (service requests) and a collapsible detail page for each.

**Architecture:** Two LWC page components (`milWexMyServiceRequests`, `milWexRequestDetail`) embedded directly in their existing Experience Cloud `sfdc_cms__view` content.json files, plus one shared utility child (`milWexStatusBadge`). Two new Apex methods added to `WEXPortalController`. Navigation from list to detail uses `window.location.href` with the `communityBasePath`-derived base URL — consistent with the rest of the portal.

**Tech Stack:** Salesforce LWC (API v62.0), Apex (`with sharing`), Experience Cloud LWR, `@wire` with reactive params for filtered Apex queries.

## Global Constraints

- API version: `62.0` in all `js-meta.xml` files
- LWC template directives: use `if:true` / `if:false` (not `lwc:if`) — matches existing portal components
- Apex pattern: scope all SOQL to current user via `getCurrentAccountId()` from `WEXPortalController` (already exists)
- Deploy target org: `MiL-Dev` — always include `--ignore-conflicts` flag
- Deploy LWC via `--source-dir`; deploy portal bundle via `--metadata "DigitalExperienceBundle:site/Portal1"`
- After portal bundle deploy: run `sf community publish --name "Portal" --target-org MiL-Dev`
- CSS colours: MiL blue `#0065a4`, MiL green `#00a94f`, max content width `1140px`, consistent with `milWexHeader.css`

---

## File Map

| Action | File |
|---|---|
| Modify | `force-app/main/default/classes/WEXPortalController.cls` |
| Modify | `force-app/main/default/classes/WEXPortalControllerTest.cls` |
| Create | `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.html` |
| Create | `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.js` |
| Create | `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.css` |
| Create | `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.js-meta.xml` |
| Create | `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.html` |
| Create | `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.js` |
| Create | `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.css` |
| Create | `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.js-meta.xml` |
| Create | `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.html` |
| Create | `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.js` |
| Create | `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.css` |
| Create | `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.js-meta.xml` |
| Modify | `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/my_service_requests/content.json` |
| Modify | `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/request_detail/content.json` |

---

## Task 1: Apex — Service Request methods

**Files:**
- Modify: `force-app/main/default/classes/WEXPortalController.cls`
- Modify: `force-app/main/default/classes/WEXPortalControllerTest.cls`

**Interfaces:**
- Produces:
  - `WEXPortalController.getMyServiceRequests(String statusFilter, String typeFilter, String fromDate, String toDate): List<Case>`
  - `WEXPortalController.getServiceRequestDetail(Id caseId): Case`

- [ ] **Step 1: Add methods to `WEXPortalController.cls`**

Open `force-app/main/default/classes/WEXPortalController.cls` and add the following block immediately before the closing `}` of the class:

```apex
    // ── Service Requests ─────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Case> getMyServiceRequests(
        String statusFilter, String typeFilter, String fromDate, String toDate
    ) {
        Id accountId = getCurrentAccountId();
        Date fd = String.isNotBlank(fromDate) ? Date.valueOf(fromDate) : null;
        Date td = String.isNotBlank(toDate)   ? Date.valueOf(toDate)   : null;

        String q = 'SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type, ' +
                   'External_Status__c, CreatedDate, LastModifiedDate ' +
                   'FROM Case ' +
                   'WHERE (AccountId = :accountId OR Actioning_Account__c = :accountId) ';
        if (String.isNotBlank(statusFilter)) q += 'AND External_Status__c = :statusFilter ';
        if (String.isNotBlank(typeFilter))   q += 'AND Type = :typeFilter ';
        if (fd != null)                      q += 'AND CreatedDate >= :fd ';
        if (td != null)                      q += 'AND CreatedDate <= :td ';
        q += 'ORDER BY CreatedDate DESC LIMIT 200';
        return Database.query(q);
    }

    @AuraEnabled(cacheable=true)
    public static Case getServiceRequestDetail(Id caseId) {
        if (caseId == null) throw new AuraHandledException('Case ID is required.');
        Id accountId = getCurrentAccountId();
        List<Case> cases = [
            SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type,
                   External_Status__c, Description, CreatedDate, LastModifiedDate,
                   Completion_Date__c, Expected_Settlement__c,
                   Customer_Name__c, Customer_Email__c, Customer_Contact_Phone__c
            FROM Case
            WHERE Id = :caseId
            AND (AccountId = :accountId OR Actioning_Account__c = :accountId)
            LIMIT 1
        ];
        if (cases.isEmpty()) throw new AuraHandledException('Access denied.');
        return cases[0];
    }
```

- [ ] **Step 2: Add tests to `WEXPortalControllerTest.cls`**

Open `force-app/main/default/classes/WEXPortalControllerTest.cls` and add the following test methods before the closing `}` of the class. The existing `@TestSetup` creates an Account with `Name = 'Portal Test Account'` — use it here.

```apex
    @IsTest
    static void testGetMyServiceRequests_noFilters() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        insert new Case(Subject = 'Test Transfer', Type = 'Internal Annual Transfer – DE',
                        AccountId = acc.Id, External_Status__c = 'Received');

        Test.startTest();
        List<Case> results = WEXPortalController.getMyServiceRequests(null, null, null, null);
        Test.stopTest();

        System.assertNotEquals(null, results);
    }

    @IsTest
    static void testGetMyServiceRequests_withStatusFilter() {
        Test.startTest();
        List<Case> results = WEXPortalController.getMyServiceRequests('Received', null, null, null);
        Test.stopTest();

        System.assertNotEquals(null, results);
        for (Case c : results) {
            System.assertEquals('Received', c.External_Status__c);
        }
    }

    @IsTest
    static void testGetMyServiceRequests_withDateFilter() {
        Test.startTest();
        String today = String.valueOf(Date.today());
        List<Case> results = WEXPortalController.getMyServiceRequests(null, null, today, today);
        Test.stopTest();

        System.assertNotEquals(null, results);
    }

    @IsTest
    static void testGetServiceRequestDetail_nullIdThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXPortalController.getServiceRequestDetail(null);
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();

        System.assertEquals(true, threw, 'Expected AuraHandledException for null caseId');
    }

    @IsTest
    static void testGetServiceRequestDetail_accessDenied() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        Case c = new Case(Subject = 'Inaccessible', AccountId = acc.Id);
        insert c;

        Test.startTest();
        Boolean threw = false;
        try {
            // Running user has no AccountId, so case won't match the ownership filter
            WEXPortalController.getServiceRequestDetail(c.Id);
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();

        System.assertEquals(true, threw, 'Expected AuraHandledException for inaccessible case');
    }
```

- [ ] **Step 3: Deploy and run tests**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXPortalController.cls \
  --source-dir force-app/main/default/classes/WEXPortalControllerTest.cls \
  --ignore-conflicts \
  --target-org MiL-Dev 2>&1 | tail -20
```

Expected: `Status: Succeeded`, `State: Changed` for both files.

```bash
sf apex run test \
  --class-names WEXPortalControllerTest \
  --result-format human \
  --target-org MiL-Dev 2>&1 | tail -30
```

Expected: all tests pass including the 5 new methods.

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/classes/WEXPortalController.cls \
        force-app/main/default/classes/WEXPortalControllerTest.cls
git commit -m "$(cat <<'EOF'
feat(apex): add getMyServiceRequests and getServiceRequestDetail

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: `milWexStatusBadge` LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.html`
- Create: `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.js`
- Create: `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.css`
- Create: `force-app/main/default/lwc/milWexStatusBadge/milWexStatusBadge.js-meta.xml`

**Interfaces:**
- Consumes: nothing
- Produces: `<c-mil-wex-status-badge status="Received">` — renders a coloured pill. Used by Tasks 3 and 4.

- [ ] **Step 1: Create `milWexStatusBadge.html`**

```html
<template>
    <span class={badgeClass}>{status}</span>
</template>
```

- [ ] **Step 2: Create `milWexStatusBadge.js`**

```javascript
import { LightningElement, api } from 'lwc';

const CLASS_MAP = {
    'Received':             'received',
    'In Progress':          'in-progress',
    'Awaiting Information': 'awaiting',
    'Completed':            'completed',
    'Cancelled':            'cancelled',
};

export default class MilWexStatusBadge extends LightningElement {
    @api status;

    get badgeClass() {
        const key = CLASS_MAP[this.status] || 'default';
        return `mil-badge mil-badge--${key}`;
    }
}
```

- [ ] **Step 3: Create `milWexStatusBadge.css`**

```css
:host { display: inline-flex; }

.mil-badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 12px;
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
}

.mil-badge--received      { background: #dbeafe; color: #0065a4; }
.mil-badge--in-progress   { background: #fef3c7; color: #b45309; }
.mil-badge--awaiting      { background: #fef9c3; color: #854d0e; }
.mil-badge--completed     { background: #dcfce7; color: #15803d; }
.mil-badge--cancelled     { background: #f3f4f6; color: #6b7280; }
.mil-badge--default       { background: #f3f4f6; color: #374151; }
```

- [ ] **Step 4: Create `milWexStatusBadge.js-meta.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>false</isExposed>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexStatusBadge \
  --ignore-conflicts \
  --target-org MiL-Dev 2>&1 | tail -15
```

Expected: `Status: Succeeded`, `State: Created`.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexStatusBadge/
git commit -m "$(cat <<'EOF'
feat(lwc): add milWexStatusBadge utility component

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: `milWexMyServiceRequests` LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.html`
- Create: `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.js`
- Create: `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.css`
- Create: `force-app/main/default/lwc/milWexMyServiceRequests/milWexMyServiceRequests.js-meta.xml`

**Interfaces:**
- Consumes:
  - `WEXPortalController.getMyServiceRequests(statusFilter, typeFilter, fromDate, toDate)` — from Task 1
  - `<c-mil-wex-status-badge status={...}>` — from Task 2
  - `communityBasePath` from `@salesforce/community/basePath`
- Produces: page embedded at `/my-service-requests` in the portal

- [ ] **Step 1: Create `milWexMyServiceRequests.html`**

Both `.sr-table-wrap` (desktop) and `.sr-cards` (mobile) are rendered together — CSS media queries handle show/hide. The `<select>` for type filter uses `{typeOptions}` derived from the first data load.

```html
<template>
    <div class="sr-page">

        <div class="sr-page__header">
            <h1 class="sr-page__title">My Service Requests</h1>
            <button class="sr-filter-btn" onclick={toggleFilters}>
                <svg class="sr-filter-btn__icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M3 5h14M6 10h8M9 15h2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
                </svg>
                Filters
                <template if:true={hasActiveFilters}>
                    <span class="sr-filter-btn__dot" aria-label="filters active"></span>
                </template>
            </button>
        </div>

        <template if:true={filtersOpen}>
            <div class="sr-filters">

                <div class="sr-filters__group">
                    <span class="sr-filters__label">Status</span>
                    <div class="sr-filters__pills">
                        <template for:each={statusOptions} for:item="opt">
                            <button key={opt.value}
                                    class={opt.btnClass}
                                    data-value={opt.value}
                                    onclick={handleStatusFilter}>
                                {opt.label}
                            </button>
                        </template>
                    </div>
                </div>

                <div class="sr-filters__row">
                    <div class="sr-filters__group">
                        <label class="sr-filters__label" for="typeFilter">Type</label>
                        <select id="typeFilter" class="sr-filters__select" onchange={handleTypeFilter}>
                            <option value="">All Types</option>
                            <template for:each={typeOptions} for:item="opt">
                                <option key={opt} value={opt}>{opt}</option>
                            </template>
                        </select>
                    </div>

                    <div class="sr-filters__group">
                        <span class="sr-filters__label">Date Submitted</span>
                        <div class="sr-filters__dates">
                            <div class="sr-filters__date-field">
                                <label class="sr-filters__date-label" for="fromDate">From</label>
                                <input id="fromDate" type="date" class="sr-filters__date-input"
                                       value={fromDate} onchange={handleFromDate}/>
                            </div>
                            <div class="sr-filters__date-field">
                                <label class="sr-filters__date-label" for="toDate">To</label>
                                <input id="toDate" type="date" class="sr-filters__date-input"
                                       value={toDate} onchange={handleToDate}/>
                            </div>
                        </div>
                    </div>
                </div>

                <template if:true={hasActiveFilters}>
                    <button class="sr-filters__clear" onclick={clearFilters}>Clear filters</button>
                </template>

            </div>
        </template>

        <template if:true={isLoading}>
            <div class="sr-loading">
                <lightning-spinner alternative-text="Loading requests" size="medium"></lightning-spinner>
            </div>
        </template>

        <template if:false={isLoading}>

            <template if:true={hasError}>
                <div class="sr-error">
                    <p class="sr-error__msg">{error}</p>
                </div>
            </template>

            <template if:false={hasError}>

                <p class="sr-count">{resultLabel}</p>

                <template if:true={hasCases}>

                    <div class="sr-table-wrap">
                        <table class="sr-table">
                            <thead>
                                <tr>
                                    <th scope="col">Case #</th>
                                    <th scope="col">CIRAS ID</th>
                                    <th scope="col">Type</th>
                                    <th scope="col">Subject</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Submitted</th>
                                </tr>
                            </thead>
                            <tbody>
                                <template for:each={cases} for:item="c">
                                    <tr key={c.Id} class="sr-table__row"
                                        onclick={handleRowClick} data-id={c.Id}
                                        tabindex="0" role="button"
                                        aria-label={c.Subject}>
                                        <td class="sr-table__case-num">{c.CaseNumber}</td>
                                        <td class="sr-table__ciras">{c.CIRAS_Case_ID__c}</td>
                                        <td>{c.Type}</td>
                                        <td class="sr-table__subject">{c.Subject}</td>
                                        <td><c-mil-wex-status-badge status={c.External_Status__c}></c-mil-wex-status-badge></td>
                                        <td class="sr-table__date">{c.formattedDate}</td>
                                    </tr>
                                </template>
                            </tbody>
                        </table>
                    </div>

                    <div class="sr-cards">
                        <template for:each={cases} for:item="c">
                            <div key={c.Id} class="sr-card"
                                 onclick={handleRowClick} data-id={c.Id}
                                 role="button" tabindex="0"
                                 aria-label={c.Subject}>
                                <div class="sr-card__top">
                                    <span class="sr-card__num">{c.CaseNumber}</span>
                                    <c-mil-wex-status-badge status={c.External_Status__c}></c-mil-wex-status-badge>
                                </div>
                                <div class="sr-card__mid">
                                    <span class="sr-card__type">{c.Type}</span>
                                    <span class="sr-card__date">{c.formattedDate}</span>
                                </div>
                                <p class="sr-card__subject">{c.Subject}</p>
                            </div>
                        </template>
                    </div>

                </template>

                <template if:false={hasCases}>
                    <div class="sr-empty">
                        <p class="sr-empty__msg">No service requests found.</p>
                        <template if:true={hasActiveFilters}>
                            <button class="sr-filters__clear" onclick={clearFilters}>Clear filters</button>
                        </template>
                    </div>
                </template>

            </template>
        </template>

    </div>
</template>
```

- [ ] **Step 2: Create `milWexMyServiceRequests.js`**

```javascript
import { LightningElement, wire, track } from 'lwc';
import getMyServiceRequests from '@salesforce/apex/WEXPortalController.getMyServiceRequests';
import communityBasePath from '@salesforce/community/basePath';

const STATUSES = ['Received', 'In Progress', 'Awaiting Information', 'Completed', 'Cancelled'];

export default class MilWexMyServiceRequests extends LightningElement {
    @track isLoading = true;
    @track cases = [];
    @track error = null;
    @track filtersOpen = false;
    @track statusFilter = null;
    @track typeFilter = null;
    @track fromDate = null;
    @track toDate = null;
    @track _typeOptions = [];

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    @wire(getMyServiceRequests, {
        statusFilter: '$statusFilter',
        typeFilter: '$typeFilter',
        fromDate: '$fromDate',
        toDate: '$toDate'
    })
    wiredCases({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.cases = data.map(c => ({
                Id: c.Id,
                CaseNumber: c.CaseNumber,
                CIRAS_Case_ID__c: c.CIRAS_Case_ID__c || '—',
                Subject: c.Subject || '(no subject)',
                Type: c.Type || '—',
                External_Status__c: c.External_Status__c,
                formattedDate: c.CreatedDate
                    ? new Date(c.CreatedDate).toLocaleDateString('en-AU', {
                          day: '2-digit', month: 'short', year: 'numeric'
                      })
                    : '—',
            }));
            if (this._typeOptions.length === 0 && !this.typeFilter) {
                this._typeOptions = [...new Set(data.map(c => c.Type).filter(Boolean))].sort();
            }
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load service requests.';
            this.cases = [];
        }
    }

    get statusOptions() {
        return [
            {
                label: 'All', value: '',
                btnClass: `sr-filter-pill${!this.statusFilter ? ' sr-filter-pill--active' : ''}`
            },
            ...STATUSES.map(s => ({
                label: s, value: s,
                btnClass: `sr-filter-pill${this.statusFilter === s ? ' sr-filter-pill--active' : ''}`
            }))
        ];
    }

    get typeOptions() { return this._typeOptions; }
    get hasCases()    { return this.cases.length > 0; }
    get hasError()    { return !!this.error; }

    get hasActiveFilters() {
        return !!(this.statusFilter || this.typeFilter || this.fromDate || this.toDate);
    }

    get resultLabel() {
        const n = this.cases.length;
        return `${n} request${n !== 1 ? 's' : ''}`;
    }

    toggleFilters() { this.filtersOpen = !this.filtersOpen; }

    handleStatusFilter(evt) {
        const val = evt.currentTarget.dataset.value;
        this.isLoading = true;
        this.statusFilter = val || null;
    }

    handleTypeFilter(evt) {
        this.isLoading = true;
        this.typeFilter = evt.target.value || null;
    }

    handleFromDate(evt) {
        this.isLoading = true;
        this.fromDate = evt.target.value || null;
    }

    handleToDate(evt) {
        this.isLoading = true;
        this.toDate = evt.target.value || null;
    }

    clearFilters() {
        this.isLoading = true;
        this.statusFilter = null;
        this.typeFilter = null;
        this.fromDate = null;
        this.toDate = null;
    }

    handleRowClick(evt) {
        const id = evt.currentTarget.dataset.id;
        window.location.href = `${this.base}/request-detail?caseId=${id}`;
    }
}
```

- [ ] **Step 3: Create `milWexMyServiceRequests.css`**

```css
.sr-page {
    max-width: 1140px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
}

/* ── Page header ─────────────────────────────────────────────────────────── */
.sr-page__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.25rem;
    flex-wrap: wrap;
    gap: 0.75rem;
}

.sr-page__title {
    font-size: 1.6rem;
    font-weight: 700;
    color: #1a1a1a;
    margin: 0;
}

/* ── Filter button ───────────────────────────────────────────────────────── */
.sr-filter-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    color: #374151;
    cursor: pointer;
    position: relative;
    transition: border-color 150ms, background 150ms;
}

.sr-filter-btn:hover { border-color: #0065a4; color: #0065a4; }

.sr-filter-btn__icon { width: 16px; height: 16px; flex-shrink: 0; }

.sr-filter-btn__dot {
    width: 7px;
    height: 7px;
    background: #0065a4;
    border-radius: 50%;
    flex-shrink: 0;
}

/* ── Filter panel ────────────────────────────────────────────────────────── */
.sr-filters {
    background: #f8f9fa;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.25rem 1.5rem;
    margin-bottom: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.sr-filters__group {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.sr-filters__row {
    display: flex;
    gap: 1.5rem;
    flex-wrap: wrap;
}

.sr-filters__row .sr-filters__group { flex: 1; min-width: 200px; }

.sr-filters__label {
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #6b7280;
}

.sr-filters__pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.sr-filter-pill {
    padding: 4px 12px;
    border-radius: 20px;
    border: 1px solid #d1d5db;
    background: #ffffff;
    font-size: 0.825rem;
    font-weight: 500;
    color: #374151;
    cursor: pointer;
    transition: background 120ms, border-color 120ms, color 120ms;
}

.sr-filter-pill:hover { border-color: #0065a4; color: #0065a4; }

.sr-filter-pill--active {
    background: #0065a4;
    border-color: #0065a4;
    color: #ffffff;
}

.sr-filters__select {
    padding: 6px 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 0.875rem;
    color: #374151;
    background: #ffffff;
    max-width: 280px;
}

.sr-filters__dates {
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
}

.sr-filters__date-field {
    display: flex;
    flex-direction: column;
    gap: 3px;
}

.sr-filters__date-label {
    font-size: 0.75rem;
    color: #6b7280;
    font-weight: 500;
}

.sr-filters__date-input {
    padding: 5px 8px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 0.875rem;
    color: #374151;
}

.sr-filters__clear {
    align-self: flex-start;
    padding: 4px 12px;
    border: none;
    background: none;
    color: #c23934;
    font-size: 0.825rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: underline;
}

/* ── Loading / error / empty ─────────────────────────────────────────────── */
.sr-loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
}

.sr-error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 8px;
    padding: 1rem 1.25rem;
    margin-bottom: 1rem;
}

.sr-error__msg { color: #c23934; margin: 0; font-size: 0.9rem; }

.sr-empty {
    text-align: center;
    padding: 3rem 1rem;
    color: #6b7280;
}

.sr-empty__msg { font-size: 1rem; margin: 0 0 0.75rem; }

.sr-count {
    font-size: 0.85rem;
    color: #6b7280;
    margin: 0 0 0.75rem;
}

/* ── Desktop table ───────────────────────────────────────────────────────── */
.sr-table-wrap {
    overflow-x: auto;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
}

.sr-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
}

.sr-table thead th {
    background: #f8f9fa;
    padding: 10px 14px;
    text-align: left;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #6b7280;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
}

.sr-table tbody tr { border-bottom: 1px solid #f0f0f0; }
.sr-table tbody tr:last-child { border-bottom: none; }

.sr-table__row {
    cursor: pointer;
    transition: background 120ms;
}

.sr-table__row:hover { background: #f5f9fd; }

.sr-table td {
    padding: 12px 14px;
    vertical-align: middle;
    color: #1a1a1a;
}

.sr-table__case-num { font-weight: 600; color: #0065a4; white-space: nowrap; }
.sr-table__ciras    { color: #6b7280; white-space: nowrap; }
.sr-table__subject  { max-width: 280px; }
.sr-table__date     { white-space: nowrap; color: #6b7280; }

/* ── Mobile cards ────────────────────────────────────────────────────────── */
.sr-cards { display: none; }

.sr-card {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1rem 1.25rem;
    margin-bottom: 0.75rem;
    cursor: pointer;
    background: #ffffff;
    transition: box-shadow 150ms;
}

.sr-card:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.08); }

.sr-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.4rem;
}

.sr-card__num  { font-size: 0.85rem; font-weight: 700; color: #0065a4; }

.sr-card__mid {
    display: flex;
    justify-content: space-between;
    margin-bottom: 0.4rem;
}

.sr-card__type { font-size: 0.78rem; color: #6b7280; }
.sr-card__date { font-size: 0.78rem; color: #6b7280; }
.sr-card__subject { font-size: 0.9rem; color: #1a1a1a; margin: 0; font-weight: 500; }

/* ── Responsive ─────────────────────────────────────────────────────────── */
@media (max-width: 768px) {
    .sr-page { padding: 1.25rem 1rem; }
    .sr-table-wrap { display: none; }
    .sr-cards { display: block; }
    .sr-filters__row { flex-direction: column; gap: 1rem; }
}
```

- [ ] **Step 4: Create `milWexMyServiceRequests.js-meta.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightningCommunity__Page</target>
    </targets>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexMyServiceRequests \
  --ignore-conflicts \
  --target-org MiL-Dev 2>&1 | tail -15
```

Expected: `Status: Succeeded`, `State: Created`.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexMyServiceRequests/
git commit -m "$(cat <<'EOF'
feat(lwc): add milWexMyServiceRequests list page

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: `milWexRequestDetail` LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.html`
- Create: `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.js`
- Create: `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.css`
- Create: `force-app/main/default/lwc/milWexRequestDetail/milWexRequestDetail.js-meta.xml`

**Interfaces:**
- Consumes:
  - `WEXPortalController.getServiceRequestDetail(Id caseId)` — from Task 1
  - `<c-mil-wex-status-badge status={...}>` — from Task 2
  - `communityBasePath` from `@salesforce/community/basePath`
  - `caseId` read from `window.location.search` URLSearchParams
- Produces: page embedded at `/request-detail?caseId={id}` in the portal

- [ ] **Step 1: Create `milWexRequestDetail.html`**

Section body uses `if:true={sections.X}` where X is `overview`, `details`, or `dates`. Both desktop and mobile use the same layout (no responsive switch needed — `dl` grid handles it naturally).

```html
<template>
    <div class="rd-page">

        <a href={backUrl} class="rd-back">&#8592; My Service Requests</a>

        <template if:true={isLoading}>
            <div class="rd-loading">
                <lightning-spinner alternative-text="Loading request" size="medium"></lightning-spinner>
            </div>
        </template>

        <template if:false={isLoading}>

            <template if:true={hasError}>
                <div class="rd-error-card">
                    <p class="rd-error-card__msg">{error}</p>
                    <a href={backUrl} class="rd-error-card__link">&#8592; Back to My Service Requests</a>
                </div>
            </template>

            <template if:false={hasError}>
                <template if:true={caseRecord}>

                    <div class="rd-header">
                        <div class="rd-header__ids">
                            <span class="rd-header__case-num">{caseRecord.CaseNumber}</span>
                            <template if:true={caseRecord.CIRAS_Case_ID__c}>
                                <span class="rd-header__sep" aria-hidden="true">·</span>
                                <span class="rd-header__ciras">{caseRecord.CIRAS_Case_ID__c}</span>
                            </template>
                        </div>
                        <c-mil-wex-status-badge status={caseRecord.External_Status__c}></c-mil-wex-status-badge>
                    </div>

                    <!-- Overview -->
                    <div class="rd-section">
                        <button class="rd-section__toggle" onclick={toggleSection} data-section="overview"
                                aria-expanded={sections.overview}>
                            <span class="rd-section__title">Overview</span>
                            <span class={overviewChevronClass} aria-hidden="true">&#8250;</span>
                        </button>
                        <template if:true={sections.overview}>
                            <div class="rd-section__body">
                                <dl class="rd-fields">
                                    <div class="rd-field">
                                        <dt>Type</dt>
                                        <dd>{caseRecord.Type}</dd>
                                    </div>
                                    <div class="rd-field">
                                        <dt>Status</dt>
                                        <dd>{caseRecord.External_Status__c}</dd>
                                    </div>
                                    <div class="rd-field">
                                        <dt>Submitted</dt>
                                        <dd>{formattedCreatedDate}</dd>
                                    </div>
                                    <div class="rd-field">
                                        <dt>Last Updated</dt>
                                        <dd>{formattedLastModified}</dd>
                                    </div>
                                    <template if:true={caseRecord.Expected_Settlement__c}>
                                        <div class="rd-field">
                                            <dt>Expected Settlement</dt>
                                            <dd>{formattedExpectedSettlement}</dd>
                                        </div>
                                    </template>
                                </dl>
                            </div>
                        </template>
                    </div>

                    <!-- Request Details -->
                    <div class="rd-section">
                        <button class="rd-section__toggle" onclick={toggleSection} data-section="details"
                                aria-expanded={sections.details}>
                            <span class="rd-section__title">Request Details</span>
                            <span class={detailsChevronClass} aria-hidden="true">&#8250;</span>
                        </button>
                        <template if:true={sections.details}>
                            <div class="rd-section__body">
                                <dl class="rd-fields">
                                    <template if:true={caseRecord.Subject}>
                                        <div class="rd-field">
                                            <dt>Subject</dt>
                                            <dd>{caseRecord.Subject}</dd>
                                        </div>
                                    </template>
                                    <template if:true={caseRecord.Description}>
                                        <div class="rd-field rd-field--full">
                                            <dt>Description</dt>
                                            <dd class="rd-field__description">{caseRecord.Description}</dd>
                                        </div>
                                    </template>
                                    <template if:true={caseRecord.Customer_Name__c}>
                                        <div class="rd-field">
                                            <dt>Contact Name</dt>
                                            <dd>{caseRecord.Customer_Name__c}</dd>
                                        </div>
                                    </template>
                                    <template if:true={caseRecord.Customer_Email__c}>
                                        <div class="rd-field">
                                            <dt>Email</dt>
                                            <dd><a href={emailHref}>{caseRecord.Customer_Email__c}</a></dd>
                                        </div>
                                    </template>
                                    <template if:true={caseRecord.Customer_Contact_Phone__c}>
                                        <div class="rd-field">
                                            <dt>Phone</dt>
                                            <dd><a href={phoneHref}>{caseRecord.Customer_Contact_Phone__c}</a></dd>
                                        </div>
                                    </template>
                                </dl>
                            </div>
                        </template>
                    </div>

                    <!-- Key Dates -->
                    <div class="rd-section">
                        <button class="rd-section__toggle" onclick={toggleSection} data-section="dates"
                                aria-expanded={sections.dates}>
                            <span class="rd-section__title">Key Dates</span>
                            <span class={datesChevronClass} aria-hidden="true">&#8250;</span>
                        </button>
                        <template if:true={sections.dates}>
                            <div class="rd-section__body">
                                <dl class="rd-fields">
                                    <div class="rd-field">
                                        <dt>Created</dt>
                                        <dd>{formattedCreatedDate}</dd>
                                    </div>
                                    <template if:true={caseRecord.Expected_Settlement__c}>
                                        <div class="rd-field">
                                            <dt>Expected Settlement</dt>
                                            <dd>{formattedExpectedSettlement}</dd>
                                        </div>
                                    </template>
                                    <template if:true={caseRecord.Completion_Date__c}>
                                        <div class="rd-field">
                                            <dt>Completion Date</dt>
                                            <dd>{formattedCompletionDate}</dd>
                                        </div>
                                    </template>
                                </dl>
                            </div>
                        </template>
                    </div>

                </template>
            </template>
        </template>

    </div>
</template>
```

- [ ] **Step 2: Create `milWexRequestDetail.js`**

```javascript
import { LightningElement, wire, track } from 'lwc';
import getServiceRequestDetail from '@salesforce/apex/WEXPortalController.getServiceRequestDetail';
import communityBasePath from '@salesforce/community/basePath';

const fmt = (dateStr) => dateStr
    ? new Date(dateStr).toLocaleDateString('en-AU', {
          day: '2-digit', month: 'short', year: 'numeric'
      })
    : '—';

export default class MilWexRequestDetail extends LightningElement {
    @track caseRecord = null;
    @track isLoading = true;
    @track error = null;
    @track sections = { overview: true, details: true, dates: false };

    caseId = new URLSearchParams(window.location.search).get('caseId');

    connectedCallback() {
        if (!this.caseId) {
            this.isLoading = false;
            this.error = 'No request ID provided. Please return to My Service Requests and try again.';
        }
    }

    @wire(getServiceRequestDetail, { caseId: '$caseId' })
    wiredCase({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.caseRecord = data;
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load this request.';
        }
    }

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl()  { return `${this.base}/my-service-requests`; }
    get hasError() { return !!this.error; }

    get formattedCreatedDate()        { return fmt(this.caseRecord?.CreatedDate); }
    get formattedLastModified()       { return fmt(this.caseRecord?.LastModifiedDate); }
    get formattedExpectedSettlement() { return fmt(this.caseRecord?.Expected_Settlement__c); }
    get formattedCompletionDate()     { return fmt(this.caseRecord?.Completion_Date__c); }

    get emailHref() { return `mailto:${this.caseRecord?.Customer_Email__c}`; }
    get phoneHref() { return `tel:${this.caseRecord?.Customer_Contact_Phone__c}`; }

    get overviewChevronClass() {
        return `rd-section__chevron${this.sections.overview ? ' rd-section__chevron--open' : ''}`;
    }
    get detailsChevronClass() {
        return `rd-section__chevron${this.sections.details ? ' rd-section__chevron--open' : ''}`;
    }
    get datesChevronClass() {
        return `rd-section__chevron${this.sections.dates ? ' rd-section__chevron--open' : ''}`;
    }

    toggleSection(evt) {
        const s = evt.currentTarget.dataset.section;
        this.sections = { ...this.sections, [s]: !this.sections[s] };
    }
}
```

- [ ] **Step 3: Create `milWexRequestDetail.css`**

```css
.rd-page {
    max-width: 860px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
}

/* ── Back link ───────────────────────────────────────────────────────────── */
.rd-back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #0065a4;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
    margin-bottom: 1.5rem;
}

.rd-back:hover { text-decoration: underline; }

/* ── Loading ─────────────────────────────────────────────────────────────── */
.rd-loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
}

/* ── Error card ──────────────────────────────────────────────────────────── */
.rd-error-card {
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 8px;
    padding: 1.5rem;
}

.rd-error-card__msg  { color: #c23934; margin: 0 0 0.75rem; font-size: 0.95rem; }
.rd-error-card__link { color: #0065a4; font-size: 0.875rem; font-weight: 600; }

/* ── Case header ─────────────────────────────────────────────────────────── */
.rd-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1.75rem;
    padding-bottom: 1.25rem;
    border-bottom: 2px solid #e5e7eb;
}

.rd-header__ids {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
}

.rd-header__case-num {
    font-size: 1.35rem;
    font-weight: 700;
    color: #0065a4;
}

.rd-header__sep  { color: #9ca3af; font-size: 1.2rem; }

.rd-header__ciras {
    font-size: 1rem;
    font-weight: 600;
    color: #6b7280;
}

/* ── Collapsible sections ────────────────────────────────────────────────── */
.rd-section {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    margin-bottom: 0.75rem;
    overflow: hidden;
}

.rd-section__toggle {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 1.25rem;
    background: #f8f9fa;
    border: none;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1a1a1a;
    text-align: left;
    transition: background 120ms;
}

.rd-section__toggle:hover { background: #f0f4f8; }

.rd-section__title { flex: 1; }

.rd-section__chevron {
    font-size: 1.4rem;
    color: #6b7280;
    line-height: 1;
    transform: rotate(0deg);
    transition: transform 200ms;
    display: inline-block;
}

.rd-section__chevron--open {
    transform: rotate(90deg);
}

.rd-section__body {
    padding: 1.25rem 1.5rem;
    border-top: 1px solid #e5e7eb;
}

/* ── Fields grid ─────────────────────────────────────────────────────────── */
.rd-fields {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 1rem 1.5rem;
    margin: 0;
}

.rd-field {
    display: flex;
    flex-direction: column;
    gap: 3px;
}

.rd-field--full {
    grid-column: 1 / -1;
}

.rd-field dt {
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: #6b7280;
}

.rd-field dd {
    font-size: 0.9rem;
    color: #1a1a1a;
    margin: 0;
    word-break: break-word;
}

.rd-field dd a { color: #0065a4; }
.rd-field dd a:hover { text-decoration: underline; }

.rd-field__description {
    white-space: pre-wrap;
    line-height: 1.5;
}

/* ── Responsive ─────────────────────────────────────────────────────────── */
@media (max-width: 600px) {
    .rd-page { padding: 1.25rem 1rem; }
    .rd-fields { grid-template-columns: 1fr; }
}
```

- [ ] **Step 4: Create `milWexRequestDetail.js-meta.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightningCommunity__Page</target>
    </targets>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexRequestDetail \
  --ignore-conflicts \
  --target-org MiL-Dev 2>&1 | tail -15
```

Expected: `Status: Succeeded`, `State: Created`.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexRequestDetail/
git commit -m "$(cat <<'EOF'
feat(lwc): add milWexRequestDetail page with collapsible sections

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Embed LWCs in portal views + deploy all

**Files:**
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/my_service_requests/content.json`
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/request_detail/content.json`

**Interfaces:**
- Consumes: `milWexMyServiceRequests` (Task 3) and `milWexRequestDetail` (Task 4) already deployed

- [ ] **Step 1: Update `my_service_requests/content.json`**

Replace the entire file with the following. The only change is the `"children"` array of the `col1` region — replacing the `community_builder:htmlEditor` component with `c:milWexMyServiceRequests`. All UUIDs and structural fields stay identical.

```json
{
  "type": "sfdc_cms__view",
  "title": "My Service Requests",
  "contentBody": {
    "component": {
      "children": [
        {
          "children": [
            {
              "attributes": {
                "backgroundImageConfig": "",
                "backgroundImageOverlay": "rgba(0,0,0,0)",
                "componentSpacerSize": "",
                "dxpStyle": {},
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"1394c413-f47c-414b-8086-015f0dd83cbb\", \"columns\": [{\"UUID\": \"388778e4-1ff7-493e-a7c5-b49f53fa52df\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milWexMyServiceRequests",
                      "id": "53617851-cf40-4d83-9a85-4ded1a35c970",
                      "type": "component"
                    }
                  ],
                  "id": "c3257a9a-c81d-4b43-b449-eefa1ac11535",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "581e938b-f050-42a7-b6f3-5bdd4771ef4f",
              "type": "component"
            }
          ],
          "id": "28ae7286-2876-429e-bbd6-c449b8ddbc0a",
          "name": "content",
          "title": "Content",
          "type": "region"
        },
        {
          "children": [
            {
              "attributes": {
                "customHeadTags": "",
                "description": "",
                "dxpStyle": {},
                "pageTitle": "My Service Requests",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "87042708-81c5-42d2-8be6-91f182bd0e73",
              "type": "component"
            }
          ],
          "id": "89d6e88c-d9bc-48c4-aa17-58601de8d16a",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "1ba15827-9fc6-4e6b-8071-c2de6248081d",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-my-service-requests"
  },
  "urlName": "my-service-requests"
}
```

- [ ] **Step 2: Update `request_detail/content.json`**

Replace the entire file with the following. Only the inner component definition changes from `community_builder:htmlEditor` to `c:milWexRequestDetail`.

```json
{
  "type": "sfdc_cms__view",
  "title": "Request Detail",
  "contentBody": {
    "component": {
      "children": [
        {
          "children": [
            {
              "attributes": {
                "backgroundImageConfig": "",
                "backgroundImageOverlay": "rgba(0,0,0,0)",
                "componentSpacerSize": "",
                "dxpStyle": {},
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"e87580c3-dcf7-4671-b72b-2d5edf276d25\", \"columns\": [{\"UUID\": \"d2c1be94-82c3-4812-b4d0-d83a55500497\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milWexRequestDetail",
                      "id": "2b963381-44dd-4202-bedb-984599a660ee",
                      "type": "component"
                    }
                  ],
                  "id": "61522c06-5129-4327-a231-d02f2696cae0",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "d5c8d8a6-c342-4a51-a065-126b6aef1a81",
              "type": "component"
            }
          ],
          "id": "a74d1d0c-20d1-4272-8aae-1af44c5aa5d4",
          "name": "content",
          "title": "Content",
          "type": "region"
        },
        {
          "children": [
            {
              "attributes": {
                "customHeadTags": "",
                "description": "",
                "dxpStyle": {},
                "pageTitle": "Request Detail",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "a6f90010-71f5-42d9-8259-c0ab3c5a1566",
              "type": "component"
            }
          ],
          "id": "ec45c616-dd00-4645-85ba-a2e9e19b3a48",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "849f83e1-1da0-47f4-8ef3-7a34ef012381",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-request-detail"
  },
  "urlName": "request-detail"
}
```

- [ ] **Step 3: Deploy the portal bundle**

```bash
sf project deploy start \
  --metadata "DigitalExperienceBundle:site/Portal1" \
  --ignore-conflicts \
  --target-org MiL-Dev 2>&1 | tail -20
```

Expected: `Status: Succeeded`. Both `my_service_requests` and `request_detail` views show `State: Changed`.

- [ ] **Step 4: Publish the site**

```bash
sf community publish --name "Portal" --target-org MiL-Dev 2>&1
```

Expected: table row showing `Status: UnderConstruction` and a Job ID. MiL will receive a confirmation email when live.

- [ ] **Step 5: Smoke test**

1. Navigate to `https://murrayirrigation--dev.sandbox.preview.salesforce-experience.com/portal1/my-service-requests`
2. Verify the page loads with "My Service Requests" heading and a Filters button
3. Click Filters — filter panel should expand with Status pills, Type dropdown, and date inputs
4. Click a Status pill (e.g. "In Progress") — URL stays same, list refreshes
5. Click Clear filters — all filters reset
6. If any Cases exist: click a row — browser navigates to `/portal1/request-detail?caseId=...`
7. On detail page: verify header shows Case #, CIRAS ID, status badge
8. Toggle each section — Overview and Request Details open by default, Key Dates closed
9. Click ← My Service Requests — navigates back to list

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/my_service_requests/content.json \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/request_detail/content.json
git commit -m "$(cat <<'EOF'
feat(portal): embed service request LWCs in portal views

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```
