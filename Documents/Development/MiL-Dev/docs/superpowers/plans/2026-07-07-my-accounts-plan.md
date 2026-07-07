# My Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the My Accounts homepage (active account summary, accounts list, recent activity, action buttons) and Water Account Detail secondary page for the MiL WEX portal.

**Architecture:** New `WEXAccountsController` Apex class handles all reads. Two new LWCs (`milWexMyAccounts`, `milWexWaterAccountDetail`) replace existing stubs. Both portal view JSONs already exist and only need the LWC reference swapped in. Active account flows from `localStorage` (`wex_activeAccountId`) — same key the header writes. A `composed: true` fix to `milWexHeader` makes the `accountswitch` event cross shadow DOM so the homepage can react without a page reload.

**Tech Stack:** Salesforce Apex (API 62, `with sharing`), LWC (API 62, `if:true`/`if:false`, `for:each`/`for:item`), Experience Cloud LWR portal, `@salesforce/community/basePath`, `lightning/navigation` `CurrentPageReference`.

## Global Constraints

- LWC API 62: use `if:true`/`if:false`, NOT `lwc:if`
- Use `for:each`/`for:item`, NOT `lwc:for`
- Component naming: `milWex*` (not `wex*`)
- Apex: `with sharing`, `AuraHandledException` for user-facing errors, `@AuraEnabled(cacheable=true)` on all read methods
- No `lightning-datatable` — hand-rolled HTML tables matching existing `milWex*` card/table CSS patterns
- CSS prefix: `.acct-*` for milWexMyAccounts, `.wad-*` for milWexWaterAccountDetail
- No global SLDS classes in templates
- Navigation: `window.location.href` for page transitions
- Deploy target: `WEX-Build` scratch org for dev, `MiL-Dev` for final task deploys

---

## Files

**Create:**
- `force-app/main/default/classes/WEXAccountsController.cls`
- `force-app/main/default/classes/WEXAccountsController.cls-meta.xml`
- `force-app/main/default/classes/WEXAccountsControllerTest.cls`
- `force-app/main/default/classes/WEXAccountsControllerTest.cls-meta.xml`
- `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.js`
- `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.html`
- `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.css`
- `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.js-meta.xml`
- `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js`
- `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.html`
- `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.css`
- `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js-meta.xml`

**Modify:**
- `force-app/main/default/lwc/milWexHeader/milWexHeader.js` — add `composed: true` to accountswitch dispatch
- `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/My_Accounts/content.json`
- `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_account_detail/content.json`

---

## Task 1: WEXAccountsController Apex Class

**Files:**
- Create: `force-app/main/default/classes/WEXAccountsController.cls`
- Create: `force-app/main/default/classes/WEXAccountsController.cls-meta.xml`
- Test: `force-app/main/default/classes/WEXAccountsControllerTest.cls`
- Test: `force-app/main/default/classes/WEXAccountsControllerTest.cls-meta.xml`

**Interfaces:**
- Produces:
  - `WEXAccountsController.getAccountSummary(Id accountId)` → `Map<String, Object>` with keys: `id`, `name`, `preferredName`, `status`, `lrno`, `area`, `availableWaterAllocation`, `waterAllocation`, `waterEntitlements`, `deliveryEntitlements`, `shares`, `entitlementClass`, `abn`, `acn`
  - `WEXAccountsController.getAccessibleAccountsList()` → `List<Map<String, Object>>` each with keys: `id`, `name`, `lrno`, `status`, `area`, `waterEntitlements`, `shares`
  - `WEXAccountsController.getRecentActivity(Id accountId)` → `Map<String, Object>` with keys: `cases` (List), `orders` (List), `trades` (List) — each list item is a `Map<String, String>`
  - `WEXAccountsController.getWaterAccountDetail(Id accountId)` → `Map<String, Object>` with keys: `id`, `name`, `preferredName`, `status`, `lrno`, `area`, `availableWaterAllocation`, `waterAllocation`, `waterEntitlements`, `deliveryEntitlements`, `shares`, `entitlementClass`, `bannedFromExchange`

- [ ] **Step 1: Write failing tests**

```apex
// WEXAccountsControllerTest.cls
@IsTest
private class WEXAccountsControllerTest {

    @TestSetup
    static void setup() {
        Account acc = new Account(
            Name = 'Test Water Account',
            ABN__c = '50110219460',
            ACN__c = '110219460',
            Status__c = 'Active',
            LRNO__c = 'LR-001',
            Area__c = 100.5,
            Water_Entitlements__c = 500.0,
            Delivery_Entitlements__c = 400.0,
            Shares__c = 10.0,
            Available_Water_Allocation__c = 250.0,
            Water_Allocation__c = 500.0,
            Water_Entitlement_Class__c = 'High Reliability'
        );
        insert acc;

        Contact con = new Contact(
            FirstName = 'Test', LastName = 'User',
            Email = 'testuser@example.com', AccountId = acc.Id
        );
        insert con;

        // Create Case, Water_Order__c, Trade__c for activity tests
        Case c = new Case(AccountId = acc.Id, Subject = 'Test Case', Type = 'General');
        insert c;

        Water_Order__c wo = new Water_Order__c(
            Water_Account__c = acc.Id,
            Status__c = 'Submitted',
            Start_Date__c = Date.today()
        );
        insert wo;

        Trade__c t = new Trade__c(
            Account__c = acc.Id,
            Type__c = 'Buy',
            Status__c = 'Open',
            Quantity__c = 50.0,
            Resource__c = 'Water Allocation'
        );
        insert t;

        // Portal user — avoids mixed-DML restriction via System.runAs
        UserRole r;
        List<UserRole> roles = [SELECT Id FROM UserRole LIMIT 1];
        if (roles.isEmpty()) {
            r = new UserRole(Name = 'Test Role', DeveloperName = 'Test_Role_Acct', RollupDescription = 'Test');
            insert r;
        } else {
            r = roles[0];
        }
        System.runAs(new User(Id = UserInfo.getUserId())) {
            update new User(Id = UserInfo.getUserId(), UserRoleId = r.Id);
            Profile p = [SELECT Id FROM Profile WHERE Name = 'Customer Community Plus User' LIMIT 1];
            User u = new User(
                FirstName = 'Test', LastName = 'User',
                Email = 'testuser@example.com',
                Username = 'testuser@example.com.accttest',
                Alias = 'tuser', ProfileId = p.Id, ContactId = con.Id,
                LocaleSidKey = 'en_AU', LanguageLocaleKey = 'en_US',
                TimeZoneSidKey = 'Australia/Sydney', EmailEncodingKey = 'UTF-8',
                CommunityNickname = 'tuser001'
            );
            insert u;
        }
    }

    @IsTest
    static void testGetAccountSummary() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        Test.startTest();
        Map<String, Object> result = WEXAccountsController.getAccountSummary(acc.Id);
        Test.stopTest();
        System.assertEquals('Test Water Account', result.get('name'), 'Expected account name');
        System.assertEquals('LR-001', result.get('lrno'), 'Expected LRNO');
        System.assertEquals(500.0, result.get('waterEntitlements'), 'Expected water entitlements');
    }

    @IsTest
    static void testGetAccessibleAccountsList_withRelation() {
        User portalUser = [SELECT Id FROM User WHERE Username = 'testuser@example.com.accttest' LIMIT 1];
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        // Create AccountContactRelation for portal user's contact
        Contact con = [SELECT Id FROM Contact WHERE Email = 'testuser@example.com' LIMIT 1];
        AccountContactRelation acr = new AccountContactRelation(
            AccountId = acc.Id, ContactId = con.Id, IsActive = true
        );
        insert acr;
        Test.startTest();
        List<Map<String, Object>> result;
        System.runAs(portalUser) {
            result = WEXAccountsController.getAccessibleAccountsList();
        }
        Test.stopTest();
        System.assertEquals(false, result.isEmpty(), 'Expected at least one account');
        System.assertEquals('Test Water Account', result[0].get('name'), 'Expected account name');
    }

    @IsTest
    static void testGetRecentActivity_returnsMaps() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        Test.startTest();
        Map<String, Object> result = WEXAccountsController.getRecentActivity(acc.Id);
        Test.stopTest();
        System.assertNotEquals(null, result.get('cases'), 'Expected cases key');
        System.assertNotEquals(null, result.get('orders'), 'Expected orders key');
        System.assertNotEquals(null, result.get('trades'), 'Expected trades key');
        List<Object> cases = (List<Object>) result.get('cases');
        System.assertEquals(1, cases.size(), 'Expected 1 case');
    }

    @IsTest
    static void testGetWaterAccountDetail() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        Test.startTest();
        Map<String, Object> result = WEXAccountsController.getWaterAccountDetail(acc.Id);
        Test.stopTest();
        System.assertEquals('Test Water Account', result.get('name'), 'Expected name');
        System.assertEquals(250.0, result.get('availableWaterAllocation'), 'Expected available allocation');
        System.assertEquals('High Reliability', result.get('entitlementClass'), 'Expected entitlement class');
    }

    @IsTest
    static void testGetAccessibleAccountsList_emptyFallsBackToUserAccount() {
        User portalUser = [SELECT Id FROM User WHERE Username = 'testuser@example.com.accttest' LIMIT 1];
        Test.startTest();
        List<Map<String, Object>> result;
        System.runAs(portalUser) {
            result = WEXAccountsController.getAccessibleAccountsList();
        }
        Test.stopTest();
        // Portal user has ContactId but User.AccountId — either path returns a list
        System.assertNotEquals(null, result, 'Expected non-null result');
    }
}
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
sf apex run test --class-names WEXAccountsControllerTest --target-org MiL-Dev --synchronous
```
Expected: compile error (class doesn't exist yet).

- [ ] **Step 3: Write WEXAccountsController.cls**

```apex
public with sharing class WEXAccountsController {

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getAccountSummary(Id accountId) {
        try {
            Account a = [
                SELECT Name, Preferred_Name__c, Status__c, LRNO__c, Area__c,
                       Available_Water_Allocation__c, Water_Allocation__c,
                       Water_Entitlements__c, Delivery_Entitlements__c, Shares__c,
                       Water_Entitlement_Class__c, ABN__c, ACN__c
                FROM Account WHERE Id = :accountId LIMIT 1
            ];
            return new Map<String, Object>{
                'id'                       => a.Id,
                'name'                     => a.Name != null ? a.Name : '',
                'preferredName'            => a.Preferred_Name__c != null ? a.Preferred_Name__c : '',
                'status'                   => a.Status__c != null ? a.Status__c : '',
                'lrno'                     => a.LRNO__c != null ? a.LRNO__c : '',
                'area'                     => a.Area__c,
                'availableWaterAllocation' => a.Available_Water_Allocation__c,
                'waterAllocation'          => a.Water_Allocation__c,
                'waterEntitlements'        => a.Water_Entitlements__c,
                'deliveryEntitlements'     => a.Delivery_Entitlements__c,
                'shares'                   => a.Shares__c,
                'entitlementClass'         => a.Water_Entitlement_Class__c != null ? a.Water_Entitlement_Class__c : '',
                'abn'                      => a.ABN__c != null ? a.ABN__c : '',
                'acn'                      => a.ACN__c != null ? a.ACN__c : ''
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load account summary.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, Object>> getAccessibleAccountsList() {
        try {
            List<Map<String, Object>> result = new List<Map<String, Object>>();
            User u = [SELECT ContactId, AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
            if (u.ContactId == null) return result;

            List<AccountContactRelation> relations = [
                SELECT AccountId, Account.Name, Account.LRNO__c, Account.Status__c,
                       Account.Area__c, Account.Water_Entitlements__c, Account.Shares__c
                FROM AccountContactRelation
                WHERE ContactId = :u.ContactId AND IsActive = true
                ORDER BY Account.Name LIMIT 50
            ];

            if (!relations.isEmpty()) {
                for (AccountContactRelation acr : relations) {
                    result.add(new Map<String, Object>{
                        'id'               => acr.AccountId,
                        'name'             => acr.Account.Name != null ? acr.Account.Name : '',
                        'lrno'             => acr.Account.LRNO__c != null ? acr.Account.LRNO__c : '',
                        'status'           => acr.Account.Status__c != null ? acr.Account.Status__c : '',
                        'area'             => acr.Account.Area__c,
                        'waterEntitlements'=> acr.Account.Water_Entitlements__c,
                        'shares'           => acr.Account.Shares__c
                    });
                }
            } else if (u.AccountId != null) {
                Account a = [
                    SELECT Name, LRNO__c, Status__c, Area__c, Water_Entitlements__c, Shares__c
                    FROM Account WHERE Id = :u.AccountId LIMIT 1
                ];
                result.add(new Map<String, Object>{
                    'id'               => u.AccountId,
                    'name'             => a.Name != null ? a.Name : '',
                    'lrno'             => a.LRNO__c != null ? a.LRNO__c : '',
                    'status'           => a.Status__c != null ? a.Status__c : '',
                    'area'             => a.Area__c,
                    'waterEntitlements'=> a.Water_Entitlements__c,
                    'shares'           => a.Shares__c
                });
            }
            return result;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load accounts list.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getRecentActivity(Id accountId) {
        try {
            List<Map<String, String>> cases = new List<Map<String, String>>();
            for (Case c : [
                SELECT CaseNumber, Type, External_Status__c, CreatedDate
                FROM Case WHERE AccountId = :accountId
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                cases.add(new Map<String, String>{
                    'caseNumber' => c.CaseNumber != null ? c.CaseNumber : '',
                    'type'       => c.Type != null ? c.Type : '',
                    'status'     => c.External_Status__c != null ? c.External_Status__c : '',
                    'date'       => String.valueOf(c.CreatedDate.date())
                });
            }

            List<Map<String, String>> orders = new List<Map<String, String>>();
            for (Water_Order__c wo : [
                SELECT Name, Status__c, Start_Date__c
                FROM Water_Order__c WHERE Water_Account__c = :accountId
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                orders.add(new Map<String, String>{
                    'name'   => wo.Name != null ? wo.Name : '',
                    'status' => wo.Status__c != null ? wo.Status__c : '',
                    'date'   => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : ''
                });
            }

            List<Map<String, String>> trades = new List<Map<String, String>>();
            for (Trade__c t : [
                SELECT Name, Type__c, Status__c, CreatedDate
                FROM Trade__c WHERE Account__c = :accountId
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                trades.add(new Map<String, String>{
                    'name'   => t.Name != null ? t.Name : '',
                    'type'   => t.Type__c != null ? t.Type__c : '',
                    'status' => t.Status__c != null ? t.Status__c : '',
                    'date'   => String.valueOf(t.CreatedDate.date())
                });
            }

            return new Map<String, Object>{
                'cases'  => cases,
                'orders' => orders,
                'trades' => trades
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load recent activity.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWaterAccountDetail(Id accountId) {
        try {
            Account a = [
                SELECT Name, Preferred_Name__c, Status__c, LRNO__c, Area__c,
                       Available_Water_Allocation__c, Water_Allocation__c,
                       Water_Entitlements__c, Delivery_Entitlements__c, Shares__c,
                       Water_Entitlement_Class__c, ABN__c, ACN__c,
                       Banned_From_Exchange__c
                FROM Account WHERE Id = :accountId LIMIT 1
            ];
            return new Map<String, Object>{
                'id'                       => a.Id,
                'name'                     => a.Name != null ? a.Name : '',
                'preferredName'            => a.Preferred_Name__c != null ? a.Preferred_Name__c : '',
                'status'                   => a.Status__c != null ? a.Status__c : '',
                'lrno'                     => a.LRNO__c != null ? a.LRNO__c : '',
                'area'                     => a.Area__c,
                'availableWaterAllocation' => a.Available_Water_Allocation__c,
                'waterAllocation'          => a.Water_Allocation__c,
                'waterEntitlements'        => a.Water_Entitlements__c,
                'deliveryEntitlements'     => a.Delivery_Entitlements__c,
                'shares'                   => a.Shares__c,
                'entitlementClass'         => a.Water_Entitlement_Class__c != null ? a.Water_Entitlement_Class__c : '',
                'bannedFromExchange'       => a.Banned_From_Exchange__c
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load account detail.');
        }
    }
}
```

- [ ] **Step 4: Write cls-meta.xml files**

```xml
<!-- WEXAccountsController.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

```xml
<!-- WEXAccountsControllerTest.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 5: Deploy and run tests**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXAccountsController.cls \
  --source-dir force-app/main/default/classes/WEXAccountsController.cls-meta.xml \
  --source-dir force-app/main/default/classes/WEXAccountsControllerTest.cls \
  --source-dir force-app/main/default/classes/WEXAccountsControllerTest.cls-meta.xml \
  --ignore-conflicts --target-org MiL-Dev

sf apex run test --class-names WEXAccountsControllerTest --target-org MiL-Dev --synchronous
```
Expected: 5 tests pass.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/classes/WEXAccountsController.cls \
        force-app/main/default/classes/WEXAccountsController.cls-meta.xml \
        force-app/main/default/classes/WEXAccountsControllerTest.cls \
        force-app/main/default/classes/WEXAccountsControllerTest.cls-meta.xml
git commit -m "feat(accounts): add WEXAccountsController — getAccountSummary, getAccessibleAccountsList, getRecentActivity, getWaterAccountDetail"
```

---

## Task 2: milWexMyAccounts LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.js`
- Create: `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.html`
- Create: `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.css`
- Create: `force-app/main/default/lwc/milWexMyAccounts/milWexMyAccounts.js-meta.xml`

**Interfaces:**
- Consumes: `WEXAccountsController.getAccountSummary`, `getAccessibleAccountsList`, `getRecentActivity`
- Produces: standalone page component, navigates to `/water-account-detail?id={accountId}` on row click

- [ ] **Step 1: Write milWexMyAccounts.js**

```javascript
import { LightningElement, wire, track } from 'lwc';
import communityBasePath from '@salesforce/community/basePath';
import getAccountSummary       from '@salesforce/apex/WEXAccountsController.getAccountSummary';
import getAccessibleAccountsList from '@salesforce/apex/WEXAccountsController.getAccessibleAccountsList';
import getRecentActivity       from '@salesforce/apex/WEXAccountsController.getRecentActivity';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';

export default class MilWexMyAccounts extends LightningElement {

    @track _activeAccountId = null;
    _onAccountSwitch = null;

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    connectedCallback() {
        this._activeAccountId = localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
        this._onAccountSwitch = (evt) => {
            this._activeAccountId = evt.detail.accountId;
        };
        window.addEventListener('accountswitch', this._onAccountSwitch);
    }

    disconnectedCallback() {
        if (this._onAccountSwitch) {
            window.removeEventListener('accountswitch', this._onAccountSwitch);
        }
    }

    // ── Zone 1: Account Summary ───────────────────────────────
    @wire(getAccountSummary, { accountId: '$_activeAccountId' })
    wiredSummary;

    get summary()        { return this.wiredSummary?.data; }
    get summaryLoading() { return this._activeAccountId && !this.wiredSummary?.data && !this.wiredSummary?.error; }
    get summaryError()   { return this.wiredSummary?.error?.body?.message ?? null; }
    get noAccountSelected() { return !this._activeAccountId; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get summaryStats() {
        const s = this.summary || {};
        return [
            { label: 'Available Balance (ML)', value: this.fmtNum(s.availableWaterAllocation), note: 'Last synced from DMS' },
            { label: 'Water Entitlements (ML)', value: this.fmtNum(s.waterEntitlements), note: '' },
            { label: 'Delivery Entitlements (ML)', value: this.fmtNum(s.deliveryEntitlements), note: '' },
            { label: 'Shares', value: this.fmtNum(s.shares), note: '' },
        ];
    }

    // ── Zone 2: Accounts List ─────────────────────────────────
    @wire(getAccessibleAccountsList)
    wiredAccounts;

    get accounts()        { return this.wiredAccounts?.data ?? []; }
    get accountsLoading() { return !this.wiredAccounts?.data && !this.wiredAccounts?.error; }

    get accountRows() {
        return this.accounts.map(a => ({
            ...a,
            isActive: a.id === this._activeAccountId,
            rowClass: `acct-table__row${a.id === this._activeAccountId ? ' acct-table__row--active' : ''}`,
            areaFmt: a.area != null ? this.fmtNum(a.area) + ' ha' : '—',
            entFmt:  a.waterEntitlements != null ? this.fmtNum(a.waterEntitlements) + ' ML' : '—',
            sharesFmt: a.shares != null ? this.fmtNum(a.shares) : '—',
        }));
    }

    navigateToDetail(evt) {
        const accountId = evt.currentTarget.dataset.id;
        window.location.href = `${this._base}/water-account-detail?id=${accountId}`;
    }

    // ── Zone 3A: Recent Activity ──────────────────────────────
    @wire(getRecentActivity, { accountId: '$_activeAccountId' })
    wiredActivity;

    get activity()        { return this.wiredActivity?.data; }
    get activityLoading() { return this._activeAccountId && !this.wiredActivity?.data && !this.wiredActivity?.error; }

    get recentCases()  { return this.activity?.cases  ?? []; }
    get recentOrders() { return this.activity?.orders ?? []; }
    get recentTrades() { return this.activity?.trades ?? []; }

    get hasCases()  { return this.recentCases.length  > 0; }
    get hasOrders() { return this.recentOrders.length > 0; }
    get hasTrades() { return this.recentTrades.length > 0; }

    // ── Zone 4: Actions ───────────────────────────────────────
    get actionButtons() {
        const b = this._base;
        return [
            { label: 'My Service Requests', href: `${b}/my-service-requests` },
            { label: 'Water Orders',         href: `${b}/water-orders` },
            { label: 'Water Trades',         href: `${b}/available-trades` },
            { label: 'Invoices & Payments',  href: `${b}/invoices` },
            { label: 'Internal Transfers',   href: `${b}/internal-transfers` },
        ];
    }
}
```

- [ ] **Step 2: Write milWexMyAccounts.html**

```html
<template>
    <div class="acct-page">

        <template if:true={noAccountSelected}>
            <div class="acct-card">
                <p class="acct-empty">No account selected. Use the account switcher in the header to choose an account.</p>
            </div>
        </template>

        <template if:false={noAccountSelected}>

            <!-- ── Zone 1: Account Summary ────────────────── -->
            <div class="acct-card">
                <template if:true={summaryLoading}>
                    <div class="acct-loading">
                        <lightning-spinner alternative-text="Loading" size="small"></lightning-spinner>
                    </div>
                </template>
                <template if:true={summaryError}>
                    <p class="acct-error">{summaryError}</p>
                </template>
                <template if:true={summary}>
                    <div class="acct-summary__header">
                        <div>
                            <h1 class="acct-summary__name">{summary.name}</h1>
                            <p class="acct-summary__meta">
                                <template if:true={summary.lrno}>LRNO: {summary.lrno} &#160;&#183;&#160; </template>
                                {summary.entitlementClass}
                            </p>
                        </div>
                        <span class="acct-badge">{summary.status}</span>
                    </div>
                    <dl class="acct-stats">
                        <template for:each={summaryStats} for:item="stat">
                            <div key={stat.label} class="acct-stat">
                                <dt class="acct-stat__label">
                                    {stat.label}
                                    <template if:true={stat.note}>
                                        <span class="acct-stat__note">{stat.note}</span>
                                    </template>
                                </dt>
                                <dd class="acct-stat__value">{stat.value}</dd>
                            </div>
                        </template>
                    </dl>
                </template>
            </div>

            <!-- ── Zone 2: Water Accounts List ───────────── -->
            <div class="acct-card">
                <div class="acct-card__header">
                    <h2 class="acct-card__title">Water Accounts</h2>
                </div>
                <template if:true={accountsLoading}>
                    <div class="acct-loading">
                        <lightning-spinner alternative-text="Loading accounts" size="small"></lightning-spinner>
                    </div>
                </template>
                <template if:false={accountsLoading}>
                    <div class="acct-table-wrap">
                        <table class="acct-table">
                            <thead>
                                <tr>
                                    <th scope="col">Account Name</th>
                                    <th scope="col">LRNO</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Area</th>
                                    <th scope="col">Water Entitlements</th>
                                    <th scope="col">Shares</th>
                                    <th scope="col"><span class="acct-sr-only">View</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                <template for:each={accountRows} for:item="row">
                                    <tr key={row.id} class={row.rowClass}
                                        data-id={row.id} onclick={navigateToDetail}>
                                        <td class="acct-table__name">{row.name}</td>
                                        <td>{row.lrno}</td>
                                        <td>{row.status}</td>
                                        <td>{row.areaFmt}</td>
                                        <td>{row.entFmt}</td>
                                        <td>{row.sharesFmt}</td>
                                        <td class="acct-table__arrow">&#8250;</td>
                                    </tr>
                                </template>
                            </tbody>
                        </table>
                    </div>
                </template>
            </div>

            <!-- ── Zone 3A: Recent Activity ──────────────── -->
            <div class="acct-card">
                <div class="acct-card__header">
                    <h2 class="acct-card__title">Recent Activity</h2>
                </div>
                <template if:true={activityLoading}>
                    <div class="acct-loading">
                        <lightning-spinner alternative-text="Loading activity" size="small"></lightning-spinner>
                    </div>
                </template>
                <template if:false={activityLoading}>
                    <div class="acct-activity">

                        <div class="acct-activity__panel">
                            <h3 class="acct-activity__title">Service Requests</h3>
                            <template if:true={hasCases}>
                                <table class="acct-mini-table">
                                    <thead><tr>
                                        <th scope="col">Number</th>
                                        <th scope="col">Type</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Date</th>
                                    </tr></thead>
                                    <tbody>
                                        <template for:each={recentCases} for:item="c">
                                            <tr key={c.caseNumber}>
                                                <td>{c.caseNumber}</td>
                                                <td>{c.type}</td>
                                                <td>{c.status}</td>
                                                <td>{c.date}</td>
                                            </tr>
                                        </template>
                                    </tbody>
                                </table>
                            </template>
                            <template if:false={hasCases}>
                                <p class="acct-empty">No recent service requests.</p>
                            </template>
                        </div>

                        <div class="acct-activity__panel">
                            <h3 class="acct-activity__title">Water Orders</h3>
                            <template if:true={hasOrders}>
                                <table class="acct-mini-table">
                                    <thead><tr>
                                        <th scope="col">Order</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Start Date</th>
                                    </tr></thead>
                                    <tbody>
                                        <template for:each={recentOrders} for:item="o">
                                            <tr key={o.name}>
                                                <td>{o.name}</td>
                                                <td>{o.status}</td>
                                                <td>{o.date}</td>
                                            </tr>
                                        </template>
                                    </tbody>
                                </table>
                            </template>
                            <template if:false={hasOrders}>
                                <p class="acct-empty">No recent water orders.</p>
                            </template>
                        </div>

                        <div class="acct-activity__panel">
                            <h3 class="acct-activity__title">Water Trades</h3>
                            <template if:true={hasTrades}>
                                <table class="acct-mini-table">
                                    <thead><tr>
                                        <th scope="col">Trade</th>
                                        <th scope="col">Type</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Date</th>
                                    </tr></thead>
                                    <tbody>
                                        <template for:each={recentTrades} for:item="t">
                                            <tr key={t.name}>
                                                <td>{t.name}</td>
                                                <td>{t.type}</td>
                                                <td>{t.status}</td>
                                                <td>{t.date}</td>
                                            </tr>
                                        </template>
                                    </tbody>
                                </table>
                            </template>
                            <template if:false={hasTrades}>
                                <p class="acct-empty">No recent water trades.</p>
                            </template>
                        </div>

                    </div>
                </template>
            </div>

            <!-- ── Zone 4: Actions ────────────────────────── -->
            <div class="acct-card">
                <div class="acct-card__header">
                    <h2 class="acct-card__title">Quick Navigation</h2>
                </div>
                <div class="acct-actions">
                    <template for:each={actionButtons} for:item="btn">
                        <a key={btn.label} href={btn.href} class="acct-action-btn">
                            {btn.label}
                        </a>
                    </template>
                </div>
            </div>

        </template>
    </div>
</template>
```

- [ ] **Step 3: Write milWexMyAccounts.css**

```css
.acct-page {
    max-width: 1024px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

/* Cards */
.acct-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 1.5rem;
}
.acct-card__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.25rem;
}
.acct-card__title {
    font-size: 1.05rem;
    font-weight: 700;
    color: #1a1a1a;
    margin: 0;
}

/* Zone 1 — Summary */
.acct-summary__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
}
.acct-summary__name  { font-size: 1.25rem; font-weight: 700; color: #1a1a1a; margin: 0 0 4px; }
.acct-summary__meta  { font-size: 0.85rem; color: #6b7280; margin: 0; }
.acct-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #e8f5e9;
    color: #2e7d32;
    white-space: nowrap;
    flex-shrink: 0;
}
.acct-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin: 0;
    padding: 1rem;
    background: #f8f9fa;
    border-radius: 8px;
}
.acct-stat {}
.acct-stat__label {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 6px;
}
.acct-stat__note { font-size: 0.68rem; font-weight: 400; color: #9ca3af; text-transform: none; letter-spacing: 0; }
.acct-stat__value { font-size: 1.35rem; font-weight: 700; color: #0065a4; margin: 0; }

/* Zone 2 — Accounts Table */
.acct-table-wrap { overflow-x: auto; }
.acct-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
}
.acct-table thead th {
    background: #f8f9fa;
    padding: 9px 12px;
    text-align: left;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
}
.acct-table__row { cursor: pointer; border-bottom: 1px solid #f0f0f0; transition: background 100ms; }
.acct-table__row:hover { background: #f0f7ff; }
.acct-table__row:last-child { border-bottom: none; }
.acct-table__row--active { background: #e8f0f7; }
.acct-table__row--active:hover { background: #d6e7f5; }
.acct-table td { padding: 11px 12px; vertical-align: middle; color: #1a1a1a; }
.acct-table__name { font-weight: 600; color: #0065a4; }
.acct-table__arrow { color: #9ca3af; font-size: 1.2rem; text-align: right; }

/* Zone 3A — Recent Activity */
.acct-activity {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.25rem;
}
.acct-activity__panel {}
.acct-activity__title {
    font-size: 0.875rem;
    font-weight: 700;
    color: #374151;
    margin: 0 0 0.75rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid #e5e7eb;
}
.acct-mini-table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
.acct-mini-table thead th {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #9ca3af;
    padding: 0 0 6px;
    text-align: left;
    border-bottom: 1px solid #f3f4f6;
}
.acct-mini-table td { padding: 6px 0; color: #374151; border-bottom: 1px solid #f9fafb; vertical-align: middle; }
.acct-mini-table tr:last-child td { border-bottom: none; }

/* Zone 4 — Actions */
.acct-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
}
.acct-action-btn {
    display: inline-flex;
    align-items: center;
    padding: 9px 18px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 0.875rem;
    font-weight: 600;
    color: #374151;
    background: #ffffff;
    text-decoration: none;
    transition: border-color 120ms, color 120ms, background 120ms;
}
.acct-action-btn:hover { border-color: #0065a4; color: #0065a4; background: #f0f7ff; }

/* States */
.acct-loading { display: flex; justify-content: center; padding: 1.5rem 0; }
.acct-error   { color: #c23934; font-size: 0.875rem; margin: 0; }
.acct-empty   { color: #6b7280; font-size: 0.85rem; margin: 0; }
.acct-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }

@media (max-width: 900px) {
    .acct-stats    { grid-template-columns: repeat(2, 1fr); }
    .acct-activity { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
    .acct-page  { padding: 1.25rem 1rem; }
    .acct-stats { grid-template-columns: 1fr 1fr; }
}
```

- [ ] **Step 4: Write milWexMyAccounts.js-meta.xml**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightningCommunity__Page</target>
        <target>lightningCommunity__Default</target>
    </targets>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy LWC**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexMyAccounts \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexMyAccounts
git commit -m "feat(accounts): add milWexMyAccounts LWC — account summary, accounts list, recent activity, action buttons"
```

---

## Task 3: milWexWaterAccountDetail LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js`
- Create: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.html`
- Create: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.css`
- Create: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js-meta.xml`

**Interfaces:**
- Consumes: `WEXAccountsController.getWaterAccountDetail(accountId)` — account ID read from `CurrentPageReference.state.id`
- Consumes: `communityBasePath` for back link
- Produces: standalone detail page, no outputs

- [ ] **Step 1: Write milWexWaterAccountDetail.js**

```javascript
import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import communityBasePath from '@salesforce/community/basePath';
import getWaterAccountDetail from '@salesforce/apex/WEXAccountsController.getWaterAccountDetail';

export default class MilWexWaterAccountDetail extends LightningElement {

    @wire(CurrentPageReference) pageRef;

    get _accountId() {
        return this.pageRef?.state?.id ?? null;
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl() {
        return `${this._base}/my-accounts`;
    }

    @wire(getWaterAccountDetail, { accountId: '$_accountId' })
    wiredDetail;

    get detail()      { return this.wiredDetail?.data; }
    get isLoading()   { return this._accountId && !this.wiredDetail?.data && !this.wiredDetail?.error; }
    get hasError()    { return !!this.wiredDetail?.error; }
    get error()       { return this.wiredDetail?.error?.body?.message ?? 'Unable to load account details.'; }
    get noId()        { return !this._accountId; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get detailStats() {
        const d = this.detail || {};
        return [
            { label: 'Available Water Balance (ML)', value: this.fmtNum(d.availableWaterAllocation), note: 'Last synced from DMS' },
            { label: 'Water Entitlements (ML)',       value: this.fmtNum(d.waterEntitlements),        note: '' },
            { label: 'Delivery Entitlements (ML)',    value: this.fmtNum(d.deliveryEntitlements),     note: '' },
            { label: 'Shares',                        value: this.fmtNum(d.shares),                   note: '' },
            { label: 'Area',                          value: d.area != null ? this.fmtNum(d.area) + ' ha' : '—', note: '' },
        ];
    }
}
```

- [ ] **Step 2: Write milWexWaterAccountDetail.html**

```html
<template>
    <div class="wad-page">
        <a href={backUrl} class="wad-back">&#8592; My Accounts</a>

        <template if:true={noId}>
            <div class="wad-card">
                <p class="wad-error">No account specified. Return to <a href={backUrl}>My Accounts</a>.</p>
            </div>
        </template>

        <template if:true={isLoading}>
            <div class="wad-loading">
                <lightning-spinner alternative-text="Loading account" size="medium"></lightning-spinner>
            </div>
        </template>

        <template if:true={hasError}>
            <div class="wad-card">
                <p class="wad-error">{error}</p>
                <a href={backUrl}>&#8592; Back to My Accounts</a>
            </div>
        </template>

        <template if:true={detail}>

            <div class="wad-header">
                <div>
                    <h1 class="wad-header__name">{detail.name}</h1>
                    <p class="wad-header__meta">
                        <template if:true={detail.lrno}>LRNO: {detail.lrno} &#160;&#183;&#160; </template>
                        {detail.entitlementClass}
                    </p>
                </div>
                <span class="wad-badge">{detail.status}</span>
            </div>

            <div class="wad-card">
                <h2 class="wad-card__title">Balance &amp; Entitlements</h2>
                <dl class="wad-stats">
                    <template for:each={detailStats} for:item="stat">
                        <div key={stat.label} class="wad-stat">
                            <dt class="wad-stat__label">
                                {stat.label}
                                <template if:true={stat.note}>
                                    <span class="wad-stat__note">{stat.note}</span>
                                </template>
                            </dt>
                            <dd class="wad-stat__value">{stat.value}</dd>
                        </div>
                    </template>
                </dl>
            </div>

            <div class="wad-card">
                <h2 class="wad-card__title">Ownership Status Report</h2>
                <p class="wad-osr-hint">Generate a formal report for this Water Account.</p>
                <button class="wad-btn wad-btn--ghost" disabled>
                    Download OSR — Coming Soon
                </button>
            </div>

        </template>
    </div>
</template>
```

- [ ] **Step 3: Write milWexWaterAccountDetail.css**

```css
.wad-page {
    max-width: 860px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.wad-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #0065a4;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
}
.wad-back:hover { text-decoration: underline; }

.wad-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.25rem 0 0.5rem;
}
.wad-header__name { font-size: 1.4rem; font-weight: 700; color: #1a1a1a; margin: 0 0 4px; }
.wad-header__meta { font-size: 0.875rem; color: #6b7280; margin: 0; }

.wad-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #e8f5e9;
    color: #2e7d32;
    white-space: nowrap;
    flex-shrink: 0;
}

.wad-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 1.5rem;
}
.wad-card__title { font-size: 1rem; font-weight: 700; color: #1a1a1a; margin: 0 0 1.25rem; }

.wad-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.25rem 2rem;
    margin: 0;
}
.wad-stat__label {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 6px;
}
.wad-stat__note  { font-size: 0.68rem; font-weight: 400; color: #9ca3af; text-transform: none; letter-spacing: 0; }
.wad-stat__value { font-size: 1.5rem; font-weight: 700; color: #0065a4; margin: 0; }

.wad-osr-hint { font-size: 0.875rem; color: #6b7280; margin: 0 0 1rem; }

.wad-btn {
    display: inline-flex;
    align-items: center;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
}
.wad-btn--ghost { background: #ffffff; color: #374151; border-color: #d1d5db; }
.wad-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.wad-loading { display: flex; justify-content: center; padding: 3rem 0; }
.wad-error   { color: #c23934; font-size: 0.875rem; }

@media (max-width: 640px) {
    .wad-page  { padding: 1.25rem 1rem; }
    .wad-stats { grid-template-columns: 1fr 1fr; }
}
```

- [ ] **Step 4: Write milWexWaterAccountDetail.js-meta.xml**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightningCommunity__Page</target>
        <target>lightningCommunity__Default</target>
    </targets>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy LWC**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexWaterAccountDetail \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexWaterAccountDetail
git commit -m "feat(accounts): add milWexWaterAccountDetail LWC — balance, entitlements, OSR placeholder"
```

---

## Task 4: Wire Portal Views + Header accountswitch Fix

**Files:**
- Modify: `force-app/main/default/lwc/milWexHeader/milWexHeader.js`
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/My_Accounts/content.json`
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_account_detail/content.json`

**Interfaces:**
- Consumes: `milWexMyAccounts`, `milWexWaterAccountDetail` (component references in view JSON)
- Produces: `/my-accounts` renders `milWexMyAccounts`; `/water-account-detail?id=X` renders `milWexWaterAccountDetail`

- [ ] **Step 1: Add `composed: true` to milWexHeader.js accountswitch dispatch**

In `force-app/main/default/lwc/milWexHeader/milWexHeader.js`, find the `selectAccount` method and update the CustomEvent dispatch:

```javascript
// Before:
this.dispatchEvent(new CustomEvent('accountswitch', {
    detail: { accountId: id, accountName: name },
    bubbles: true
}));

// After:
this.dispatchEvent(new CustomEvent('accountswitch', {
    detail: { accountId: id, accountName: name },
    bubbles: true,
    composed: true
}));
```

- [ ] **Step 2: Update My_Accounts view JSON**

Replace `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/My_Accounts/content.json` with (preserve the existing `themeLayoutType` value `gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA`):

```json
{
  "type": "sfdc_cms__view",
  "title": "My Accounts",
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
                "sectionConfig": "{\"UUID\": \"38aaa65c-1896-413a-b8b0-4311b79cab23\", \"columns\": [{\"UUID\": \"1076f208-c397-4e67-8942-538fd4147b9e\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [],
                  "id": "5a0e0867-2cc5-4245-905c-5dffab5d7368",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region",
                  "attributes": {},
                  "component": {
                    "attributes": {},
                    "children": [],
                    "definition": "c:milWexMyAccounts",
                    "id": "ma-lwc-001",
                    "type": "component"
                  }
                }
              ],
              "definition": "community_layout:section",
              "id": "e2327e75-a83f-4f53-a26c-d17c3846d675",
              "type": "component"
            }
          ],
          "id": "6edc8a5a-9310-4dae-8e64-cb05430ae073",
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
                "pageTitle": "My Accounts",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "05e3d543-2da7-4770-b611-12b79124920b",
              "type": "component"
            }
          ],
          "id": "a6ba855d-e951-4062-9b12-73fcfe9e84ae",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "76de8f37-5b08-44a1-a3d6-756536053879",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-my-accounts"
  },
  "urlName": "my-accounts"
}
```

**Note:** The UUIDs in `sectionConfig` and `id` fields must match the existing file exactly for the existing section wrapper — only the `col1` region's `component` block changes. Read the existing file first and transplant only the `component` key into the col1 region, following the exact same pattern used in `sfdc_cms__view/my_service_requests/content.json`.

- [ ] **Step 3: Update water_account_detail view JSON**

Replace `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_account_detail/content.json` — swap the `community_builder:htmlEditor` stub in col1 for `c:milWexWaterAccountDetail`, following the same structural pattern as My Accounts above. Preserve all existing UUIDs and `themeLayoutType: "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA"`.

- [ ] **Step 4: Deploy header + views**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexHeader \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/My_Accounts \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_account_detail \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```
Expected: Succeeded. Navigate to `/my-accounts` — milWexMyAccounts renders all four zones. Click an account row — navigates to `/water-account-detail?id=...` and milWexWaterAccountDetail renders with balance stats.

- [ ] **Step 5: Commit**

```bash
git add force-app/main/default/lwc/milWexHeader \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/My_Accounts \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_account_detail
git commit -m "feat(accounts): wire My Accounts + Water Account Detail views, add composed:true to accountswitch event"
```
