# Water Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Water Orders tab of the MiL WEX portal — the Water Orders list page, Order Detail page, the three Screen Flows that create and cancel orders, and retirement of the legacy `wexWaterOrder` component.

**Architecture:** New `WEXWaterOrdersController` Apex class (`without sharing` + `isAccountAccessible()` guard, same shape as `WEXAccountsController`) serves two new LWCs — `milWexWaterOrders` (list) and `milWexOrderDetail` (detail) — which replace the `water_orders`/`order_detail` DXP view stubs. Order creation and cancellation are handled by three Screen Flows (`FLO_CreateStandardWaterOrder`, `FLO_CreateMultiflowWaterOrder`, `FLO_CancelWaterOrder`) sharing one reusable `SUB_UserAccessCheck` subflow, each hosted on its own new DXP route via Experience Builder's built-in Flow component. **Screen Flow tasks in this plan (6–9) follow a different build method than the Apex/LWC tasks**: Salesforce Screen Flows are built in Flow Builder's visual UI against a real org, not hand-typed as XML — no Screen Flow currently exists anywhere in this portal to pattern-match against (the Form 9/11/etc. routes reference host components that were never built either), so each flow task gives the complete element/screen/formula/decision spec to build against, then retrieves the resulting metadata into source once built.

**Tech Stack:** Salesforce Apex (API 62, `without sharing`), LWC (API 62, `if:true`/`if:false`, `for:each`/`for:item`), Salesforce Screen Flows, Experience Cloud LWR portal, `@salesforce/community/basePath`, `lightning/navigation` `CurrentPageReference`.

## Global Constraints

- LWC API 62: use `if:true`/`if:false`, NOT `lwc:if`
- Use `for:each`/`for:item`, NOT `lwc:for`
- Component naming: `milWex*` (not `wex*`)
- Apex: `without sharing` + explicit `isAccountAccessible(accountId)` check on every method (Water Orders enforces `Account_Access__c.View_Water_Orders__c` specifically — stricter than the `WEXAccountsController` precedent, per the approved design spec), `AuraHandledException` for user-facing errors, `@AuraEnabled(cacheable=true)` on all read methods
- No `lightning-datatable` — hand-rolled HTML tables matching existing `milWex*` card/table CSS patterns
- CSS prefix: `.wo-*` for milWexWaterOrders, `.wod-*` for milWexOrderDetail
- No global SLDS classes in templates
- Navigation: `window.location.href` for page transitions
- Deploy target: `MiL-Dev` (matches every existing plan in this repo and the local `sf` CLI default — despite CLAUDE.md describing `WEX-Build` as the scratch org, all prior work in this repo has deployed directly to `MiL-Dev`; follow established practice)
- Permission sets are actually named `MiL_WEX_Admin` / `MiL_WEX_Portal_User` in this repo (not `WaterExchange_Admin`/`WaterExchange_User` as an older note suggested) — every new Apex class needs a `<classAccesses>` block and every new field needs a `<fieldPermissions>` block added to both, per `crookedEngine/core/skills/wex-permission-sets.md`
- Formula fields (`Duration__c`, `Volume_ML__c` on `Flow_Request__c`) are never set directly by Apex or Flow — only their source fields (`Flow_Rate__c`, `Start_Time__c`, `End_Time__c`)
- `Water_Order__c.Status__c` values: Draft | Submitted to DMS | In Progress | Partially Delivered | Completed | Cancelled | Failed
- `Flow_Request__c.Status__c` values: Draft | Submitted to DMS | DMS Acknowledged | In Progress | Completed | Rejected by DMS | Cancelled | Failed
- The permission field gating all three new Screen Flows is `Account_Access__c.Create_Water_Orders__c` — the source doc's Create Standard Water Order table has a copy-paste error naming `Customer_Account_Owner__c` instead; the Multiflow doc, the Cancel doc, and the general field-mapping table all agree on `Create_Water_Orders__c`, so that error is not followed

---

## Files

**Create:**
- `force-app/main/default/objects/Water_Order__c/fields/Total_Volume_Requested_ML__c.field-meta.xml`
- `force-app/main/default/classes/WEXWaterOrdersController.cls` (+ `.cls-meta.xml`)
- `force-app/main/default/classes/WEXWaterOrdersControllerTest.cls` (+ `.cls-meta.xml`)
- `force-app/main/default/lwc/milWexWaterOrders/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- `force-app/main/default/lwc/milWexOrderDetail/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- `force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml` (built in Flow Builder, retrieved)
- `force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml` (built in Flow Builder, retrieved)
- `force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml` (built in Flow Builder, retrieved)
- `force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml` (built in Flow Builder, retrieved)
- New DXP routes/views under `Portal1`: `create-water-order`, `create-multiflow-water-order`, `cancel-water-order` (built in Experience Builder, retrieved)

**Modify:**
- `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_orders/content.json`
- `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/order_detail/content.json`
- `force-app/main/default/classes/WEXPortalController.cls` — remove `getMyOutlets`, `saveDraftWaterOrder`, `submitWaterOrder`, `getMyWaterOrders`
- `force-app/main/default/classes/WEXPortalControllerTest.cls` — remove `testGetMyOutlets` and the now-unused `Outlet__c` test-setup record
- `force-app/main/default/permissionsets/MiL_WEX_Admin.permissionset-meta.xml`
- `force-app/main/default/permissionsets/MiL_WEX_Portal_User.permissionset-meta.xml`

**Delete:**
- `force-app/main/default/lwc/wexWaterOrder/` (entire directory)

---

## Task 1: Total_Volume_Requested_ML__c Field + WEXWaterOrdersController

**Files:**
- Create: `force-app/main/default/objects/Water_Order__c/fields/Total_Volume_Requested_ML__c.field-meta.xml`
- Create: `force-app/main/default/classes/WEXWaterOrdersController.cls` (+ `.cls-meta.xml`)
- Test: `force-app/main/default/classes/WEXWaterOrdersControllerTest.cls` (+ `.cls-meta.xml`)
- Modify: `force-app/main/default/permissionsets/MiL_WEX_Admin.permissionset-meta.xml`
- Modify: `force-app/main/default/permissionsets/MiL_WEX_Portal_User.permissionset-meta.xml`

**Interfaces:**
- Produces:
  - `WEXWaterOrdersController.getWaterOrdersList(Id accountId, Map<String,Object> filters)` → `List<Map<String, Object>>`, each item: `id`, `name`, `waterAccount`, `waterAccountName`, `volumeRequested`, `status`, `startDate`. `filters` keys: `status` (`List<Object>` of status strings, or null), `dateFrom`/`dateTo` (ISO date strings, or null).
  - `WEXWaterOrdersController.getOrderDetail(Id accountId, Id orderId)` → `Map<String, Object>` with keys: `id`, `name`, `waterAccount`, `season`, `status`, `startDate`, `cropUsage`, `totalVolumeRequested`, `totalVolumeDelivered`, `dmsId`, `cancellationReason`, `flowRequests` (`List<Map>`: `id`, `outlet`, `flowRate`, `startTime`, `endTime`, `duration`, `volume`, `status`)

- [ ] **Step 1: Write the roll-up field metadata**

```xml
<!-- force-app/main/default/objects/Water_Order__c/fields/Total_Volume_Requested_ML__c.field-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>Total_Volume_Requested_ML__c</fullName>
    <label>Total Volume Requested (ML)</label>
    <summarizedField>Flow_Request__c.Volume_ML__c</summarizedField>
    <summaryForeignKey>Flow_Request__c.Water_Order__c</summaryForeignKey>
    <summaryOperation>sum</summaryOperation>
    <type>Summary</type>
</CustomField>
```

- [ ] **Step 2: Deploy the field**

```bash
sf project deploy start \
  --source-dir force-app/main/default/objects/Water_Order__c/fields/Total_Volume_Requested_ML__c.field-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded.

- [ ] **Step 3: Write the failing test**

```apex
// force-app/main/default/classes/WEXWaterOrdersControllerTest.cls
// Test-data pattern mirrors WEXAccountsControllerTest.makeData() exactly — this org
// uses real Person Accounts, and Account_Access__c requires PersonAccount__c, one of
// Land_Account__c/Water_Account__c, AND Account__c (the overarching Company Account).
// There is no distinct "Water Account" record type — Land_Account is reused for both.
@IsTest
private class WEXWaterOrdersControllerTest {

    @TestSetup
    static void makeData() {
        Id personAccRtId = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('PersonAccount').getRecordTypeId();
        Id companyRtId   = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Company_Account').getRecordTypeId();
        Id landRtId      = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Land_Account').getRecordTypeId();
        Id aaRtId        = Schema.SObjectType.Account_Access__c.getRecordTypeInfosByDeveloperName().get('Water_Account_Access').getRecordTypeId();

        Account companyAcc = new Account(Name = 'WO Test Holdings Pty Ltd', RecordTypeId = companyRtId,
                                         ABN__c = '50110219460', ACN__c = '110219460');
        insert companyAcc;

        Account personAcc = new Account(
            RecordTypeId = personAccRtId, FirstName = 'Wendy', LastName = 'Orders',
            PersonEmail  = 'wo.demo@mil-test.invalid'
        );
        insert personAcc;
        personAcc = [SELECT Id, PersonContactId FROM Account WHERE Id = :personAcc.Id];

        Account waterAcc = new Account(
            Name = 'WO Test Water Account', RecordTypeId = landRtId,
            LRNO__c = '00099', Status__c = 'Active'
        );
        insert waterAcc;

        insert new Account_Access__c(
            RecordTypeId           = aaRtId,
            PersonAccount__c       = personAcc.Id,
            Water_Account__c       = waterAcc.Id,
            Account__c             = companyAcc.Id,
            View_Water_Orders__c   = true,
            Create_Water_Orders__c = true
        );

        Water_Order__c wo = new Water_Order__c(Water_Account__c = waterAcc.Id, Start_Date__c = Date.today());
        insert wo;

        DateTime seg1Start = DateTime.now().addDays(1);
        insert new Flow_Request__c(
            Water_Order__c = wo.Id, Flow_Rate__c = 5,
            Start_Time__c = seg1Start, End_Time__c = seg1Start.addHours(4), Status__c = 'Draft'
        );
        DateTime seg2Start = DateTime.now().addDays(2);
        insert new Flow_Request__c(
            Water_Order__c = wo.Id, Flow_Rate__c = 2,
            Start_Time__c = seg2Start, End_Time__c = seg2Start.addHours(5), Status__c = 'Draft'
        );

        UserRole r;
        List<UserRole> roles = [SELECT Id FROM UserRole LIMIT 1];
        if (roles.isEmpty()) {
            r = new UserRole(Name = 'Test Role WO', DeveloperName = 'Test_Role_WO', RollupDescription = 'Test');
            insert r;
        } else {
            r = roles[0];
        }
        System.runAs(new User(Id = UserInfo.getUserId())) {
            update new User(Id = UserInfo.getUserId(), UserRoleId = r.Id);
            Profile portalProfile = [SELECT Id FROM Profile WHERE Name = 'Customer Community Login User' LIMIT 1];
            insert new User(
                Username          = 'wo.testdemo@mil-test.invalid.test',
                Email             = 'wo.demo@mil-test.invalid',
                LastName          = 'Orders', FirstName = 'Wendy',
                Alias             = 'worders',
                TimeZoneSidKey    = 'Australia/Sydney',
                LocaleSidKey      = 'en_AU',
                EmailEncodingKey  = 'UTF-8',
                LanguageLocaleKey = 'en_US',
                ProfileId         = portalProfile.Id,
                ContactId         = personAcc.PersonContactId
            );
        }
    }

    @IsTest
    static void testGetWaterOrdersList_asPortalUser() {
        User portalUser = [SELECT Id FROM User WHERE Username = 'wo.testdemo@mil-test.invalid.test' LIMIT 1];
        Account waterAcc = [SELECT Id FROM Account WHERE LRNO__c = '00099' LIMIT 1];

        Test.startTest();
        List<Map<String, Object>> result;
        System.runAs(portalUser) {
            result = WEXWaterOrdersController.getWaterOrdersList(waterAcc.Id, null);
        }
        Test.stopTest();

        System.assertEquals(1, result.size(), 'Expected 1 water order');
        System.assertEquals(30.0, result[0].get('volumeRequested'), 'Expected roll-up sum of both segments (20 + 10)');
        System.assertEquals('WO Test Water Account', result[0].get('waterAccountName'), 'Expected water account name');
    }

    @IsTest
    static void testGetWaterOrdersList_accessDenied() {
        Id landRtId = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Land_Account').getRecordTypeId();
        Account otherAcc = new Account(Name = 'WO Other Account', RecordTypeId = landRtId, Status__c = 'Active', LRNO__c = '00100');
        insert otherAcc;
        User portalUser = [SELECT Id FROM User WHERE Username = 'wo.testdemo@mil-test.invalid.test' LIMIT 1];

        Test.startTest();
        Boolean threw = false;
        System.runAs(portalUser) {
            try {
                WEXWaterOrdersController.getWaterOrdersList(otherAcc.Id, null);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();

        System.assert(threw, 'Expected access denied for an account with no Account_Access__c record');
    }

    @IsTest
    static void testGetWaterOrdersList_statusFilter() {
        // Runs as the internal test-context user: isAccountAccessible short-circuits
        // true when User.AccountId is null, same shortcut WEXAccountsControllerTest uses.
        Account waterAcc = [SELECT Id FROM Account WHERE LRNO__c = '00099' LIMIT 1];

        Test.startTest();
        List<Map<String, Object>> result = WEXWaterOrdersController.getWaterOrdersList(
            waterAcc.Id, new Map<String, Object>{ 'status' => new List<Object>{ 'Completed' } }
        );
        Test.stopTest();

        System.assertEquals(0, result.size(), 'Expected no results when filtering to Completed (order is Draft)');
    }

    @IsTest
    static void testGetOrderDetail_returnsFlowRequestsAndTotals() {
        Account waterAcc = [SELECT Id FROM Account WHERE LRNO__c = '00099' LIMIT 1];
        Water_Order__c wo = [SELECT Id FROM Water_Order__c LIMIT 1];

        Test.startTest();
        Map<String, Object> result = WEXWaterOrdersController.getOrderDetail(waterAcc.Id, wo.Id);
        Test.stopTest();

        System.assertEquals('Draft', result.get('status'), 'Expected Draft status');
        System.assertEquals(30.0, result.get('totalVolumeRequested'), 'Expected roll-up sum');
        List<Object> frs = (List<Object>) result.get('flowRequests');
        System.assertEquals(2, frs.size(), 'Expected 2 flow requests');
    }
}
```

- [ ] **Step 4: Write cls-meta.xml for the test class**

```xml
<!-- force-app/main/default/classes/WEXWaterOrdersControllerTest.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 5: Run tests to confirm they fail**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXWaterOrdersControllerTest.cls \
  --source-dir force-app/main/default/classes/WEXWaterOrdersControllerTest.cls-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: deploy fails — `WEXWaterOrdersController` doesn't exist yet.

- [ ] **Step 6: Write WEXWaterOrdersController.cls**

```apex
// force-app/main/default/classes/WEXWaterOrdersController.cls
// without sharing: portal users access water orders via Account_Access__c, not sharing rules.
// Access control is enforced programmatically via isAccountAccessible().
public without sharing class WEXWaterOrdersController {

    private static Boolean isAccountAccessible(Id accountId) {
        List<User> users = [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (users.isEmpty()) return false;
        User u = users[0];
        // Internal users have no AccountId — allow unrestricted access
        if (u.AccountId == null) return true;
        return ![SELECT Id FROM Account_Access__c
                 WHERE PersonAccount__c = :u.AccountId
                 AND (Land_Account__c = :accountId OR Water_Account__c = :accountId)
                 AND View_Water_Orders__c = true
                 LIMIT 1].isEmpty();
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, Object>> getWaterOrdersList(Id accountId, Map<String, Object> filters) {
        try {
            if (!isAccountAccessible(accountId)) {
                throw new AuraHandledException('Account not accessible.');
            }

            List<String> statusFilter = new List<String>();
            if (filters != null && filters.get('status') != null) {
                for (Object s : (List<Object>) filters.get('status')) {
                    statusFilter.add((String) s);
                }
            }
            Date dateFrom = (filters != null && filters.get('dateFrom') != null)
                ? Date.valueOf((String) filters.get('dateFrom')) : null;
            Date dateTo = (filters != null && filters.get('dateTo') != null)
                ? Date.valueOf((String) filters.get('dateTo')) : null;

            String q = 'SELECT Id, Name, Water_Account__c, Water_Account__r.Name, ' +
                       'Total_Volume_Requested_ML__c, Status__c, Start_Date__c ' +
                       'FROM Water_Order__c WHERE Water_Account__c = :accountId ';
            if (!statusFilter.isEmpty()) q += 'AND Status__c IN :statusFilter ';
            if (dateFrom != null)        q += 'AND Start_Date__c >= :dateFrom ';
            if (dateTo != null)          q += 'AND Start_Date__c <= :dateTo ';
            q += 'ORDER BY Start_Date__c DESC LIMIT 200';

            List<Map<String, Object>> result = new List<Map<String, Object>>();
            for (Water_Order__c wo : Database.query(q)) {
                result.add(new Map<String, Object>{
                    'id'               => wo.Id,
                    'name'             => wo.Name,
                    'waterAccount'     => wo.Water_Account__c,
                    'waterAccountName' => wo.Water_Account__r != null ? wo.Water_Account__r.Name : '',
                    'volumeRequested'  => wo.Total_Volume_Requested_ML__c,
                    'status'           => wo.Status__c,
                    'startDate'        => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : null
                });
            }
            return result;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load water orders.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getOrderDetail(Id accountId, Id orderId) {
        try {
            if (!isAccountAccessible(accountId)) {
                throw new AuraHandledException('Account not accessible.');
            }

            List<Water_Order__c> orders = [
                SELECT Id, Name, Water_Account__c, Season__r.Name, Status__c, Start_Date__c,
                       Crop_Usage__c, Total_Volume_Requested_ML__c, Total_Volume_Delivered_ML__c,
                       DMS_Id__c, Cancellation_Reason__c
                FROM Water_Order__c
                WHERE Id = :orderId AND Water_Account__c = :accountId
                LIMIT 1
            ];
            if (orders.isEmpty()) {
                throw new AuraHandledException('Water Order not found or not accessible.');
            }
            Water_Order__c wo = orders[0];

            List<Map<String, Object>> flowRequests = new List<Map<String, Object>>();
            for (Flow_Request__c fr : [
                SELECT Id, Outlet__r.Name, Flow_Rate__c, Start_Time__c, End_Time__c,
                       Duration__c, Volume_ML__c, Status__c
                FROM Flow_Request__c
                WHERE Water_Order__c = :orderId
                ORDER BY Start_Time__c ASC
            ]) {
                flowRequests.add(new Map<String, Object>{
                    'id'        => fr.Id,
                    'outlet'    => fr.Outlet__r != null ? fr.Outlet__r.Name : '',
                    'flowRate'  => fr.Flow_Rate__c,
                    'startTime' => fr.Start_Time__c,
                    'endTime'   => fr.End_Time__c,
                    'duration'  => fr.Duration__c,
                    'volume'    => fr.Volume_ML__c,
                    'status'    => fr.Status__c
                });
            }

            return new Map<String, Object>{
                'id'                   => wo.Id,
                'name'                 => wo.Name,
                'waterAccount'         => wo.Water_Account__c,
                'season'               => wo.Season__r != null ? wo.Season__r.Name : '',
                'status'               => wo.Status__c,
                'startDate'            => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : null,
                'cropUsage'            => wo.Crop_Usage__c,
                'totalVolumeRequested' => wo.Total_Volume_Requested_ML__c,
                'totalVolumeDelivered' => wo.Total_Volume_Delivered_ML__c,
                'dmsId'                => wo.DMS_Id__c,
                'cancellationReason'   => wo.Cancellation_Reason__c,
                'flowRequests'         => flowRequests
            };
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load order detail.');
        }
    }
}
```

- [ ] **Step 7: Write cls-meta.xml for the controller**

```xml
<!-- force-app/main/default/classes/WEXWaterOrdersController.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 8: Add permission set grants**

In `force-app/main/default/permissionsets/MiL_WEX_Admin.permissionset-meta.xml`, add before the closing `</PermissionSet>`:

```xml
    <classAccesses>
        <apexClass>WEXWaterOrdersController</apexClass>
        <enabled>true</enabled>
    </classAccesses>
    <fieldPermissions>
        <editable>false</editable>
        <field>Water_Order__c.Total_Volume_Requested_ML__c</field>
        <readable>true</readable>
    </fieldPermissions>
```

In `force-app/main/default/permissionsets/MiL_WEX_Portal_User.permissionset-meta.xml`, add the same two blocks before the closing `</PermissionSet>`.

- [ ] **Step 9: Deploy and run tests**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXWaterOrdersController.cls \
  --source-dir force-app/main/default/classes/WEXWaterOrdersController.cls-meta.xml \
  --source-dir force-app/main/default/classes/WEXWaterOrdersControllerTest.cls \
  --source-dir force-app/main/default/classes/WEXWaterOrdersControllerTest.cls-meta.xml \
  --source-dir force-app/main/default/permissionsets/MiL_WEX_Admin.permissionset-meta.xml \
  --source-dir force-app/main/default/permissionsets/MiL_WEX_Portal_User.permissionset-meta.xml \
  --ignore-conflicts --target-org MiL-Dev

sf apex run test --class-names WEXWaterOrdersControllerTest --target-org MiL-Dev --synchronous
```
Expected: 4 tests pass.

- [ ] **Step 10: Commit**

```bash
git add force-app/main/default/objects/Water_Order__c/fields/Total_Volume_Requested_ML__c.field-meta.xml \
        force-app/main/default/classes/WEXWaterOrdersController.cls \
        force-app/main/default/classes/WEXWaterOrdersController.cls-meta.xml \
        force-app/main/default/classes/WEXWaterOrdersControllerTest.cls \
        force-app/main/default/classes/WEXWaterOrdersControllerTest.cls-meta.xml \
        force-app/main/default/permissionsets/MiL_WEX_Admin.permissionset-meta.xml \
        force-app/main/default/permissionsets/MiL_WEX_Portal_User.permissionset-meta.xml
git commit -m "feat(water-orders): add Total_Volume_Requested_ML__c rollup + WEXWaterOrdersController"
```

---

## Task 2: milWexWaterOrders LWC (List Page)

**Files:**
- Create: `force-app/main/default/lwc/milWexWaterOrders/milWexWaterOrders.js`
- Create: `force-app/main/default/lwc/milWexWaterOrders/milWexWaterOrders.html`
- Create: `force-app/main/default/lwc/milWexWaterOrders/milWexWaterOrders.css`
- Create: `force-app/main/default/lwc/milWexWaterOrders/milWexWaterOrders.js-meta.xml`

**Interfaces:**
- Consumes: `WEXWaterOrdersController.getWaterOrdersList(accountId, filters)`
- Produces: standalone page component; navigates to `/order-detail?id={orderId}`, `/create-water-order`, `/create-multiflow-water-order`

- [ ] **Step 1: Write milWexWaterOrders.js**

```javascript
import { LightningElement, wire, track } from 'lwc';
import communityBasePath from '@salesforce/community/basePath';
import getWaterOrdersList from '@salesforce/apex/WEXWaterOrdersController.getWaterOrdersList';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';
const STATUS_VALUES = [
    'Draft', 'Submitted to DMS', 'In Progress', 'Partially Delivered',
    'Completed', 'Cancelled', 'Failed'
];

export default class MilWexWaterOrders extends LightningElement {

    @track _activeAccountId = null;
    @track _statusFilter = [];
    @track _dateFrom = null;
    @track _dateTo = null;
    _onAccountSwitch = null;

    statusOptions = STATUS_VALUES.map(s => ({ label: s, value: s }));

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

    get _filters() {
        return {
            status: this._statusFilter.length ? this._statusFilter : null,
            dateFrom: this._dateFrom,
            dateTo: this._dateTo
        };
    }

    @wire(getWaterOrdersList, { accountId: '$_activeAccountId', filters: '$_filters' })
    wiredOrders;

    get orders()            { return this.wiredOrders?.data ?? []; }
    get isLoading()         { return this._activeAccountId && !this.wiredOrders?.data && !this.wiredOrders?.error; }
    get hasError()          { return !!this.wiredOrders?.error; }
    get error()             { return this.wiredOrders?.error?.body?.message ?? 'Unable to load water orders.'; }
    get noAccountSelected() { return !this._activeAccountId; }
    get hasOrders()         { return this.orders.length > 0; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get orderRows() {
        return this.orders.map(o => ({
            ...o,
            volumeFmt: this.fmtNum(o.volumeRequested),
            statusClass: `wo-badge wo-badge--${(o.status || '').toLowerCase().replace(/\s+/g, '-')}`
        }));
    }

    onStatusChange(evt) {
        this._statusFilter = evt.detail.value;
    }

    onDateFromChange(evt) {
        this._dateFrom = evt.detail.value || null;
    }

    onDateToChange(evt) {
        this._dateTo = evt.detail.value || null;
    }

    navigateToDetail(evt) {
        const orderId = evt.currentTarget.dataset.id;
        window.location.href = `${this._base}/order-detail?id=${orderId}`;
    }

    navigateToCreateStandard() {
        window.location.href = `${this._base}/create-water-order`;
    }

    navigateToCreateMultiflow() {
        window.location.href = `${this._base}/create-multiflow-water-order`;
    }
}
```

- [ ] **Step 2: Write milWexWaterOrders.html**

```html
<template>
    <div class="wo-page">

        <template if:true={noAccountSelected}>
            <div class="wo-card">
                <p class="wo-empty">No account selected. Use the account switcher in the header to choose an account.</p>
            </div>
        </template>

        <template if:false={noAccountSelected}>

            <div class="wo-header">
                <h1 class="wo-header__title">Water Orders</h1>
                <div class="wo-header__actions">
                    <button class="wo-btn wo-btn--primary" onclick={navigateToCreateStandard}>
                        Create Standard Water Order
                    </button>
                    <button class="wo-btn wo-btn--secondary" onclick={navigateToCreateMultiflow}>
                        Create Multiflow Water Order
                    </button>
                </div>
            </div>

            <div class="wo-card">
                <div class="wo-filters">
                    <lightning-dual-listbox
                        name="status"
                        label="Status"
                        source-label="Available"
                        selected-label="Selected"
                        options={statusOptions}
                        value={_statusFilter}
                        onchange={onStatusChange}
                        class="wo-filter__status">
                    </lightning-dual-listbox>
                    <lightning-input type="date" label="Start Date From"
                        onchange={onDateFromChange} class="wo-filter__date"></lightning-input>
                    <lightning-input type="date" label="Start Date To"
                        onchange={onDateToChange} class="wo-filter__date"></lightning-input>
                </div>

                <template if:true={isLoading}>
                    <div class="wo-loading">
                        <lightning-spinner alternative-text="Loading water orders" size="small"></lightning-spinner>
                    </div>
                </template>

                <template if:true={hasError}>
                    <p class="wo-error">{error}</p>
                </template>

                <template if:false={isLoading}>
                    <template if:true={hasOrders}>
                        <div class="wo-table-wrap">
                            <table class="wo-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Water Order Number</th>
                                        <th scope="col">Water Account</th>
                                        <th scope="col">Volume (ML)</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">Start Date</th>
                                        <th scope="col"><span class="wo-sr-only">View</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <template for:each={orderRows} for:item="row">
                                        <tr key={row.id} class="wo-table__row"
                                            data-id={row.id} onclick={navigateToDetail}>
                                            <td class="wo-table__name">{row.name}</td>
                                            <td>{row.waterAccountName}</td>
                                            <td>{row.volumeFmt}</td>
                                            <td><span class={row.statusClass}>{row.status}</span></td>
                                            <td>{row.startDate}</td>
                                            <td class="wo-table__arrow">&#8250;</td>
                                        </tr>
                                    </template>
                                </tbody>
                            </table>
                        </div>
                    </template>
                    <template if:false={hasOrders}>
                        <p class="wo-empty">No water orders found.</p>
                    </template>
                </template>
            </div>

        </template>
    </div>
</template>
```

- [ ] **Step 3: Write milWexWaterOrders.css**

```css
.wo-page {
    max-width: 1024px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.wo-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
}
.wo-header__title { font-size: 1.4rem; font-weight: 700; color: #1a1a1a; margin: 0; }
.wo-header__actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }

.wo-btn {
    display: inline-flex;
    align-items: center;
    padding: 9px 18px;
    border-radius: 8px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
}
.wo-btn--primary { background: #0065a4; color: #ffffff; }
.wo-btn--primary:hover { background: #00517f; }
.wo-btn--secondary { background: #ffffff; color: #0065a4; border-color: #0065a4; }
.wo-btn--secondary:hover { background: #f0f7ff; }

.wo-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 1.5rem;
}

.wo-filters {
    display: flex;
    gap: 1.25rem;
    flex-wrap: wrap;
    margin-bottom: 1.25rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid #e5e7eb;
}
.wo-filter__status { min-width: 280px; flex: 1 1 280px; }
.wo-filter__date { flex: 0 0 180px; }

.wo-table-wrap { overflow-x: auto; }
.wo-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
}
.wo-table thead th {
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
.wo-table__row { cursor: pointer; border-bottom: 1px solid #f0f0f0; transition: background 100ms; }
.wo-table__row:hover { background: #f0f7ff; }
.wo-table__row:last-child { border-bottom: none; }
.wo-table td { padding: 11px 12px; vertical-align: middle; color: #1a1a1a; }
.wo-table__name { font-weight: 600; color: #0065a4; }
.wo-table__arrow { color: #9ca3af; font-size: 1.2rem; text-align: right; }

.wo-badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 0.72rem;
    font-weight: 700;
    background: #f3f4f6;
    color: #374151;
    white-space: nowrap;
}
.wo-badge--draft { background: #fef3c7; color: #92400e; }
.wo-badge--in-progress { background: #dbeafe; color: #1e40af; }
.wo-badge--partially-delivered { background: #dbeafe; color: #1e40af; }
.wo-badge--completed { background: #e8f5e9; color: #2e7d32; }
.wo-badge--cancelled { background: #f3f4f6; color: #6b7280; }
.wo-badge--failed { background: #fee2e2; color: #b91c1c; }

.wo-loading { display: flex; justify-content: center; padding: 1.5rem 0; }
.wo-error   { color: #c23934; font-size: 0.875rem; margin: 0; }
.wo-empty   { color: #6b7280; font-size: 0.85rem; margin: 0; }
.wo-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }

@media (max-width: 640px) {
    .wo-page   { padding: 1.25rem 1rem; }
    .wo-header { flex-direction: column; align-items: flex-start; }
}
```

- [ ] **Step 4: Write milWexWaterOrders.js-meta.xml**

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
  --source-dir force-app/main/default/lwc/milWexWaterOrders \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexWaterOrders
git commit -m "feat(water-orders): add milWexWaterOrders LWC — list, filters, create actions"
```

---

## Task 3: milWexOrderDetail LWC (Detail Page)

**Files:**
- Create: `force-app/main/default/lwc/milWexOrderDetail/milWexOrderDetail.js`
- Create: `force-app/main/default/lwc/milWexOrderDetail/milWexOrderDetail.html`
- Create: `force-app/main/default/lwc/milWexOrderDetail/milWexOrderDetail.css`
- Create: `force-app/main/default/lwc/milWexOrderDetail/milWexOrderDetail.js-meta.xml`

**Interfaces:**
- Consumes: `WEXWaterOrdersController.getOrderDetail(accountId, orderId)` — order ID read from `CurrentPageReference.state.id`
- Produces: standalone detail page; navigates to `/water-orders` (back), `/cancel-water-order?id={orderId}` (Cancel button, Draft only)

- [ ] **Step 1: Write milWexOrderDetail.js**

```javascript
import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import communityBasePath from '@salesforce/community/basePath';
import getOrderDetail from '@salesforce/apex/WEXWaterOrdersController.getOrderDetail';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';

export default class MilWexOrderDetail extends LightningElement {

    @track _activeAccountId = null;

    @wire(CurrentPageReference) pageRef;

    get _orderId() {
        return this.pageRef?.state?.id ?? null;
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl() {
        return `${this._base}/water-orders`;
    }

    connectedCallback() {
        this._activeAccountId = localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
    }

    @wire(getOrderDetail, { accountId: '$_activeAccountId', orderId: '$_orderId' })
    wiredDetail;

    get detail()    { return this.wiredDetail?.data; }
    get isLoading() { return this._orderId && this._activeAccountId && !this.wiredDetail?.data && !this.wiredDetail?.error; }
    get hasError()  { return !!this.wiredDetail?.error; }
    get error()     { return this.wiredDetail?.error?.body?.message ?? 'Unable to load order detail.'; }
    get noId()      { return !this._orderId; }

    get isDraft()          { return this.detail?.status === 'Draft'; }
    get isCancelled()      { return this.detail?.status === 'Cancelled'; }
    get hasCancelReason()  { return this.isCancelled && !!this.detail?.cancellationReason; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get detailStats() {
        const d = this.detail || {};
        return [
            { label: 'Total Volume Requested (ML)', value: this.fmtNum(d.totalVolumeRequested) },
            { label: 'Total Volume Delivered (ML)', value: this.fmtNum(d.totalVolumeDelivered) },
            { label: 'DMS Order ID', value: d.dmsId || '—' }
        ];
    }

    get flowRequestRows() {
        const frs = this.detail?.flowRequests ?? [];
        return frs.map(fr => ({
            ...fr,
            flowRateFmt: this.fmtNum(fr.flowRate),
            durationFmt: this.fmtNum(fr.duration),
            volumeFmt: this.fmtNum(fr.volume)
        }));
    }

    get hasFlowRequests() { return this.flowRequestRows.length > 0; }

    navigateToCancel() {
        window.location.href = `${this._base}/cancel-water-order?id=${this._orderId}`;
    }
}
```

- [ ] **Step 2: Write milWexOrderDetail.html**

```html
<template>
    <div class="wod-page">
        <a href={backUrl} class="wod-back">&#8592; Water Orders</a>

        <template if:true={noId}>
            <div class="wod-card">
                <p class="wod-error">No order specified. Return to <a href={backUrl}>Water Orders</a>.</p>
            </div>
        </template>

        <template if:true={isLoading}>
            <div class="wod-loading">
                <lightning-spinner alternative-text="Loading order" size="medium"></lightning-spinner>
            </div>
        </template>

        <template if:true={hasError}>
            <div class="wod-card">
                <p class="wod-error">{error}</p>
                <a href={backUrl}>&#8592; Back to Water Orders</a>
            </div>
        </template>

        <template if:true={detail}>

            <div class="wod-header">
                <div>
                    <h1 class="wod-header__name">{detail.name}</h1>
                    <p class="wod-header__meta">
                        Water Account: {detail.waterAccount} &#160;&#183;&#160; Season: {detail.season}
                    </p>
                </div>
                <div class="wod-header__right">
                    <span class="wod-badge">{detail.status}</span>
                    <template if:true={isDraft}>
                        <button class="wod-btn wod-btn--danger" onclick={navigateToCancel}>
                            Cancel Water Order
                        </button>
                    </template>
                </div>
            </div>

            <template if:true={hasCancelReason}>
                <div class="wod-card wod-card--warning">
                    <h2 class="wod-card__title">Cancellation Reason</h2>
                    <p class="wod-cancel-reason">{detail.cancellationReason}</p>
                </div>
            </template>

            <div class="wod-card">
                <h2 class="wod-card__title">Order Summary</h2>
                <dl class="wod-stats">
                    <template for:each={detailStats} for:item="stat">
                        <div key={stat.label} class="wod-stat">
                            <dt class="wod-stat__label">{stat.label}</dt>
                            <dd class="wod-stat__value">{stat.value}</dd>
                        </div>
                    </template>
                </dl>
            </div>

            <div class="wod-card">
                <h2 class="wod-card__title">Flow Requests</h2>
                <template if:true={hasFlowRequests}>
                    <div class="wod-table-wrap">
                        <table class="wod-table">
                            <thead>
                                <tr>
                                    <th scope="col">Outlet</th>
                                    <th scope="col">Flow Rate (ML/hr)</th>
                                    <th scope="col">Start Time</th>
                                    <th scope="col">End Time</th>
                                    <th scope="col">Duration (hrs)</th>
                                    <th scope="col">Volume (ML)</th>
                                    <th scope="col">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                <template for:each={flowRequestRows} for:item="fr">
                                    <tr key={fr.id}>
                                        <td>{fr.outlet}</td>
                                        <td>{fr.flowRateFmt}</td>
                                        <td>{fr.startTime}</td>
                                        <td>{fr.endTime}</td>
                                        <td>{fr.durationFmt}</td>
                                        <td>{fr.volumeFmt}</td>
                                        <td>{fr.status}</td>
                                    </tr>
                                </template>
                            </tbody>
                        </table>
                    </div>
                </template>
                <template if:false={hasFlowRequests}>
                    <p class="wod-empty">No flow requests on this order.</p>
                </template>
            </div>

        </template>
    </div>
</template>
```

- [ ] **Step 3: Write milWexOrderDetail.css**

```css
.wod-page {
    max-width: 960px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.wod-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #0065a4;
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
}
.wod-back:hover { text-decoration: underline; }

.wod-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
    padding: 1.25rem 0 0.5rem;
}
.wod-header__name { font-size: 1.4rem; font-weight: 700; color: #1a1a1a; margin: 0 0 4px; }
.wod-header__meta { font-size: 0.875rem; color: #6b7280; margin: 0; }
.wod-header__right { display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0; }

.wod-badge {
    display: inline-flex;
    align-items: center;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #fef3c7;
    color: #92400e;
    white-space: nowrap;
}

.wod-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 1.5rem;
}
.wod-card--warning { background: #fffbeb; border-color: #fde68a; }
.wod-card__title { font-size: 1rem; font-weight: 700; color: #1a1a1a; margin: 0 0 1.25rem; }
.wod-cancel-reason { font-size: 0.875rem; color: #92400e; margin: 0; white-space: pre-wrap; }

.wod-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.25rem 2rem;
    margin: 0;
}
.wod-stat__label {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    margin-bottom: 6px;
}
.wod-stat__value { font-size: 1.35rem; font-weight: 700; color: #0065a4; margin: 0; }

.wod-table-wrap { overflow-x: auto; }
.wod-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.wod-table thead th {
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
.wod-table td { padding: 11px 12px; vertical-align: middle; color: #1a1a1a; border-bottom: 1px solid #f0f0f0; }

.wod-btn {
    display: inline-flex;
    align-items: center;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
}
.wod-btn--danger { background: #ffffff; color: #c23934; border-color: #c23934; }
.wod-btn--danger:hover { background: #fef2f2; }

.wod-loading { display: flex; justify-content: center; padding: 3rem 0; }
.wod-error   { color: #c23934; font-size: 0.875rem; }
.wod-empty   { color: #6b7280; font-size: 0.85rem; margin: 0; }

@media (max-width: 640px) {
    .wod-page   { padding: 1.25rem 1rem; }
    .wod-stats  { grid-template-columns: 1fr 1fr; }
    .wod-header { flex-direction: column; }
}
```

- [ ] **Step 4: Write milWexOrderDetail.js-meta.xml**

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
  --source-dir force-app/main/default/lwc/milWexOrderDetail \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexOrderDetail
git commit -m "feat(water-orders): add milWexOrderDetail LWC — summary, flow requests, cancel action"
```

---

## Task 4: Wire water_orders + order_detail DXP Views

**Files:**
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_orders/content.json`
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/order_detail/content.json`

**Interfaces:**
- Consumes: `milWexWaterOrders`, `milWexOrderDetail` (component references in view JSON)
- Produces: `/water-orders` renders `milWexWaterOrders`; `/order-detail?id=X` renders `milWexOrderDetail`

- [ ] **Step 1: Update water_orders content.json**

The verified working pattern (confirmed against the already-deployed `water_account_detail/content.json`) is to swap the single child component inside the `col1` region's `children` array — same region wrapper, same UUIDs, just the leaf component changes. Replace the file with:

```json
{
  "type": "sfdc_cms__view",
  "title": "Water Orders",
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
                "sectionConfig": "{\"UUID\": \"689cecc8-8dfe-4218-b4ec-5b92a543950d\", \"columns\": [{\"UUID\": \"87afae0a-4477-4318-bea7-c1f8d004ef9b\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milWexWaterOrders",
                      "id": "4aa30a69-a87d-44d6-b823-cc6ad5fb772e",
                      "type": "component"
                    }
                  ],
                  "id": "aa2c0eec-1418-4059-b836-f33c7b4f15df",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "6f283a6d-67c9-459c-88da-eaf321fc36ac",
              "type": "component"
            }
          ],
          "id": "aa4f6e10-4980-400b-a99c-28edd1413c11",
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
                "pageTitle": "Water Orders",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "2474495a-c5cb-4655-a0e5-03c00631e320",
              "type": "component"
            }
          ],
          "id": "496f876c-d05c-4759-9801-0d27f753aac4",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "dead9671-e3e8-4e55-99c0-9aef1f2dbf70",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-water-orders"
  },
  "urlName": "water-orders"
}
```

- [ ] **Step 2: Update order_detail content.json**

Same pattern — replace the file with:

```json
{
  "type": "sfdc_cms__view",
  "title": "Order Detail",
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
                "sectionConfig": "{\"UUID\": \"685c36ee-3522-4160-bf56-871cd0ddef9b\", \"columns\": [{\"UUID\": \"8dc5aa36-65b4-4079-a5a9-a918d232d631\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milWexOrderDetail",
                      "id": "b9670090-f572-484d-95df-a0900b67df45",
                      "type": "component"
                    }
                  ],
                  "id": "8a3e37ee-b66e-4409-9882-36062ae740cb",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "e7acea92-8ca1-4aad-be3e-ba36285f467c",
              "type": "component"
            }
          ],
          "id": "81f42fad-2999-4f25-b064-f8e73785d533",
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
                "pageTitle": "Order Detail",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "9716d878-804f-4d82-ae72-d5316991108e",
              "type": "component"
            }
          ],
          "id": "b00d776c-10c6-4d14-a9e0-fa353e7e9ff8",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "f5ac6956-7a65-4d48-8aac-1b9622999305",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-order-detail"
  },
  "urlName": "order-detail"
}
```

- [ ] **Step 3: Deploy and publish**

```bash
sf project deploy start \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_orders \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/order_detail \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```
Expected: Succeeded. Navigate to `/water-orders` — `milWexWaterOrders` renders with filters and the order created in Task 1's test data (if left in the org) or an empty state. Click a row (once data exists) — navigates to `/order-detail?id=...` and `milWexOrderDetail` renders.

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/water_orders \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/order_detail
git commit -m "feat(water-orders): wire Water Orders + Order Detail views"
```

---

## Task 5: Retire Legacy wexWaterOrder Component

**Files:**
- Delete: `force-app/main/default/lwc/wexWaterOrder/` (entire directory)
- Modify: `force-app/main/default/classes/WEXPortalController.cls`
- Modify: `force-app/main/default/classes/WEXPortalControllerTest.cls`

**Interfaces:**
- Removes: `WEXPortalController.getMyOutlets()`, `saveDraftWaterOrder(WaterOrderInput)`, `submitWaterOrder(Id)`, `getMyWaterOrders()`, the `WaterOrderInput` inner class
- No other `WEXPortalController` methods are touched (Trade/Invoice methods are out of scope for this plan)

- [ ] **Step 1: Remove the legacy LWC**

```bash
git rm -r force-app/main/default/lwc/wexWaterOrder
```

- [ ] **Step 2: Remove testGetMyOutlets and its now-unused setup data**

In `force-app/main/default/classes/WEXPortalControllerTest.cls`:
- Delete the `testGetMyOutlets` test method (the `@IsTest static void testGetMyOutlets() { ... }` block).
- Delete the `Outlet__c outlet = new Outlet__c(...); insert outlet;` block from `@TestSetup` — no other test in this class references an outlet.

- [ ] **Step 3: Remove the water-order methods from WEXPortalController**

In `force-app/main/default/classes/WEXPortalController.cls`, delete:
- The `getMyOutlets()` method (lines under the `// ── Water Orders` header, `@AuraEnabled(cacheable=true) public static List<Outlet__c> getMyOutlets()`)
- The `WaterOrderInput` inner class
- `saveDraftWaterOrder(WaterOrderInput input)`
- `submitWaterOrder(Id orderId)`
- `getMyWaterOrders()`

Leave `getActiveSeason()` in place — it's still used by the Trade marketplace methods (`placeTrade`). Leave the `// ── Water Orders` section header comment removed along with its now-empty section, or delete the header line too if nothing remains under it.

- [ ] **Step 4: Deploy and run tests**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXPortalController.cls \
  --source-dir force-app/main/default/classes/WEXPortalControllerTest.cls \
  --ignore-conflicts --target-org MiL-Dev

sf apex run test --class-names WEXPortalControllerTest --target-org MiL-Dev --synchronous
```
Expected: remaining `WEXPortalControllerTest` tests pass (one fewer test than before — `testGetMyOutlets` is gone).

- [ ] **Step 5: Commit**

```bash
git add -u force-app/main/default/lwc/wexWaterOrder \
           force-app/main/default/classes/WEXPortalController.cls \
           force-app/main/default/classes/WEXPortalControllerTest.cls
git commit -m "chore(water-orders): retire legacy wexWaterOrder LWC and WEXPortalController water-order methods"
```

---

## Task 6: SUB_UserAccessCheck Subflow

**Files:**
- Create: `force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml` (built via Flow Builder, then retrieved)

**Interfaces:**
- Produces: a callable subflow with two input variables (`varPermissionValue` Boolean, `varAccessExpiry` Date) and no output — ends normally if access is granted, shows an access-denied screen and stops if not. Consumed by Tasks 7–9.

Build this in Flow Builder against the `MiL-Dev` org, following this spec exactly (drawn from the Cancel Water Order and Customer Portal technical design docs, where every other transactional flow on the portal is documented as calling this same subflow):

- [ ] **Step 1: Create a new Flow in Flow Builder**
  - Setup → Flow → New Flow → **Screen Flow** (must support a screen when invoked as a subflow)
  - Label: `SUB_UserAccessCheck`, API Name: `SUB_UserAccessCheck`

- [ ] **Step 2: Add the two input variables**
  - `varPermissionValue` — Data Type: Boolean, **Available for input** = true, Available for output = false
  - `varAccessExpiry` — Data Type: Date, **Available for input** = true, Available for output = false (not required — callers may omit it if the permission field has no expiry concept)

- [ ] **Step 3: Add DEC_AccessGranted decision element**
  - Outcome "Granted" (this becomes the default path — the flow just ends with no further elements): `{!varPermissionValue} = true` AND (`{!varAccessExpiry} {Is Null} true` OR `{!varAccessExpiry} >= {!$Flow.CurrentDate}`)
  - Default outcome routes to a new Screen element `SCR_AccessDenied`

- [ ] **Step 4: Add SCR_AccessDenied screen**
  - One Display Text component: "You do not have permission to perform this action. Contact Murray Irrigation if you believe this is incorrect."
  - No further screen components — this is a terminal message screen, followed immediately by an End element

- [ ] **Step 5: Save and activate the flow**
  - Save as `SUB_UserAccessCheck`, click **Activate**

- [ ] **Step 6: Manually verify both paths**
  - Debug the flow with `varPermissionValue = true`, `varAccessExpiry = null` → flow ends immediately, no screen shown
  - Debug with `varPermissionValue = true`, `varAccessExpiry` set to yesterday → `SCR_AccessDenied` shown
  - Debug with `varPermissionValue = false` → `SCR_AccessDenied` shown

- [ ] **Step 7: Retrieve the flow into source**

```bash
sf project retrieve start --metadata Flow:SUB_UserAccessCheck --target-org MiL-Dev
```
Expected: `force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml` created.

- [ ] **Step 8: Commit**

```bash
git add force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml
git commit -m "feat(water-orders): add SUB_UserAccessCheck reusable permission-gate subflow"
```

---

## Task 7: FLO_CreateStandardWaterOrder Screen Flow

**Files:**
- Create: `force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml` (built via Flow Builder, then retrieved)
- New DXP route + view under `Portal1`: `create-water-order` (built via Experience Builder, then retrieved)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6)
- Produces: one `Water_Order__c` (Draft) + one `Flow_Request__c` (Draft) on submission; ends by returning the user to `/water-orders`

Build this in Flow Builder against `MiL-Dev`, following the full spec below (from `Flow Execution & Technical Design - Customer Portal.docx`, section on Create Standard Water Order):

- [ ] **Step 1: Create the Screen Flow**
  - Label: `Create Standard Water Order`, API Name: `FLO_CreateStandardWaterOrder`

- [ ] **Step 2: Access gate**
  - `GET_AccountAccess`: Get Records on `Account_Access__c`, filter `PersonAccount__c = {!$User.AccountId}`, store first record → `rRunningUserAccess`
  - Call `SUB_UserAccessCheck`: `varPermissionValue = {!rRunningUserAccess.Create_Water_Orders__c}`, `varAccessExpiry = {!rRunningUserAccess.Access_Expiry__c}`

- [ ] **Step 3: Outlet selection**
  - `GET_EligibleOutlets`: Get Records on `Outlet__c` where `Status__c = 'Active'` AND `DMS_Sync_Status__c = 'Synced'` → `colEligibleOutlets` (all matching)
  - `DEC_OutletsAvailable`: if `colEligibleOutlets` is empty → `SCR_NoOutlets` (Display Text: "No active, synchronised outlets are available for your account. Contact Murray Irrigation.", then End); default → `SCR_SelectOutlet`
  - `SCR_SelectOutlet`: single-select record choice component sourced from `colEligibleOutlets`, displaying `Name`, `Outlet_Nickname__c`, `Outlet_Id__c` → `varSelectedOutletId`

- [ ] **Step 4: Derive Water Account and balance**
  - `GET_SelectedOutlet`: Get Records on `Outlet__c` where `Id = {!varSelectedOutletId}` → `rSelectedOutlet` (fields: `Account__c`, `Min_Flow_Rate__c`, `Max_Flow_Rate__c`)
  - `ASN_SetDerivedAccount`: Assignment, `varDerivedWaterAccountId = {!rSelectedOutlet.Account__c}`
  - `GET_DerivedWaterAccount`: Get Records on `Account` where `Id = {!varDerivedWaterAccountId}` → `rDerivedWaterAccount` (fields: `Name`, `AccountNumber`, `Available_Water_Allocation__c`)
  - `ASN_SetCurrentBalance`: Assignment, `varCurrentWaterBalance = {!rDerivedWaterAccount.Available_Water_Allocation__c}`

- [ ] **Step 5: Order details screen**
  - `SCR_EnterOrderDetails`: read-only display of `rDerivedWaterAccount.Name`/`AccountNumber` and `varCurrentWaterBalance`. Inputs: `varFlowRate` (Number, required), `varStartDateTime` (DateTime, required), `varEndDateTime` (DateTime, required), `varCropUsage` (Text, optional). Read-only formula displays: `frmDurationEstimate`, `frmVolumeEstimate`.
  - Formula resources (create as Flow formula resources, not Apex):
    - `frmFlowRateValid` = `{!varFlowRate} >= {!rSelectedOutlet.Min_Flow_Rate__c} && {!varFlowRate} <= {!rSelectedOutlet.Max_Flow_Rate__c}`
    - `frmStartInFuture` = `{!varStartDateTime} > {!$Flow.CurrentDateTime}`
    - `frmEndAfterStart` = `{!varEndDateTime} > {!varStartDateTime}`
    - `frmDurationEstimate` = `ROUND(({!varEndDateTime} - {!varStartDateTime}) * 24, 2)`
    - `frmVolumeEstimate` = `ROUND({!varFlowRate} * ROUND(({!varEndDateTime} - {!varStartDateTime}) * 24, 2), 2)` (duration inlined — Flow Builder formulas cannot reference other formulas)
  - `DEC_OrderValuesValid`: `frmFlowRateValid = true AND frmStartInFuture = true AND frmEndAfterStart = true` → `SCR_ReviewAndConfirm`; default → back to `SCR_EnterOrderDetails` with validation messages shown per failed condition

- [ ] **Step 6: Review and create**
  - `SCR_ReviewAndConfirm`: read-only summary (Outlet, Water Account, Flow Rate, Start, End, `frmDurationEstimate`, `frmVolumeEstimate`, Crop Usage) + required checkbox `varConfirmed`, Next/Submit disabled until checked
  - `CRT_WaterOrder`: Create `Water_Order__c` — `Water_Account__c = {!varDerivedWaterAccountId}`, `Status__c = 'Draft'`, `Start_Date__c = DATE({!varStartDateTime})`, `Crop_Usage__c = {!varCropUsage}` (do NOT set `Season__c` or `DMS_Id__c`) → store new Id in `varWaterOrderId`. Fault path → `SCR_SaveFailed` ("Static text explaining the order could not be created. Try Again / Done.")
  - `CRT_FlowRequest`: Create `Flow_Request__c` — `Water_Order__c = {!varWaterOrderId}`, `Outlet__c = {!varSelectedOutletId}`, `Flow_Rate__c = {!varFlowRate}`, `Start_Time__c = {!varStartDateTime}`, `End_Time__c = {!varEndDateTime}`, `Status__c = 'Draft'` (do NOT set `Duration__c` or `Volume_ML__c` — formulas). Fault path → `SCR_SaveFailed` (order already created — a genuine partial save; the message and screen are the same, this is a rare edge case documented for ops awareness, not a distinct UI state)
  - End element: on success, the Experience Cloud page action redirects to `/water-orders` (configure via the page's "Finish Behavior", not a Flow Navigate element)

- [ ] **Step 7: Manually verify against the QA scenarios**
  - Happy path: one Draft `Water_Order__c` + one Draft `Flow_Request__c` created, flow ends
  - Outlet inactive or unsynced: not offered in `SCR_SelectOutlet`
  - Flow rate out of bounds / start in past / end before start: each blocks progression past `SCR_EnterOrderDetails` with its own message
  - Confirm `Duration__c`/`Volume_ML__c` on the created `Flow_Request__c` are populated by the formula (not by the flow)
  - Force a fault on `CRT_WaterOrder` (e.g. temporarily make `Water_Account__c` required-and-blank) → `SCR_SaveFailed`, no records created

- [ ] **Step 8: Build the /create-water-order page**
  - Experience Builder → New Page → API Name/URL: `create-water-order`, Title: "Create Standard Water Order"
  - Drag the standard **Flow** component onto the page, set Flow = `Create Standard Water Order`
  - Publish the site

- [ ] **Step 9: Retrieve flow + new page into source**

```bash
sf project retrieve start --metadata Flow:FLO_CreateStandardWaterOrder --target-org MiL-Dev
sf project retrieve start \
  --metadata "ExperienceBundle:Portal1" \
  --target-org MiL-Dev
```
Expected: `force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml` created; new `create-water-order` route/view files appear under `force-app/main/default/digitalExperiences/site/Portal1/`.

- [ ] **Step 10: Commit**

```bash
git add force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_water_order
git commit -m "feat(water-orders): add FLO_CreateStandardWaterOrder flow + /create-water-order page"
```
(Adjust the last two `git add` paths to whatever names Experience Builder actually generated for the new route/view — confirm with `git status` before committing.)

---

## Task 8: FLO_CreateMultiflowWaterOrder Screen Flow

**Files:**
- Create: `force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml` (built via Flow Builder, then retrieved)
- New DXP route + view under `Portal1`: `create-multiflow-water-order` (built via Experience Builder, then retrieved)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6)
- Produces: one `Water_Order__c` (Draft) + N `Flow_Request__c` records (Draft, one per segment); ends by returning the user to `/water-orders`

Build this in Flow Builder against `MiL-Dev`, following the full spec below (from the Customer Portal technical design doc's Create Multiflow Water Order section):

- [ ] **Step 1: Create the Screen Flow**
  - Label: `Create Multiflow Water Order`, API Name: `FLO_CreateMultiflowWaterOrder`

- [ ] **Step 2: Access gate, outlet selection, derived account**
  - Same as `FLO_CreateStandardWaterOrder` Steps 2–4: `GET_AccountAccess` → `SUB_UserAccessCheck` (`varPermissionValue = {!rRunningUserAccess.Create_Water_Orders__c}`) → `GET_EligibleOutlets` → `DEC_OutletsAvailable` → `SCR_SelectOutlet` → `GET_SelectedOutlet` → `ASN_SetDerivedAccount` → `GET_DerivedWaterAccount` → `ASN_SetCurrentBalance`

- [ ] **Step 3: Order-level crop usage**
  - `SCR_SelectCropUsage`: read-only Water Account name + `varCurrentWaterBalance`. Multi-select picklist `varCropUsage` — captured once for the whole order, not per segment.

- [ ] **Step 4: Segment capture loop**
  - Initialize `varTotalSegments = 0` (Number), `colFlowSegments` (empty collection of `Flow_Request__c` record variables)
  - `SCR_DefineSegment`: inputs `varSegFlowRate` (Number, required), `varSegStartDateTime` (DateTime, required), `varSegEndDateTime` (DateTime, required); read-only `frmSegmentDurationEstimate`, `frmSegmentVolumeEstimate`; running totals display (`varTotalSegments`, running duration/volume sums — display only, computed from `colFlowSegments`); required radio/picklist `varSegmentAction` with values `Add Another Segment` | `Review Order`
  - Formula resources:
    - `frmSegmentTimingValid` = `({!varSegEndDateTime} > {!varSegStartDateTime}) && (({!varTotalSegments} = 0 && {!varSegStartDateTime} > {!$Flow.CurrentDateTime}) || ({!varTotalSegments} > 0 && {!varSegStartDateTime} > {!varLastSegmentEndDateTime}))`
    - `frmSegmentFlowRateValid` = `{!varSegFlowRate} >= {!rSelectedOutlet.Min_Flow_Rate__c} && {!varSegFlowRate} <= {!rSelectedOutlet.Max_Flow_Rate__c}`
    - `frmSegmentDurationEstimate` = `ROUND(({!varSegEndDateTime} - {!varSegStartDateTime}) * 24, 2)`
    - `frmSegmentVolumeEstimate` = `ROUND({!varSegFlowRate} * ROUND(({!varSegEndDateTime} - {!varSegStartDateTime}) * 24, 2), 2)` (duration inlined)
  - `DEC_SegmentValid`: `frmSegmentTimingValid = true AND frmSegmentFlowRateValid = true` → `ASN_AddSegmentToCollection`; default → back to `SCR_DefineSegment` with validation messages
  - `ASN_AddSegmentToCollection`: build a `Flow_Request__c` record variable `rSegment` (`Flow_Rate__c = varSegFlowRate`, `Start_Time__c = varSegStartDateTime`, `End_Time__c = varSegEndDateTime`), add to `colFlowSegments`, set `varLastSegmentEndDateTime = varSegEndDateTime`, increment `varTotalSegments`
  - `DEC_AddAnotherSegment`: `varSegmentAction = 'Add Another Segment'` → loop back to `SCR_DefineSegment` (clear `varSegmentAction` first); default → `SCR_ReviewSegments`

- [ ] **Step 5: Review and confirm**
  - `SCR_ReviewSegments`: read-only table of `colFlowSegments` (Flow Rate, Start, End, Duration, Volume per row), totals (Total Segments, Total Duration, Total Volume), "Edit Segments" button routing back to `SCR_DefineSegment`
  - `SCR_ReviewAndConfirm`: read-only Outlet, Water Account, Crop Usage, segment table, totals; required checkbox `varConfirmed`

- [ ] **Step 6: Create records**
  - `CRT_WaterOrder`: Create `Water_Order__c` — `Water_Account__c = {!varDerivedWaterAccountId}`, `Status__c = 'Draft'`, `Crop_Usage__c = {!varCropUsage}` (do NOT set `Season__c`) → `varWaterOrderId`. Fault → `SCR_SaveFailed`.
  - `LOOP_FlowSegments`: iterate `colFlowSegments` → current item `rLoopSegment`
    - `ASN_InitLoopFlowRequest`: build `rFlowRequest` (`Water_Order__c = varWaterOrderId`, `Outlet__c = varSelectedOutletId`, `Flow_Rate__c = rLoopSegment.Flow_Rate__c`, `Start_Time__c = rLoopSegment.Start_Time__c`, `End_Time__c = rLoopSegment.End_Time__c`, `Status__c = 'Draft'`)
    - `CRT_FlowRequestPerSegment`: Create `Flow_Request__c` from `rFlowRequest`. Fault → `SCR_SaveFailed` (order + any prior segments already exist — partial save, documented for ops remediation)
  - End element: Experience Cloud page action redirects to `/water-orders` on success

- [ ] **Step 7: Manually verify against the QA scenarios**
  - Happy path — 2 segments: `Water_Order__c` + 2 Draft `Flow_Request__c` created
  - Happy path — 3 segments with Crop Usage: `Crop_Usage__c` set only on `Water_Order__c`, never on any `Flow_Request__c`
  - First segment start in the past → blocked
  - Second segment start before first segment's end (overlap) → blocked
  - `varSegmentAction = 'Add Another Segment'` loops back and clears the field; `'Review Order'` proceeds to `SCR_ReviewSegments`
  - `Duration__c`/`Volume_ML__c` on created records are formula-populated only

- [ ] **Step 8: Build the /create-multiflow-water-order page**
  - Experience Builder → New Page → API Name/URL: `create-multiflow-water-order`, Title: "Create Multiflow Water Order"
  - Drag the standard **Flow** component, set Flow = `Create Multiflow Water Order`
  - Publish the site

- [ ] **Step 9: Retrieve flow + new page into source**

```bash
sf project retrieve start --metadata Flow:FLO_CreateMultiflowWaterOrder --target-org MiL-Dev
sf project retrieve start --metadata "ExperienceBundle:Portal1" --target-org MiL-Dev
```

- [ ] **Step 10: Commit**

```bash
git add force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Multiflow_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_multiflow_water_order
git commit -m "feat(water-orders): add FLO_CreateMultiflowWaterOrder flow + /create-multiflow-water-order page"
```
(Adjust the route/view paths to whatever Experience Builder actually generated — confirm with `git status` before committing.)

---

## Task 9: FLO_CancelWaterOrder Screen Flow + Wire Cancel Button

**Files:**
- Create: `force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml` (built via Flow Builder, then retrieved)
- New DXP route + view under `Portal1`: `cancel-water-order` (built via Experience Builder, then retrieved)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6); the flow reads `recordId` from the page URL's `id` parameter (the same `?id=` pattern `milWexOrderDetail` uses to navigate here)
- Produces: sets the target `Water_Order__c` and all its `Flow_Request__c` children to `Cancelled`; ends by returning the user to `/water-orders`

This flow's full spec was already fully documented and read during design — build in Flow Builder against `MiL-Dev` exactly as follows (from `Draft Flow Execution & Technical Design - Cancel Water Order and Cancel Trade v1.docx`, Section 2):

- [ ] **Step 1: Create the Screen Flow**
  - Label: `Cancel Water Order`, API Name: `FLO_CancelWaterOrder`
  - Input variable: `recordId` (Text, Available for input = true) — populated from the page's `id` URL parameter when the page is configured in Step 8

- [ ] **Step 2: Access gate**
  - `GET_AccountAccess`: Get Records on `Account_Access__c`, filter `PersonAccount__c = {!$User.AccountId}` → `rRunningUserAccess`
  - Call `SUB_UserAccessCheck`: `varPermissionValue = {!rRunningUserAccess.Create_Water_Orders__c}`, `varAccessExpiry = {!rRunningUserAccess.Access_Expiry__c}`

- [ ] **Step 3: Retrieve the order and check eligibility**
  - `GET_WaterOrder`: Get Records on `Water_Order__c` where `Id = {!recordId}` → `rWaterOrder`. Fault → `SCR_Error` (generic retrieval-error message, stop — distinct from a save failure)
  - `DEC_StatusEligible`: `{!rWaterOrder.Status__c} = 'Draft'` → continue; default → `SCR_NotEligible` (Display Text: "This order cannot be cancelled. Current status: {!rWaterOrder.Status__c}." — Back button only, no further action)

- [ ] **Step 4: Retrieve segments and confirm**
  - `GET_FlowRequests`: Get Records on `Flow_Request__c` where `Water_Order__c = {!recordId}` (no status filter — all child segments) → `colFlowRequests`. Fault → `SCR_Error`.
  - `ASN_FlowRequestCount`: Assignment, `varFlowRequestCount = ` count of `colFlowRequests`
  - `SCR_ConfirmCancelOrder`: read-only display (`rWaterOrder.Name`, `Water_Account__c`, `Status__c`, `Total_Volume_Requested_ML__c`); data table bound to `colFlowRequests` (Outlet, Flow Rate, Start Time, End Time) shown only when `varFlowRequestCount > 1`; required Long Text Area `varCancellationReason` (max 1000 chars) — Confirm button disabled until populated

- [ ] **Step 5: Cancel and cascade**
  - `UPD_WaterOrder`: Update `rWaterOrder` — `Status__c = 'Cancelled'`, `Cancellation_Reason__c = {!varCancellationReason}`. Fault → `SCR_SaveFailed` ("The cancellation could not be completed. Try Again or Done." — no status change applied, safe to retry)
  - `UPD_FlowRequests`: bulk Update every record in `colFlowRequests` — `Status__c = 'Cancelled'`. Fault → `SCR_SaveFailed` (order already shows Cancelled — this is a genuine partial save; the message notes this is flagged for ops remediation, distinct in meaning from the `UPD_WaterOrder` fault even though it routes to the same screen)
  - `SCR_CancellationComplete`: confirmation message, "Done" button
  - End element: Experience Cloud page action redirects to `/water-orders` on completion

- [ ] **Step 6: Manually verify against the QA scenarios**
  - Happy path, single segment: data table hidden (`varFlowRequestCount = 1`), order + its one Flow Request both move to Cancelled, reason stored
  - Happy path, Multiflow with 3 segments: data table shown, all 3 Flow Requests listed and cancelled along with the order
  - Blank Cancellation Reason: Confirm button stays disabled
  - Order status `Submitted to DMS` or `Completed`: routes to `SCR_NotEligible`, no further action
  - Force a fault on `UPD_FlowRequests` after `UPD_WaterOrder` succeeds → order shows Cancelled, Flow Requests unchanged, `SCR_SaveFailed` shown (confirm this partial-save state is visible for ops, not silently retried)

- [ ] **Step 7: Build the /cancel-water-order page**
  - Experience Builder → New Page → API Name/URL: `cancel-water-order`, Title: "Cancel Water Order"
  - Drag the standard **Flow** component, set Flow = `Cancel Water Order`, map the flow's `recordId` input variable to the page's `id` URL parameter (Experience Builder exposes page URL parameters as bindable inputs on the Flow component's property panel)
  - Publish the site

- [ ] **Step 8: Retrieve flow + new page into source**

```bash
sf project retrieve start --metadata Flow:FLO_CancelWaterOrder --target-org MiL-Dev
sf project retrieve start --metadata "ExperienceBundle:Portal1" --target-org MiL-Dev
```

- [ ] **Step 9: End-to-end manual check**
  - Navigate to `/order-detail?id=<a Draft order>` — confirm the "Cancel Water Order" button (built in Task 3) is visible only for Draft orders and navigates to `/cancel-water-order?id=<orderId>`
  - Complete the cancellation — confirm redirect to `/water-orders` and the order now shows `Cancelled`

- [ ] **Step 10: Commit**

```bash
git add force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Cancel_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/cancel_water_order
git commit -m "feat(water-orders): add FLO_CancelWaterOrder flow + /cancel-water-order page"
```
(Adjust the route/view paths to whatever Experience Builder actually generated — confirm with `git status` before committing.)
