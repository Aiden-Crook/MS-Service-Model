# Water Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Water Orders tab of the MiL WEX portal — the Water Orders list page, Order Detail page, the three Screen Flows that create and cancel orders, and retirement of the legacy `wexWaterOrder` component.

**Architecture:** New `WEXWaterOrdersController` Apex class (`without sharing` + `isAccountAccessible()` guard, same shape as `WEXAccountsController`) serves two new LWCs — `milWexWaterOrders` (list) and `milWexOrderDetail` (detail) — which replace the `water_orders`/`order_detail` DXP view stubs. Order creation and cancellation are handled by three Screen Flows (`FLO_CreateStandardWaterOrder`, `FLO_CreateMultiflowWaterOrder`, `FLO_CancelWaterOrder`) sharing one reusable `SUB_UserAccessCheck` subflow. **Every declarative/visual-builder surface in this plan is hand-authored as metadata instead** — no implementer subagent has browser/GUI access to Flow Builder or Experience Builder:
- The `.flow-meta.xml` for each flow is hand-authored directly from the documented element/screen/formula/decision spec. Flow metadata is intricate — treat `sf project deploy start` the way you'd treat a failing test: a deploy error names the exact element and problem; fix the XML and redeploy, the same debug loop as a red Apex test. `recordChoiceSets` (record-backed choice lists) is the most likely first-pass deploy error. Screens deliberately use plain `DisplayText` summaries instead of the `flowruntime:dataTable` component for showing multiple records — hand-authoring that component's JSON-shaped input parameters blind is the single highest-risk pattern in Flow metadata, so this plan avoids it entirely. This is a real fidelity trade-off against the source design docs (which show a proper data table), not an oversight.
- Each flow is hosted on its own new DXP route via a small dedicated LWC (`milCreateStandardWaterOrderHost`, `milCreateMultiflowWaterOrderHost`, `milCancelWaterOrderHost`) wrapping the standard `lightning-flow` base component, rather than Experience Builder's built-in Flow component — this plan has no verified example of that component's page-JSON "definition" string, whereas `lightning-flow` is a stable, documented base Lightning component and the DXP wiring pattern (swap the child component in `col1`) is already proven against the deployed `Water_Account_Detail__c` page. The host LWC's `onstatuschange` handler does the "redirect to `/water-orders` on completion" work the source docs assign to the page's Finish Behavior.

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
- `force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml` (hand-authored, deployed via `sf`)
- `force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml` (hand-authored, deployed via `sf`)
- `force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml` (hand-authored, deployed via `sf`)
- `force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml` (hand-authored, deployed via `sf`)
- `force-app/main/default/lwc/milCreateStandardWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- `force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- `force-app/main/default/lwc/milCancelWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- New DXP routes/views under `Portal1` (all hand-authored, matching the deployed `Water_Account_Detail__c`/`water_account_detail` pattern): `Create_Water_Order__c`/`create_water_order`, `Create_Multiflow_Water_Order__c`/`create_multiflow_water_order`, `Cancel_Water_Order__c`/`cancel_water_order`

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
- Create: `force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml`

**Interfaces:**
- Produces: a callable subflow with two input variables (`varPermissionValue` Boolean, `varAccessExpiry` Date) and no output — ends normally if access is granted, shows an access-denied screen and stops if not. Consumed by Tasks 7–9.

This is the simplest of the four flows in this plan — one decision, one screen, no record operations — a good first flow to confirm the deploy/debug loop works before tackling Tasks 7–9.

- [ ] **Step 1: Write the flow metadata**

```xml
<!-- force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <environments>Default</environments>
    <interviewLabel>SUB_UserAccessCheck {!$Flow.CurrentDateTime}</interviewLabel>
    <label>SUB_UserAccessCheck</label>
    <processType>Flow</processType>
    <status>Active</status>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>DEC_AccessGranted</targetReference>
        </connector>
    </start>
    <variables>
        <name>varPermissionValue</name>
        <dataType>Boolean</dataType>
        <isCollection>false</isCollection>
        <isInput>true</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varAccessExpiry</name>
        <dataType>Date</dataType>
        <isCollection>false</isCollection>
        <isInput>true</isInput>
        <isOutput>false</isOutput>
    </variables>
    <decisions>
        <name>DEC_AccessGranted</name>
        <label>DEC_AccessGranted</label>
        <locationX>200</locationX>
        <locationY>50</locationY>
        <defaultConnector>
            <targetReference>SCR_AccessDenied</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Denied</defaultConnectorLabel>
        <rules>
            <name>Granted</name>
            <label>Granted</label>
            <conditionLogic>1 AND (2 OR 3)</conditionLogic>
            <conditions>
                <leftValueReference>varPermissionValue</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue>
                    <booleanValue>true</booleanValue>
                </rightValue>
            </conditions>
            <conditions>
                <leftValueReference>varAccessExpiry</leftValueReference>
                <operator>IsNull</operator>
                <rightValue>
                    <booleanValue>true</booleanValue>
                </rightValue>
            </conditions>
            <conditions>
                <leftValueReference>varAccessExpiry</leftValueReference>
                <operator>GreaterThanOrEqualTo</operator>
                <rightValue>
                    <elementReference>$Flow.CurrentDate</elementReference>
                </rightValue>
            </conditions>
        </rules>
    </decisions>
    <screens>
        <name>SCR_AccessDenied</name>
        <label>SCR_AccessDenied</label>
        <locationX>400</locationX>
        <locationY>150</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtAccessDenied</name>
            <fieldText>&lt;p&gt;You do not have permission to perform this action. Contact Murray Irrigation if you believe this is incorrect.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>
</Flow>
```

The "Granted" rule has no `<connector>` — reaching it ends the flow immediately with no further elements, which is valid and intentional (there is nothing left to do when access is granted; control simply returns to the caller).

- [ ] **Step 2: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded. If it fails, the error will name the exact element and attribute at fault — fix and redeploy.

- [ ] **Step 3: Manually verify both paths**

In Setup → Flow → `SUB_UserAccessCheck` → Debug:
  - `varPermissionValue = true`, `varAccessExpiry` empty → flow ends immediately, no screen shown
  - `varPermissionValue = true`, `varAccessExpiry` set to yesterday → `SCR_AccessDenied` shown
  - `varPermissionValue = false` → `SCR_AccessDenied` shown

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/flows/SUB_UserAccessCheck.flow-meta.xml
git commit -m "feat(water-orders): add SUB_UserAccessCheck reusable permission-gate subflow"
```

---

## Task 7: FLO_CreateStandardWaterOrder Screen Flow

**Files:**
- Create: `force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml`
- Create: `force-app/main/default/lwc/milCreateStandardWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- Create: DXP route + view under `Portal1`: `Create_Water_Order__c`/`create_water_order` (hand-authored)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6)
- Produces: one `Water_Order__c` (Draft) + one `Flow_Request__c` (Draft) on submission; ends by returning the user to `/water-orders`

**Two deliberate simplifications vs. the source design doc** (both flagged in the plan's Architecture section — apply the same two to Task 8):
1. Crop Usage is a plain optional text input (`varCropUsage`), not a picklist bound to the `Crop_Usage__c` field's values — binding a Screen field to an object picklist's values via `dynamicChoiceSets` is a corner of Flow metadata this plan has lower confidence hand-authoring correctly than a plain text field.
2. The outlet's `Min_Flow_Rate__c`/`Max_Flow_Rate__c` bounds message and the duration/volume estimate are shown as static instructional text on `SCR_EnterOrderDetails` rather than as conditionally-visible inline validation messages — `DEC_OrderValuesValid` still gates progression correctly either way, this only affects how the user learns why they were sent back.

- [ ] **Step 1: Write the flow metadata**

```xml
<!-- force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <environments>Default</environments>
    <interviewLabel>Create Standard Water Order {!$Flow.CurrentDateTime}</interviewLabel>
    <label>Create Standard Water Order</label>
    <processType>Flow</processType>
    <status>Active</status>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>GET_AccountAccess</targetReference>
        </connector>
    </start>

    <variables>
        <name>rRunningUserAccess</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account_Access__c</objectType>
    </variables>
    <variables>
        <name>colEligibleOutlets</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Outlet__c</objectType>
    </variables>
    <variables>
        <name>rSelectedOutlet</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Outlet__c</objectType>
    </variables>
    <variables>
        <name>varDerivedWaterAccountId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rDerivedWaterAccount</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>varCurrentWaterBalance</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varWaterOrderId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rWaterOrder</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Water_Order__c</objectType>
    </variables>
    <variables>
        <name>rFlowRequest</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>

    <formulas>
        <name>frmFlowRateValid</name>
        <dataType>Boolean</dataType>
        <expression>{!varFlowRate} &gt;= {!rSelectedOutlet.Min_Flow_Rate__c} &amp;&amp; {!varFlowRate} &lt;= {!rSelectedOutlet.Max_Flow_Rate__c}</expression>
    </formulas>
    <formulas>
        <name>frmStartInFuture</name>
        <dataType>Boolean</dataType>
        <expression>{!varStartDateTime} &gt; {!$Flow.CurrentDateTime}</expression>
    </formulas>
    <formulas>
        <name>frmEndAfterStart</name>
        <dataType>Boolean</dataType>
        <expression>{!varEndDateTime} &gt; {!varStartDateTime}</expression>
    </formulas>
    <formulas>
        <name>frmDurationEstimate</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <expression>ROUND(({!varEndDateTime} - {!varStartDateTime}) * 24, 2)</expression>
    </formulas>
    <formulas>
        <name>frmVolumeEstimate</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <expression>ROUND({!varFlowRate} * ROUND(({!varEndDateTime} - {!varStartDateTime}) * 24, 2), 2)</expression>
    </formulas>
    <formulas>
        <name>frmStartDateOnly</name>
        <dataType>Date</dataType>
        <expression>DATEVALUE({!varStartDateTime})</expression>
    </formulas>

    <recordChoiceSets>
        <name>ChoiceSet_EligibleOutlets</name>
        <dataType>String</dataType>
        <displayField>Name</displayField>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Active</stringValue></value>
        </filters>
        <filters>
            <field>DMS_Sync_Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Synced</stringValue></value>
        </filters>
        <limit>200</limit>
        <object>Outlet__c</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
    </recordChoiceSets>

    <recordLookups>
        <name>GET_AccountAccess</name>
        <label>GET_AccountAccess</label>
        <locationX>100</locationX>
        <locationY>50</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>SUB_UserAccessCheck_Call</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>PersonAccount__c</field>
            <operator>EqualTo</operator>
            <value><elementReference>$User.AccountId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account_Access__c</object>
        <outputReference>rRunningUserAccess</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Create_Water_Orders__c</queriedFields>
        <queriedFields>Access_Expiry__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <subflows>
        <name>SUB_UserAccessCheck_Call</name>
        <label>SUB_UserAccessCheck_Call</label>
        <locationX>100</locationX>
        <locationY>150</locationY>
        <connector>
            <targetReference>GET_EligibleOutlets</targetReference>
        </connector>
        <flowName>SUB_UserAccessCheck</flowName>
        <inputAssignments>
            <name>varPermissionValue</name>
            <value><elementReference>rRunningUserAccess.Create_Water_Orders__c</elementReference></value>
        </inputAssignments>
        <inputAssignments>
            <name>varAccessExpiry</name>
            <value><elementReference>rRunningUserAccess.Access_Expiry__c</elementReference></value>
        </inputAssignments>
    </subflows>

    <recordLookups>
        <name>GET_EligibleOutlets</name>
        <label>GET_EligibleOutlets</label>
        <locationX>100</locationX>
        <locationY>250</locationY>
        <assignNullValuesIfNoRecordsFound>true</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>DEC_OutletsAvailable</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Active</stringValue></value>
        </filters>
        <filters>
            <field>DMS_Sync_Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Synced</stringValue></value>
        </filters>
        <getFirstRecordOnly>false</getFirstRecordOnly>
        <object>Outlet__c</object>
        <outputReference>colEligibleOutlets</outputReference>
        <queriedFields>Id</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <decisions>
        <name>DEC_OutletsAvailable</name>
        <label>DEC_OutletsAvailable</label>
        <locationX>100</locationX>
        <locationY>350</locationY>
        <defaultConnector>
            <targetReference>SCR_SelectOutlet</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Has Outlets</defaultConnectorLabel>
        <rules>
            <name>NoOutlets</name>
            <label>NoOutlets</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>colEligibleOutlets</leftValueReference>
                <operator>IsNull</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>SCR_NoOutlets</targetReference>
            </connector>
        </rules>
    </decisions>

    <screens>
        <name>SCR_NoOutlets</name>
        <label>SCR_NoOutlets</label>
        <locationX>300</locationX>
        <locationY>450</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtNoOutlets</name>
            <fieldText>&lt;p&gt;No active, synchronised outlets are available for your account. Contact Murray Irrigation.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <screens>
        <name>SCR_SelectOutlet</name>
        <label>SCR_SelectOutlet</label>
        <locationX>100</locationX>
        <locationY>450</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>GET_SelectedOutlet</targetReference>
        </connector>
        <fields>
            <name>SelectOutletChoice</name>
            <choiceReferences>ChoiceSet_EligibleOutlets</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Outlet</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <recordLookups>
        <name>GET_SelectedOutlet</name>
        <label>GET_SelectedOutlet</label>
        <locationX>100</locationX>
        <locationY>550</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>ASN_SetDerivedAccount</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value><elementReference>SelectOutletChoice</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Outlet__c</object>
        <outputReference>rSelectedOutlet</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Account__c</queriedFields>
        <queriedFields>Min_Flow_Rate__c</queriedFields>
        <queriedFields>Max_Flow_Rate__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <assignments>
        <name>ASN_SetDerivedAccount</name>
        <label>ASN_SetDerivedAccount</label>
        <locationX>100</locationX>
        <locationY>650</locationY>
        <connector>
            <targetReference>GET_DerivedWaterAccount</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>varDerivedWaterAccountId</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>rSelectedOutlet.Account__c</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordLookups>
        <name>GET_DerivedWaterAccount</name>
        <label>GET_DerivedWaterAccount</label>
        <locationX>100</locationX>
        <locationY>750</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>ASN_SetCurrentBalance</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value><elementReference>varDerivedWaterAccountId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account</object>
        <outputReference>rDerivedWaterAccount</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Name</queriedFields>
        <queriedFields>Available_Water_Allocation__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <assignments>
        <name>ASN_SetCurrentBalance</name>
        <label>ASN_SetCurrentBalance</label>
        <locationX>100</locationX>
        <locationY>850</locationY>
        <connector>
            <targetReference>SCR_EnterOrderDetails</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>varCurrentWaterBalance</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>rDerivedWaterAccount.Available_Water_Allocation__c</elementReference></value>
        </assignmentItems>
    </assignments>

    <screens>
        <name>SCR_EnterOrderDetails</name>
        <label>SCR_EnterOrderDetails</label>
        <locationX>100</locationX>
        <locationY>950</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>DEC_OrderValuesValid</targetReference>
        </connector>
        <fields>
            <name>txtAccountAndBalance</name>
            <fieldText>&lt;p&gt;Water Account: {!rDerivedWaterAccount.Name}&lt;br/&gt;Available Balance (ML): {!varCurrentWaterBalance}&lt;/p&gt;&lt;p&gt;Flow rate must be between {!rSelectedOutlet.Min_Flow_Rate__c} and {!rSelectedOutlet.Max_Flow_Rate__c} ML/hr. Start must be in the future. End must be after start.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varFlowRate</name>
            <dataType>Number</dataType>
            <fieldText>Flow Rate (ML/hr)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
            <scale>2</scale>
        </fields>
        <fields>
            <name>varStartDateTime</name>
            <dataType>DateTime</dataType>
            <fieldText>Start Date &amp; Time</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>varEndDateTime</name>
            <dataType>DateTime</dataType>
            <fieldText>End Date &amp; Time</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>varCropUsage</name>
            <dataType>String</dataType>
            <fieldText>Crop Usage (optional)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
        </fields>
        <fields>
            <name>txtEstimates</name>
            <fieldText>&lt;p&gt;Estimated Duration (hrs): {!frmDurationEstimate}&lt;br/&gt;Estimated Volume (ML): {!frmVolumeEstimate}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <decisions>
        <name>DEC_OrderValuesValid</name>
        <label>DEC_OrderValuesValid</label>
        <locationX>100</locationX>
        <locationY>1050</locationY>
        <defaultConnector>
            <targetReference>SCR_EnterOrderDetails</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Invalid</defaultConnectorLabel>
        <rules>
            <name>Valid</name>
            <label>Valid</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>frmFlowRateValid</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <conditions>
                <leftValueReference>frmStartInFuture</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <conditions>
                <leftValueReference>frmEndAfterStart</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>SCR_ReviewAndConfirm</targetReference>
            </connector>
        </rules>
    </decisions>

    <screens>
        <name>SCR_ReviewAndConfirm</name>
        <label>SCR_ReviewAndConfirm</label>
        <locationX>100</locationX>
        <locationY>1150</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>DEC_Confirmed</targetReference>
        </connector>
        <fields>
            <name>txtReviewSummary</name>
            <fieldText>&lt;p&gt;Outlet: {!rSelectedOutlet.Id}&lt;br/&gt;Water Account: {!rDerivedWaterAccount.Name}&lt;br/&gt;Flow Rate (ML/hr): {!varFlowRate}&lt;br/&gt;Start: {!varStartDateTime}&lt;br/&gt;End: {!varEndDateTime}&lt;br/&gt;Estimated Duration (hrs): {!frmDurationEstimate}&lt;br/&gt;Estimated Volume (ML): {!frmVolumeEstimate}&lt;br/&gt;Crop Usage: {!varCropUsage}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varConfirmed</name>
            <dataType>Boolean</dataType>
            <fieldText>I confirm the details above are correct</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <decisions>
        <name>DEC_Confirmed</name>
        <label>DEC_Confirmed</label>
        <locationX>100</locationX>
        <locationY>1250</locationY>
        <defaultConnector>
            <targetReference>SCR_ReviewAndConfirm</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Not Confirmed</defaultConnectorLabel>
        <rules>
            <name>ConfirmedYes</name>
            <label>ConfirmedYes</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varConfirmed</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>ASN_InitWaterOrder</targetReference>
            </connector>
        </rules>
    </decisions>

    <assignments>
        <name>ASN_InitWaterOrder</name>
        <label>ASN_InitWaterOrder</label>
        <locationX>100</locationX>
        <locationY>1350</locationY>
        <connector>
            <targetReference>CRT_WaterOrder</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>rWaterOrder.Water_Account__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varDerivedWaterAccountId</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Draft</stringValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Start_Date__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>frmStartDateOnly</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Crop_Usage__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varCropUsage</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordCreates>
        <name>CRT_WaterOrder</name>
        <label>CRT_WaterOrder</label>
        <locationX>100</locationX>
        <locationY>1450</locationY>
        <connector>
            <targetReference>ASN_InitFlowRequest</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <assignRecordIdToReference>varWaterOrderId</assignRecordIdToReference>
        <inputReference>rWaterOrder</inputReference>
    </recordCreates>

    <assignments>
        <name>ASN_InitFlowRequest</name>
        <label>ASN_InitFlowRequest</label>
        <locationX>100</locationX>
        <locationY>1550</locationY>
        <connector>
            <targetReference>CRT_FlowRequest</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>rFlowRequest.Water_Order__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varWaterOrderId</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rFlowRequest.Outlet__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>SelectOutletChoice</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rFlowRequest.Flow_Rate__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varFlowRate</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rFlowRequest.Start_Time__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varStartDateTime</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rFlowRequest.End_Time__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varEndDateTime</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rFlowRequest.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Draft</stringValue></value>
        </assignmentItems>
    </assignments>

    <recordCreates>
        <name>CRT_FlowRequest</name>
        <label>CRT_FlowRequest</label>
        <locationX>100</locationX>
        <locationY>1650</locationY>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <inputReference>rFlowRequest</inputReference>
    </recordCreates>

    <screens>
        <name>SCR_SaveFailed</name>
        <label>SCR_SaveFailed</label>
        <locationX>350</locationX>
        <locationY>1550</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtSaveFailed</name>
            <fieldText>&lt;p&gt;The order could not be created. Please try again, or contact Murray Irrigation if the problem persists.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>
</Flow>
```

`CRT_FlowRequest` has no outgoing `<connector>` — reaching it on success ends the flow immediately, matching the doc's "flow ends, EC page returns user to Water Orders list" (the redirect is configured on the DXP page, not in the flow).

- [ ] **Step 2: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded. If not, the error identifies the exact element/field at fault — the most likely first-pass failure points are the `recordChoiceSets` block and the `DATEVALUE`/`ROUND` formula expressions. Fix and redeploy; this is the correctness check for this task, the same role a failing test plays for Apex.

- [ ] **Step 3: Manually verify against the QA scenarios**

In Setup → Flow → `Create Standard Water Order` → Debug (or by actually running the flow once wired to the page in Step 5):
  - Happy path: one Draft `Water_Order__c` + one Draft `Flow_Request__c` created, flow ends
  - Outlet inactive or unsynced: not offered in `SCR_SelectOutlet`'s choice list
  - Flow rate out of bounds / start in past / end before start: each loops back to `SCR_EnterOrderDetails` without creating anything
  - Confirm `Duration__c`/`Volume_ML__c` on the created `Flow_Request__c` are populated by the formula field, not by the flow
  - Force a fault on `CRT_WaterOrder` (e.g. temporarily deactivate the flow's access to `Water_Account__c`) → `SCR_SaveFailed`, no records created

- [ ] **Step 4: Write the milCreateStandardWaterOrderHost LWC**

A thin host component embedding the base `lightning-flow` component — this avoids the DXP page's built-in Flow component entirely (whose page-JSON "definition" string this plan has no verified example for), using instead the exact same "swap the child component in col1" DXP wiring already proven in Task 4, plus the standard, well-documented `lightning/flow` module.

```javascript
// force-app/main/default/lwc/milCreateStandardWaterOrderHost/milCreateStandardWaterOrderHost.js
import { LightningElement } from 'lwc';

const FLOW_API_NAME = 'FLO_CreateStandardWaterOrder';
const REDIRECT_URL = '/water-orders';

export default class MilCreateStandardWaterOrderHost extends LightningElement {
    flowApiName = FLOW_API_NAME;

    handleStatusChange(event) {
        if (event.detail.status === 'FINISHED') {
            window.location.href = REDIRECT_URL;
        }
    }
}
```

```html
<!-- force-app/main/default/lwc/milCreateStandardWaterOrderHost/milCreateStandardWaterOrderHost.html -->
<template>
    <div class="fh-page">
        <lightning-flow flow-api-name={flowApiName} onstatuschange={handleStatusChange}></lightning-flow>
    </div>
</template>
```

```css
/* force-app/main/default/lwc/milCreateStandardWaterOrderHost/milCreateStandardWaterOrderHost.css */
.fh-page {
    max-width: 720px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
}
```

```xml
<!-- force-app/main/default/lwc/milCreateStandardWaterOrderHost/milCreateStandardWaterOrderHost.js-meta.xml -->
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

- [ ] **Step 5: Deploy the LWC**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milCreateStandardWaterOrderHost \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Write the DXP route + view for /create-water-order**

Both files follow the exact structure already confirmed against the deployed `Water_Account_Detail__c`/`water_account_detail` route+view pair — same shape, new UUIDs, new component reference.

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Water_Order__c/_meta.json
{
  "apiName" : "Create_Water_Order__c",
  "type" : "sfdc_cms__route",
  "path" : "routes"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Water_Order__c/content.json
{
  "type" : "sfdc_cms__route",
  "title" : "Create Standard Water Order",
  "contentBody" : {
    "activeViewId" : "create_water_order",
    "configurationTags" : [ ],
    "pageAccess" : "RequiresLogin",
    "routeType" : "custom-create-water-order",
    "urlPrefix" : "create-water-order"
  },
  "urlName" : "create-water-order"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_water_order/_meta.json
{
  "apiName": "create_water_order",
  "type": "sfdc_cms__view",
  "path": "views"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_water_order/content.json
{
  "type": "sfdc_cms__view",
  "title": "Create Standard Water Order",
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
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"7a1e2c10-1111-4aaa-8aaa-100000000001\", \"columns\": [{\"UUID\": \"7a1e2c10-1111-4aaa-8aaa-100000000002\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milCreateStandardWaterOrderHost",
                      "id": "7a1e2c10-1111-4aaa-8aaa-100000000003",
                      "type": "component"
                    }
                  ],
                  "id": "7a1e2c10-1111-4aaa-8aaa-100000000004",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "7a1e2c10-1111-4aaa-8aaa-100000000005",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-1111-4aaa-8aaa-100000000006",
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
                "pageTitle": "Create Standard Water Order",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "7a1e2c10-1111-4aaa-8aaa-100000000007",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-1111-4aaa-8aaa-100000000008",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "7a1e2c10-1111-4aaa-8aaa-100000000009",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-create-water-order"
  },
  "urlName": "create-water-order"
}
```

- [ ] **Step 7: Deploy and publish**

```bash
sf project deploy start \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Water_Order__c \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_water_order \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```
Expected: Succeeded. Navigate to `/create-water-order` — the flow renders inline. If the route/view deploys but the page 404s or renders blank, the `routeType`/`viewType`/`activeViewId` values are the most likely mismatch — cross-check them against `Water_Account_Detail__c`'s deployed files.

- [ ] **Step 8: Commit**

```bash
git add force-app/main/default/flows/FLO_CreateStandardWaterOrder.flow-meta.xml \
        force-app/main/default/lwc/milCreateStandardWaterOrderHost \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_water_order
git commit -m "feat(water-orders): add FLO_CreateStandardWaterOrder flow + /create-water-order page"
```

---

## Task 8: FLO_CreateMultiflowWaterOrder Screen Flow

**Files:**
- Create: `force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml`
- Create: `force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- Create: DXP route + view under `Portal1`: `Create_Multiflow_Water_Order__c`/`create_multiflow_water_order` (hand-authored)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6)
- Produces: one `Water_Order__c` (Draft) + N `Flow_Request__c` records (Draft, one per segment); ends by returning the user to `/water-orders`

This is the most complex flow in the plan. It reuses the same access-gate/outlet-selection/derived-account chain as Task 7 verbatim, then adds an interactive segment-capture loop (a screen that routes back to itself via a decision, not a `<loops>` element — that's only used later, to finalize the already-built segment collection before bulk-create). **Simplifications beyond the two already flagged for Task 7:** running totals (segment count, duration, volume) are tracked as running-sum variables rather than displaying a per-segment table, and "Edit Segments" is the standard Previous/Back screen button rather than a dedicated button — both avoid the `flowruntime:dataTable` component and an extra branching path, without losing the ability to review or go back and add more segments.

- [ ] **Step 1: Write the flow metadata**

```xml
<!-- force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <environments>Default</environments>
    <interviewLabel>Create Multiflow Water Order {!$Flow.CurrentDateTime}</interviewLabel>
    <label>Create Multiflow Water Order</label>
    <processType>Flow</processType>
    <status>Active</status>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>GET_AccountAccess</targetReference>
        </connector>
    </start>

    <variables>
        <name>rRunningUserAccess</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account_Access__c</objectType>
    </variables>
    <variables>
        <name>colEligibleOutlets</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Outlet__c</objectType>
    </variables>
    <variables>
        <name>rSelectedOutlet</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Outlet__c</objectType>
    </variables>
    <variables>
        <name>varDerivedWaterAccountId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rDerivedWaterAccount</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account</objectType>
    </variables>
    <variables>
        <name>varCurrentWaterBalance</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varTotalSegments</name>
        <dataType>Number</dataType>
        <scale>0</scale>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRunningDurationTotal</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varRunningVolumeTotal</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>varLastSegmentEndDateTime</name>
        <dataType>DateTime</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rSegment</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>
    <variables>
        <name>colFlowSegments</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>
    <variables>
        <name>colFinalFlowRequests</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>
    <variables>
        <name>varWaterOrderId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rWaterOrder</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Water_Order__c</objectType>
    </variables>

    <choices>
        <name>ChoiceAddAnother</name>
        <choiceText>Add Another Segment</choiceText>
        <dataType>String</dataType>
        <value><stringValue>Add Another Segment</stringValue></value>
    </choices>
    <choices>
        <name>ChoiceReviewOrder</name>
        <choiceText>Review Order</choiceText>
        <dataType>String</dataType>
        <value><stringValue>Review Order</stringValue></value>
    </choices>

    <formulas>
        <name>frmSegmentTimingValid</name>
        <dataType>Boolean</dataType>
        <expression>(({!varSegEndDateTime} &gt; {!varSegStartDateTime}) &amp;&amp; ((({!varTotalSegments} = 0) &amp;&amp; ({!varSegStartDateTime} &gt; {!$Flow.CurrentDateTime})) || (({!varTotalSegments} &gt; 0) &amp;&amp; ({!varSegStartDateTime} &gt; {!varLastSegmentEndDateTime}))))</expression>
    </formulas>
    <formulas>
        <name>frmSegmentFlowRateValid</name>
        <dataType>Boolean</dataType>
        <expression>{!varSegFlowRate} &gt;= {!rSelectedOutlet.Min_Flow_Rate__c} &amp;&amp; {!varSegFlowRate} &lt;= {!rSelectedOutlet.Max_Flow_Rate__c}</expression>
    </formulas>
    <formulas>
        <name>frmSegmentDurationEstimate</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <expression>ROUND(({!varSegEndDateTime} - {!varSegStartDateTime}) * 24, 2)</expression>
    </formulas>
    <formulas>
        <name>frmSegmentVolumeEstimate</name>
        <dataType>Number</dataType>
        <scale>2</scale>
        <expression>ROUND({!varSegFlowRate} * ROUND(({!varSegEndDateTime} - {!varSegStartDateTime}) * 24, 2), 2)</expression>
    </formulas>

    <recordChoiceSets>
        <name>ChoiceSet_EligibleOutlets</name>
        <dataType>String</dataType>
        <displayField>Name</displayField>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Active</stringValue></value>
        </filters>
        <filters>
            <field>DMS_Sync_Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Synced</stringValue></value>
        </filters>
        <limit>200</limit>
        <object>Outlet__c</object>
        <sortField>Name</sortField>
        <sortOrder>Asc</sortOrder>
    </recordChoiceSets>

    <recordLookups>
        <name>GET_AccountAccess</name>
        <label>GET_AccountAccess</label>
        <locationX>100</locationX>
        <locationY>50</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>SUB_UserAccessCheck_Call</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>PersonAccount__c</field>
            <operator>EqualTo</operator>
            <value><elementReference>$User.AccountId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account_Access__c</object>
        <outputReference>rRunningUserAccess</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Create_Water_Orders__c</queriedFields>
        <queriedFields>Access_Expiry__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <subflows>
        <name>SUB_UserAccessCheck_Call</name>
        <label>SUB_UserAccessCheck_Call</label>
        <locationX>100</locationX>
        <locationY>150</locationY>
        <connector>
            <targetReference>GET_EligibleOutlets</targetReference>
        </connector>
        <flowName>SUB_UserAccessCheck</flowName>
        <inputAssignments>
            <name>varPermissionValue</name>
            <value><elementReference>rRunningUserAccess.Create_Water_Orders__c</elementReference></value>
        </inputAssignments>
        <inputAssignments>
            <name>varAccessExpiry</name>
            <value><elementReference>rRunningUserAccess.Access_Expiry__c</elementReference></value>
        </inputAssignments>
    </subflows>

    <recordLookups>
        <name>GET_EligibleOutlets</name>
        <label>GET_EligibleOutlets</label>
        <locationX>100</locationX>
        <locationY>250</locationY>
        <assignNullValuesIfNoRecordsFound>true</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>DEC_OutletsAvailable</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Active</stringValue></value>
        </filters>
        <filters>
            <field>DMS_Sync_Status__c</field>
            <operator>EqualTo</operator>
            <value><stringValue>Synced</stringValue></value>
        </filters>
        <getFirstRecordOnly>false</getFirstRecordOnly>
        <object>Outlet__c</object>
        <outputReference>colEligibleOutlets</outputReference>
        <queriedFields>Id</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <decisions>
        <name>DEC_OutletsAvailable</name>
        <label>DEC_OutletsAvailable</label>
        <locationX>100</locationX>
        <locationY>350</locationY>
        <defaultConnector>
            <targetReference>SCR_SelectOutlet</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Has Outlets</defaultConnectorLabel>
        <rules>
            <name>NoOutlets</name>
            <label>NoOutlets</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>colEligibleOutlets</leftValueReference>
                <operator>IsNull</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>SCR_NoOutlets</targetReference>
            </connector>
        </rules>
    </decisions>

    <screens>
        <name>SCR_NoOutlets</name>
        <label>SCR_NoOutlets</label>
        <locationX>300</locationX>
        <locationY>450</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtNoOutlets</name>
            <fieldText>&lt;p&gt;No active, synchronised outlets are available for your account. Contact Murray Irrigation.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <screens>
        <name>SCR_SelectOutlet</name>
        <label>SCR_SelectOutlet</label>
        <locationX>100</locationX>
        <locationY>450</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>GET_SelectedOutlet</targetReference>
        </connector>
        <fields>
            <name>SelectOutletChoice</name>
            <choiceReferences>ChoiceSet_EligibleOutlets</choiceReferences>
            <dataType>String</dataType>
            <fieldText>Select Outlet</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <recordLookups>
        <name>GET_SelectedOutlet</name>
        <label>GET_SelectedOutlet</label>
        <locationX>100</locationX>
        <locationY>550</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>ASN_SetDerivedAccount</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value><elementReference>SelectOutletChoice</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Outlet__c</object>
        <outputReference>rSelectedOutlet</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Account__c</queriedFields>
        <queriedFields>Min_Flow_Rate__c</queriedFields>
        <queriedFields>Max_Flow_Rate__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <assignments>
        <name>ASN_SetDerivedAccount</name>
        <label>ASN_SetDerivedAccount</label>
        <locationX>100</locationX>
        <locationY>650</locationY>
        <connector>
            <targetReference>GET_DerivedWaterAccount</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>varDerivedWaterAccountId</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>rSelectedOutlet.Account__c</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordLookups>
        <name>GET_DerivedWaterAccount</name>
        <label>GET_DerivedWaterAccount</label>
        <locationX>100</locationX>
        <locationY>750</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>ASN_SetCurrentBalance</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value><elementReference>varDerivedWaterAccountId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account</object>
        <outputReference>rDerivedWaterAccount</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Name</queriedFields>
        <queriedFields>Available_Water_Allocation__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <assignments>
        <name>ASN_SetCurrentBalance</name>
        <label>ASN_SetCurrentBalance</label>
        <locationX>100</locationX>
        <locationY>850</locationY>
        <connector>
            <targetReference>SCR_SelectCropUsage</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>varCurrentWaterBalance</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>rDerivedWaterAccount.Available_Water_Allocation__c</elementReference></value>
        </assignmentItems>
    </assignments>

    <screens>
        <name>SCR_SelectCropUsage</name>
        <label>SCR_SelectCropUsage</label>
        <locationX>100</locationX>
        <locationY>950</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>SCR_DefineSegment</targetReference>
        </connector>
        <fields>
            <name>txtAccountAndBalance</name>
            <fieldText>&lt;p&gt;Water Account: {!rDerivedWaterAccount.Name}&lt;br/&gt;Available Balance (ML): {!varCurrentWaterBalance}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varCropUsage</name>
            <dataType>String</dataType>
            <fieldText>Crop Usage (optional, applies to the whole order)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>false</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <screens>
        <name>SCR_DefineSegment</name>
        <label>SCR_DefineSegment</label>
        <locationX>100</locationX>
        <locationY>1050</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>DEC_SegmentValid</targetReference>
        </connector>
        <fields>
            <name>txtRunningTotals</name>
            <fieldText>&lt;p&gt;Segments added so far: {!varTotalSegments}&lt;br/&gt;Running Duration Total (hrs): {!varRunningDurationTotal}&lt;br/&gt;Running Volume Total (ML): {!varRunningVolumeTotal}&lt;/p&gt;&lt;p&gt;Flow rate must be between {!rSelectedOutlet.Min_Flow_Rate__c} and {!rSelectedOutlet.Max_Flow_Rate__c} ML/hr. The first segment must start in the future; later segments must start after the previous segment ends.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varSegFlowRate</name>
            <dataType>Number</dataType>
            <fieldText>Segment Flow Rate (ML/hr)</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
            <scale>2</scale>
        </fields>
        <fields>
            <name>varSegStartDateTime</name>
            <dataType>DateTime</dataType>
            <fieldText>Segment Start Date &amp; Time</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>varSegEndDateTime</name>
            <dataType>DateTime</dataType>
            <fieldText>Segment End Date &amp; Time</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <fields>
            <name>txtSegmentEstimates</name>
            <fieldText>&lt;p&gt;Estimated Duration (hrs): {!frmSegmentDurationEstimate}&lt;br/&gt;Estimated Volume (ML): {!frmSegmentVolumeEstimate}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varSegmentAction</name>
            <choiceReferences>ChoiceAddAnother</choiceReferences>
            <choiceReferences>ChoiceReviewOrder</choiceReferences>
            <dataType>String</dataType>
            <fieldText>What would you like to do next?</fieldText>
            <fieldType>RadioButtons</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <decisions>
        <name>DEC_SegmentValid</name>
        <label>DEC_SegmentValid</label>
        <locationX>100</locationX>
        <locationY>1150</locationY>
        <defaultConnector>
            <targetReference>SCR_DefineSegment</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Invalid</defaultConnectorLabel>
        <rules>
            <name>Valid</name>
            <label>Valid</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>frmSegmentTimingValid</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <conditions>
                <leftValueReference>frmSegmentFlowRateValid</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>ASN_AddSegmentToCollection</targetReference>
            </connector>
        </rules>
    </decisions>

    <assignments>
        <name>ASN_AddSegmentToCollection</name>
        <label>ASN_AddSegmentToCollection</label>
        <locationX>100</locationX>
        <locationY>1250</locationY>
        <connector>
            <targetReference>DEC_AddAnotherSegment</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>rSegment.Flow_Rate__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varSegFlowRate</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rSegment.Start_Time__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varSegStartDateTime</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rSegment.End_Time__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varSegEndDateTime</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>colFlowSegments</assignToReference>
            <operator>Add</operator>
            <value><elementReference>rSegment</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varLastSegmentEndDateTime</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varSegEndDateTime</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varTotalSegments</assignToReference>
            <operator>Add</operator>
            <value><numberValue>1</numberValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRunningDurationTotal</assignToReference>
            <operator>Add</operator>
            <value><elementReference>frmSegmentDurationEstimate</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>varRunningVolumeTotal</assignToReference>
            <operator>Add</operator>
            <value><elementReference>frmSegmentVolumeEstimate</elementReference></value>
        </assignmentItems>
    </assignments>

    <decisions>
        <name>DEC_AddAnotherSegment</name>
        <label>DEC_AddAnotherSegment</label>
        <locationX>100</locationX>
        <locationY>1350</locationY>
        <defaultConnector>
            <targetReference>SCR_ReviewAndConfirm</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Review Order</defaultConnectorLabel>
        <rules>
            <name>AddAnother</name>
            <label>AddAnother</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varSegmentAction</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><stringValue>Add Another Segment</stringValue></rightValue>
            </conditions>
            <connector>
                <targetReference>SCR_DefineSegment</targetReference>
            </connector>
        </rules>
    </decisions>

    <screens>
        <name>SCR_ReviewAndConfirm</name>
        <label>SCR_ReviewAndConfirm</label>
        <locationX>100</locationX>
        <locationY>1450</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>DEC_Confirmed</targetReference>
        </connector>
        <fields>
            <name>txtReviewSummary</name>
            <fieldText>&lt;p&gt;Outlet: {!rSelectedOutlet.Id}&lt;br/&gt;Water Account: {!rDerivedWaterAccount.Name}&lt;br/&gt;Crop Usage: {!varCropUsage}&lt;br/&gt;Total Segments: {!varTotalSegments}&lt;br/&gt;Total Duration (hrs): {!varRunningDurationTotal}&lt;br/&gt;Total Volume (ML): {!varRunningVolumeTotal}&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varConfirmed</name>
            <dataType>Boolean</dataType>
            <fieldText>I confirm the details above are correct</fieldText>
            <fieldType>InputField</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <decisions>
        <name>DEC_Confirmed</name>
        <label>DEC_Confirmed</label>
        <locationX>100</locationX>
        <locationY>1550</locationY>
        <defaultConnector>
            <targetReference>SCR_ReviewAndConfirm</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Not Confirmed</defaultConnectorLabel>
        <rules>
            <name>ConfirmedYes</name>
            <label>ConfirmedYes</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>varConfirmed</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><booleanValue>true</booleanValue></rightValue>
            </conditions>
            <connector>
                <targetReference>ASN_InitWaterOrder</targetReference>
            </connector>
        </rules>
    </decisions>

    <assignments>
        <name>ASN_InitWaterOrder</name>
        <label>ASN_InitWaterOrder</label>
        <locationX>100</locationX>
        <locationY>1650</locationY>
        <connector>
            <targetReference>CRT_WaterOrder</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>rWaterOrder.Water_Account__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varDerivedWaterAccountId</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Draft</stringValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Crop_Usage__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varCropUsage</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordCreates>
        <name>CRT_WaterOrder</name>
        <label>CRT_WaterOrder</label>
        <locationX>100</locationX>
        <locationY>1750</locationY>
        <connector>
            <targetReference>LOOP_BuildFlowRequests</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <assignRecordIdToReference>varWaterOrderId</assignRecordIdToReference>
        <inputReference>rWaterOrder</inputReference>
    </recordCreates>

    <loops>
        <name>LOOP_BuildFlowRequests</name>
        <label>LOOP_BuildFlowRequests</label>
        <locationX>100</locationX>
        <locationY>1850</locationY>
        <collectionReference>colFlowSegments</collectionReference>
        <iterationOrder>Asc</iterationOrder>
        <nextValueConnector>
            <targetReference>ASN_FinalizeSegment</targetReference>
        </nextValueConnector>
        <noMoreValuesConnector>
            <targetReference>CRT_FlowRequestsBulk</targetReference>
        </noMoreValuesConnector>
    </loops>

    <assignments>
        <name>ASN_FinalizeSegment</name>
        <label>ASN_FinalizeSegment</label>
        <locationX>250</locationX>
        <locationY>1950</locationY>
        <connector>
            <targetReference>LOOP_BuildFlowRequests</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>LOOP_BuildFlowRequests.Water_Order__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varWaterOrderId</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>LOOP_BuildFlowRequests.Outlet__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>SelectOutletChoice</elementReference></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>LOOP_BuildFlowRequests.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Draft</stringValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>colFinalFlowRequests</assignToReference>
            <operator>Add</operator>
            <value><elementReference>LOOP_BuildFlowRequests</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordCreates>
        <name>CRT_FlowRequestsBulk</name>
        <label>CRT_FlowRequestsBulk</label>
        <locationX>100</locationX>
        <locationY>2050</locationY>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <inputReference>colFinalFlowRequests</inputReference>
    </recordCreates>

    <screens>
        <name>SCR_SaveFailed</name>
        <label>SCR_SaveFailed</label>
        <locationX>350</locationX>
        <locationY>1950</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtSaveFailed</name>
            <fieldText>&lt;p&gt;The order could not be created. Please try again, or contact Murray Irrigation if the problem persists.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>
</Flow>
```

`LOOP_BuildFlowRequests` is referenced directly as the current-item record inside `ASN_FinalizeSegment` (`LOOP_BuildFlowRequests.Water_Order__c`, etc.) — Flow loops don't declare a separate loop variable, the loop element's own name is the current-item reference, same as `SUB_UserAccessCheck`'s subflow pattern isn't — don't confuse the two; this one is specific to `<loops>` elements.

- [ ] **Step 2: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded. The segment-timing formula (`frmSegmentTimingValid`) and the two-stage record-create-then-bulk-finalize loop are the parts most likely to need a second pass — fix per the deploy error and redeploy.

- [ ] **Step 3: Manually verify against the QA scenarios**

In Setup → Flow → `Create Multiflow Water Order` → Debug (or via the wired page once Step 5 is done):
  - Happy path — 2 segments: `Water_Order__c` + 2 Draft `Flow_Request__c` created
  - Happy path — 3 segments with Crop Usage: `Crop_Usage__c` set only on `Water_Order__c`, never on any `Flow_Request__c`
  - First segment start in the past → `DEC_SegmentValid` loops back to `SCR_DefineSegment`
  - Second segment start before first segment's end (overlap) → same, blocked
  - Selecting `Add Another Segment` returns to `SCR_DefineSegment`; `Review Order` proceeds to `SCR_ReviewAndConfirm`
  - `Duration__c`/`Volume_ML__c` on created records are formula-populated only

- [ ] **Step 4: Write the milCreateMultiflowWaterOrderHost LWC**

Same pattern as Task 7's host component, different flow API name.

```javascript
// force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/milCreateMultiflowWaterOrderHost.js
import { LightningElement } from 'lwc';

const FLOW_API_NAME = 'FLO_CreateMultiflowWaterOrder';
const REDIRECT_URL = '/water-orders';

export default class MilCreateMultiflowWaterOrderHost extends LightningElement {
    flowApiName = FLOW_API_NAME;

    handleStatusChange(event) {
        if (event.detail.status === 'FINISHED') {
            window.location.href = REDIRECT_URL;
        }
    }
}
```

```html
<!-- force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/milCreateMultiflowWaterOrderHost.html -->
<template>
    <div class="fh-page">
        <lightning-flow flow-api-name={flowApiName} onstatuschange={handleStatusChange}></lightning-flow>
    </div>
</template>
```

```css
/* force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/milCreateMultiflowWaterOrderHost.css */
.fh-page {
    max-width: 720px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
}
```

```xml
<!-- force-app/main/default/lwc/milCreateMultiflowWaterOrderHost/milCreateMultiflowWaterOrderHost.js-meta.xml -->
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

- [ ] **Step 5: Deploy the LWC**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milCreateMultiflowWaterOrderHost \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Write the DXP route + view for /create-multiflow-water-order**

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Multiflow_Water_Order__c/_meta.json
{
  "apiName" : "Create_Multiflow_Water_Order__c",
  "type" : "sfdc_cms__route",
  "path" : "routes"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Multiflow_Water_Order__c/content.json
{
  "type" : "sfdc_cms__route",
  "title" : "Create Multiflow Water Order",
  "contentBody" : {
    "activeViewId" : "create_multiflow_water_order",
    "configurationTags" : [ ],
    "pageAccess" : "RequiresLogin",
    "routeType" : "custom-create-multiflow-water-order",
    "urlPrefix" : "create-multiflow-water-order"
  },
  "urlName" : "create-multiflow-water-order"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_multiflow_water_order/_meta.json
{
  "apiName": "create_multiflow_water_order",
  "type": "sfdc_cms__view",
  "path": "views"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_multiflow_water_order/content.json
{
  "type": "sfdc_cms__view",
  "title": "Create Multiflow Water Order",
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
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"7a1e2c10-2222-4aaa-8aaa-200000000001\", \"columns\": [{\"UUID\": \"7a1e2c10-2222-4aaa-8aaa-200000000002\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milCreateMultiflowWaterOrderHost",
                      "id": "7a1e2c10-2222-4aaa-8aaa-200000000003",
                      "type": "component"
                    }
                  ],
                  "id": "7a1e2c10-2222-4aaa-8aaa-200000000004",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "7a1e2c10-2222-4aaa-8aaa-200000000005",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-2222-4aaa-8aaa-200000000006",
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
                "pageTitle": "Create Multiflow Water Order",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "7a1e2c10-2222-4aaa-8aaa-200000000007",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-2222-4aaa-8aaa-200000000008",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "7a1e2c10-2222-4aaa-8aaa-200000000009",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-create-multiflow-water-order"
  },
  "urlName": "create-multiflow-water-order"
}
```

- [ ] **Step 7: Deploy and publish**

```bash
sf project deploy start \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Multiflow_Water_Order__c \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_multiflow_water_order \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```
Expected: Succeeded. Navigate to `/create-multiflow-water-order` — the flow renders inline.

- [ ] **Step 8: Commit**

```bash
git add force-app/main/default/flows/FLO_CreateMultiflowWaterOrder.flow-meta.xml \
        force-app/main/default/lwc/milCreateMultiflowWaterOrderHost \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Create_Multiflow_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/create_multiflow_water_order
git commit -m "feat(water-orders): add FLO_CreateMultiflowWaterOrder flow + /create-multiflow-water-order page"
```

---

## Task 9: FLO_CancelWaterOrder Screen Flow + Wire Cancel Button

**Files:**
- Create: `force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml`
- Create: `force-app/main/default/lwc/milCancelWaterOrderHost/` (`.js`, `.html`, `.css`, `.js-meta.xml`)
- Create: DXP route + view under `Portal1`: `Cancel_Water_Order__c`/`cancel_water_order` (hand-authored)

**Interfaces:**
- Consumes: `SUB_UserAccessCheck` subflow (Task 6); the flow reads `recordId` from the page URL's `id` parameter (the same `?id=` pattern `milWexOrderDetail` uses to navigate here)
- Produces: sets the target `Water_Order__c` and all its `Flow_Request__c` children to `Cancelled`; ends by returning the user to `/water-orders`

**One more simplification beyond the two flagged in Task 7:** the confirmation screen tells the user their order's segments will all be cancelled together, but doesn't enumerate each one in a table (same `flowruntime:dataTable` risk called out in the Architecture section) — this also removes the need to count segments at all, since the message doesn't depend on the count.

- [ ] **Step 1: Write the flow metadata**

```xml
<!-- force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <environments>Default</environments>
    <interviewLabel>Cancel Water Order {!$Flow.CurrentDateTime}</interviewLabel>
    <label>Cancel Water Order</label>
    <processType>Flow</processType>
    <status>Active</status>
    <start>
        <locationX>50</locationX>
        <locationY>50</locationY>
        <connector>
            <targetReference>GET_AccountAccess</targetReference>
        </connector>
    </start>

    <variables>
        <name>recordId</name>
        <dataType>String</dataType>
        <isCollection>false</isCollection>
        <isInput>true</isInput>
        <isOutput>false</isOutput>
    </variables>
    <variables>
        <name>rRunningUserAccess</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Account_Access__c</objectType>
    </variables>
    <variables>
        <name>rWaterOrder</name>
        <dataType>SObject</dataType>
        <isCollection>false</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Water_Order__c</objectType>
    </variables>
    <variables>
        <name>colFlowRequests</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>
    <variables>
        <name>colUpdatedFlowRequests</name>
        <dataType>SObject</dataType>
        <isCollection>true</isCollection>
        <isInput>false</isInput>
        <isOutput>false</isOutput>
        <objectType>Flow_Request__c</objectType>
    </variables>

    <recordLookups>
        <name>GET_AccountAccess</name>
        <label>GET_AccountAccess</label>
        <locationX>100</locationX>
        <locationY>50</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>SUB_UserAccessCheck_Call</targetReference>
        </connector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>PersonAccount__c</field>
            <operator>EqualTo</operator>
            <value><elementReference>$User.AccountId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Account_Access__c</object>
        <outputReference>rRunningUserAccess</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Create_Water_Orders__c</queriedFields>
        <queriedFields>Access_Expiry__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <subflows>
        <name>SUB_UserAccessCheck_Call</name>
        <label>SUB_UserAccessCheck_Call</label>
        <locationX>100</locationX>
        <locationY>150</locationY>
        <connector>
            <targetReference>GET_WaterOrder</targetReference>
        </connector>
        <flowName>SUB_UserAccessCheck</flowName>
        <inputAssignments>
            <name>varPermissionValue</name>
            <value><elementReference>rRunningUserAccess.Create_Water_Orders__c</elementReference></value>
        </inputAssignments>
        <inputAssignments>
            <name>varAccessExpiry</name>
            <value><elementReference>rRunningUserAccess.Access_Expiry__c</elementReference></value>
        </inputAssignments>
    </subflows>

    <recordLookups>
        <name>GET_WaterOrder</name>
        <label>GET_WaterOrder</label>
        <locationX>100</locationX>
        <locationY>250</locationY>
        <assignNullValuesIfNoRecordsFound>false</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>DEC_StatusEligible</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_Error</targetReference>
        </faultConnector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Id</field>
            <operator>EqualTo</operator>
            <value><elementReference>recordId</elementReference></value>
        </filters>
        <getFirstRecordOnly>true</getFirstRecordOnly>
        <object>Water_Order__c</object>
        <outputReference>rWaterOrder</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Name</queriedFields>
        <queriedFields>Water_Account__c</queriedFields>
        <queriedFields>Status__c</queriedFields>
        <queriedFields>Total_Volume_Requested_ML__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <decisions>
        <name>DEC_StatusEligible</name>
        <label>DEC_StatusEligible</label>
        <locationX>100</locationX>
        <locationY>350</locationY>
        <defaultConnector>
            <targetReference>SCR_NotEligible</targetReference>
        </defaultConnector>
        <defaultConnectorLabel>Not Eligible</defaultConnectorLabel>
        <rules>
            <name>Eligible</name>
            <label>Eligible</label>
            <conditionLogic>and</conditionLogic>
            <conditions>
                <leftValueReference>rWaterOrder.Status__c</leftValueReference>
                <operator>EqualTo</operator>
                <rightValue><stringValue>Draft</stringValue></rightValue>
            </conditions>
            <connector>
                <targetReference>GET_FlowRequests</targetReference>
            </connector>
        </rules>
    </decisions>

    <screens>
        <name>SCR_NotEligible</name>
        <label>SCR_NotEligible</label>
        <locationX>300</locationX>
        <locationY>450</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtNotEligible</name>
            <fieldText>&lt;p&gt;This order cannot be cancelled. Current status: {!rWaterOrder.Status__c}.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <recordLookups>
        <name>GET_FlowRequests</name>
        <label>GET_FlowRequests</label>
        <locationX>100</locationX>
        <locationY>450</locationY>
        <assignNullValuesIfNoRecordsFound>true</assignNullValuesIfNoRecordsFound>
        <connector>
            <targetReference>SCR_ConfirmCancelOrder</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_Error</targetReference>
        </faultConnector>
        <filterLogic>and</filterLogic>
        <filters>
            <field>Water_Order__c</field>
            <operator>EqualTo</operator>
            <value><elementReference>recordId</elementReference></value>
        </filters>
        <getFirstRecordOnly>false</getFirstRecordOnly>
        <object>Flow_Request__c</object>
        <outputReference>colFlowRequests</outputReference>
        <queriedFields>Id</queriedFields>
        <queriedFields>Status__c</queriedFields>
        <storeOutputAutomatically>false</storeOutputAutomatically>
    </recordLookups>

    <screens>
        <name>SCR_ConfirmCancelOrder</name>
        <label>SCR_ConfirmCancelOrder</label>
        <locationX>100</locationX>
        <locationY>550</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <connector>
            <targetReference>ASN_SetWaterOrderCancelled</targetReference>
        </connector>
        <fields>
            <name>txtOrderSummary</name>
            <fieldText>&lt;p&gt;Water Order: {!rWaterOrder.Name}&lt;br/&gt;Status: {!rWaterOrder.Status__c}&lt;br/&gt;Total Volume Requested (ML): {!rWaterOrder.Total_Volume_Requested_ML__c}&lt;/p&gt;&lt;p&gt;Cancelling this order will also cancel all of its delivery segments (Flow Requests).&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <fields>
            <name>varCancellationReason</name>
            <dataType>String</dataType>
            <fieldText>Cancellation Reason (required, max 1000 characters)</fieldText>
            <fieldType>LargeTextArea</fieldType>
            <isRequired>true</isRequired>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <assignments>
        <name>ASN_SetWaterOrderCancelled</name>
        <label>ASN_SetWaterOrderCancelled</label>
        <locationX>100</locationX>
        <locationY>650</locationY>
        <connector>
            <targetReference>UPD_WaterOrder</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>rWaterOrder.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Cancelled</stringValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>rWaterOrder.Cancellation_Reason__c</assignToReference>
            <operator>Assign</operator>
            <value><elementReference>varCancellationReason</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordUpdates>
        <name>UPD_WaterOrder</name>
        <label>UPD_WaterOrder</label>
        <locationX>100</locationX>
        <locationY>750</locationY>
        <connector>
            <targetReference>LOOP_MarkFlowRequestsCancelled</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <inputReference>rWaterOrder</inputReference>
    </recordUpdates>

    <loops>
        <name>LOOP_MarkFlowRequestsCancelled</name>
        <label>LOOP_MarkFlowRequestsCancelled</label>
        <locationX>100</locationX>
        <locationY>850</locationY>
        <collectionReference>colFlowRequests</collectionReference>
        <iterationOrder>Asc</iterationOrder>
        <nextValueConnector>
            <targetReference>ASN_SetFRCancelled</targetReference>
        </nextValueConnector>
        <noMoreValuesConnector>
            <targetReference>UPD_FlowRequests</targetReference>
        </noMoreValuesConnector>
    </loops>

    <assignments>
        <name>ASN_SetFRCancelled</name>
        <label>ASN_SetFRCancelled</label>
        <locationX>250</locationX>
        <locationY>950</locationY>
        <connector>
            <targetReference>LOOP_MarkFlowRequestsCancelled</targetReference>
        </connector>
        <assignmentItems>
            <assignToReference>LOOP_MarkFlowRequestsCancelled.Status__c</assignToReference>
            <operator>Assign</operator>
            <value><stringValue>Cancelled</stringValue></value>
        </assignmentItems>
        <assignmentItems>
            <assignToReference>colUpdatedFlowRequests</assignToReference>
            <operator>Add</operator>
            <value><elementReference>LOOP_MarkFlowRequestsCancelled</elementReference></value>
        </assignmentItems>
    </assignments>

    <recordUpdates>
        <name>UPD_FlowRequests</name>
        <label>UPD_FlowRequests</label>
        <locationX>100</locationX>
        <locationY>1050</locationY>
        <connector>
            <targetReference>SCR_CancellationComplete</targetReference>
        </connector>
        <faultConnector>
            <targetReference>SCR_SaveFailed</targetReference>
        </faultConnector>
        <inputReference>colUpdatedFlowRequests</inputReference>
    </recordUpdates>

    <screens>
        <name>SCR_CancellationComplete</name>
        <label>SCR_CancellationComplete</label>
        <locationX>100</locationX>
        <locationY>1150</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtCancellationComplete</name>
            <fieldText>&lt;p&gt;The Water Order has been cancelled.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <screens>
        <name>SCR_SaveFailed</name>
        <label>SCR_SaveFailed</label>
        <locationX>350</locationX>
        <locationY>900</locationY>
        <allowBack>false</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtSaveFailed</name>
            <fieldText>&lt;p&gt;The cancellation could not be completed. Please try again, or contact Murray Irrigation if the problem persists.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>

    <screens>
        <name>SCR_Error</name>
        <label>SCR_Error</label>
        <locationX>500</locationX>
        <locationY>250</locationY>
        <allowBack>true</allowBack>
        <allowFinish>true</allowFinish>
        <allowPause>false</allowPause>
        <fields>
            <name>txtError</name>
            <fieldText>&lt;p&gt;The Water Order could not be retrieved. Please try again.&lt;/p&gt;</fieldText>
            <fieldType>DisplayText</fieldType>
        </fields>
        <showFooter>true</showFooter>
        <showHeader>true</showHeader>
    </screens>
</Flow>
```

Note the `UPD_WaterOrder` → `UPD_FlowRequests` fault distinction the design doc calls for is preserved here even though both route to the same `SCR_SaveFailed` screen: if `UPD_WaterOrder` faults, nothing changed (safe retry); if `UPD_FlowRequests` faults, the order already shows Cancelled while its Flow Requests don't — a genuine partial-save state. The screen doesn't distinguish the two in its message; if that distinction matters operationally, split `SCR_SaveFailed` into two screens with different text at implementation time — noting it here rather than silently dropping it.

- [ ] **Step 2: Deploy**

```bash
sf project deploy start \
  --source-dir force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded. The two-stage loop-then-bulk-update pattern (`LOOP_MarkFlowRequestsCancelled` → `UPD_FlowRequests`) is the same shape proven in Task 8's `LOOP_BuildFlowRequests` — if one deploys clean the other should too.

- [ ] **Step 3: Manually verify against the QA scenarios**

In Setup → Flow → `Cancel Water Order` → Debug (or via the wired page once Step 5 is done):
  - Happy path, single segment: order + its one Flow Request both move to Cancelled, reason stored
  - Happy path, Multiflow with 3 segments: all 3 Flow Requests cancelled along with the order
  - Blank Cancellation Reason: `LargeTextArea` required validation blocks progression
  - Order status `Submitted to DMS` or `Completed`: routes to `SCR_NotEligible`, no further action
  - Force a fault on `UPD_FlowRequests` after `UPD_WaterOrder` succeeds → order shows Cancelled, Flow Requests unchanged, `SCR_SaveFailed` shown

- [ ] **Step 4: Write the milCancelWaterOrderHost LWC**

Same pattern as the two Create host components, plus reading `recordId` from the URL — the same `CurrentPageReference.state.id` pattern already used in `milWexOrderDetail` (Task 3) — and passing it into the flow as an input variable.

```javascript
// force-app/main/default/lwc/milCancelWaterOrderHost/milCancelWaterOrderHost.js
import { LightningElement, wire } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';

const FLOW_API_NAME = 'FLO_CancelWaterOrder';
const REDIRECT_URL = '/water-orders';

export default class MilCancelWaterOrderHost extends LightningElement {
    flowApiName = FLOW_API_NAME;

    @wire(CurrentPageReference) pageRef;

    get inputVariables() {
        const recordId = this.pageRef?.state?.id;
        return recordId ? [{ name: 'recordId', type: 'String', value: recordId }] : [];
    }

    handleStatusChange(event) {
        if (event.detail.status === 'FINISHED') {
            window.location.href = REDIRECT_URL;
        }
    }
}
```

```html
<!-- force-app/main/default/lwc/milCancelWaterOrderHost/milCancelWaterOrderHost.html -->
<template>
    <div class="fh-page">
        <lightning-flow
            flow-api-name={flowApiName}
            onstatuschange={handleStatusChange}
            input-variables={inputVariables}>
        </lightning-flow>
    </div>
</template>
```

```css
/* force-app/main/default/lwc/milCancelWaterOrderHost/milCancelWaterOrderHost.css */
.fh-page {
    max-width: 720px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
}
```

```xml
<!-- force-app/main/default/lwc/milCancelWaterOrderHost/milCancelWaterOrderHost.js-meta.xml -->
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

- [ ] **Step 5: Deploy the LWC**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milCancelWaterOrderHost \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Write the DXP route + view for /cancel-water-order**

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Cancel_Water_Order__c/_meta.json
{
  "apiName" : "Cancel_Water_Order__c",
  "type" : "sfdc_cms__route",
  "path" : "routes"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Cancel_Water_Order__c/content.json
{
  "type" : "sfdc_cms__route",
  "title" : "Cancel Water Order",
  "contentBody" : {
    "activeViewId" : "cancel_water_order",
    "configurationTags" : [ ],
    "pageAccess" : "RequiresLogin",
    "routeType" : "custom-cancel-water-order",
    "urlPrefix" : "cancel-water-order"
  },
  "urlName" : "cancel-water-order"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/cancel_water_order/_meta.json
{
  "apiName": "cancel_water_order",
  "type": "sfdc_cms__view",
  "path": "views"
}
```

```json
// force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/cancel_water_order/content.json
{
  "type": "sfdc_cms__view",
  "title": "Cancel Water Order",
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
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"7a1e2c10-3333-4aaa-8aaa-300000000001\", \"columns\": [{\"UUID\": \"7a1e2c10-3333-4aaa-8aaa-300000000002\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [
                    {
                      "attributes": {},
                      "definition": "c:milCancelWaterOrderHost",
                      "id": "7a1e2c10-3333-4aaa-8aaa-300000000003",
                      "type": "component"
                    }
                  ],
                  "id": "7a1e2c10-3333-4aaa-8aaa-300000000004",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region"
                }
              ],
              "definition": "community_layout:section",
              "id": "7a1e2c10-3333-4aaa-8aaa-300000000005",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-3333-4aaa-8aaa-300000000006",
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
                "pageTitle": "Cancel Water Order",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "7a1e2c10-3333-4aaa-8aaa-300000000007",
              "type": "component"
            }
          ],
          "id": "7a1e2c10-3333-4aaa-8aaa-300000000008",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "7a1e2c10-3333-4aaa-8aaa-300000000009",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-cancel-water-order"
  },
  "urlName": "cancel-water-order"
}
```

- [ ] **Step 7: Deploy and publish**

```bash
sf project deploy start \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Cancel_Water_Order__c \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/cancel_water_order \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```
Expected: Succeeded.

- [ ] **Step 8: End-to-end manual check**
  - Navigate to `/order-detail?id=<a Draft order>` — confirm the "Cancel Water Order" button (built in Task 3) is visible only for Draft orders and navigates to `/cancel-water-order?id=<orderId>`
  - Confirm the flow receives the order Id (the confirmation screen shows the correct order Name/Status)
  - Complete the cancellation — confirm redirect to `/water-orders` and the order now shows `Cancelled`

- [ ] **Step 9: Commit**

```bash
git add force-app/main/default/flows/FLO_CancelWaterOrder.flow-meta.xml \
        force-app/main/default/lwc/milCancelWaterOrderHost \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__route/Cancel_Water_Order__c \
        force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/cancel_water_order
git commit -m "feat(water-orders): add FLO_CancelWaterOrder flow + /cancel-water-order page"
```
