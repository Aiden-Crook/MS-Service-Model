# Portal Account Access Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a Customer Account Owner view, grant, edit, and revoke portal access (`Account_Access__c`) for existing registered users under their company account, from a new screen in the portal.

**Architecture:** A new portal-facing Apex class (`WEXAccountAccessController`, `without sharing` + programmatic ownership checks on every method) backs a new LWC (`milWexAccessManagement`) wired into the already-scaffolded (currently empty) "User Access List" CMS page. A "Manage Access" button is added to the existing Water Account Detail page, visible only to owners.

**Tech Stack:** Salesforce SFDX (Apex, LWC), Experience Cloud (Digital Experience / LWR), deployed to the `MiL-Dev` org.

## Global Constraints

- Deploy target: `MiL-Dev` (default `sf` target org for this project — see [[mil-salesforce-orgs]]).
- `Customer_Account_Owner__c` must never be settable through any method in this plan — only MiL internal staff (via the existing, untouched `accountAccessManager` internal tool) can grant co-ownership.
- Every mutating/reading method re-verifies ownership server-side — never trust a client-supplied "I'm the owner" flag.
- CSS: every new/modified milWex* file starts with `@import 'c/milWexGlobalStyles';` and uses `var(--mil-*, <literal fallback>)` tokens, per [[mil-wex-global-css]] — never hardcode brand colors without a token+fallback pair.
- No Jest tests: this codebase has a `jest.config.js` but zero existing `.test.js` files for any LWC — follow that existing convention (Apex has real automated tests via `@isTest`; LWC correctness is verified by deploying and clicking through in the org).
- If `sf project deploy start` reports "Conflict" on any of these (brand-new) files, that would be unexpected — these paths don't exist in the org yet, so a conflict here means investigate before using `--ignore-conflicts` (see [[mil-salesforce-orgs]] for the general reconciliation approach).

---

### Task 1: `WEXAccountAccessController` — failing tests + compiling stub

**Files:**
- Create: `force-app/main/default/classes/WEXAccountAccessControllerTest.cls`
- Create: `force-app/main/default/classes/WEXAccountAccessControllerTest.cls-meta.xml`
- Create: `force-app/main/default/classes/WEXAccountAccessController.cls`
- Create: `force-app/main/default/classes/WEXAccountAccessController.cls-meta.xml`

**Interfaces:**
- Produces (used by Task 2's real implementation and by Task 3's LWC):
  - `isCustomerAccountOwner(Id landOrWaterAccountId): Boolean`
  - `getCompanyAccessList(Id landOrWaterAccountId): List<Account_Access__c>`
  - `getCompanyAccounts(Id landOrWaterAccountId): List<Map<String,String>>` (`{id, name}` per row)
  - `findPersonByEmail(Id landOrWaterAccountId, String email): Map<String,String>` (`{id, name}` or `null`)
  - `grantAccess(Id landOrWaterAccountId, Id targetPersonAccountId, Map<String,Boolean> flags, Date accessExpiry): void`
  - `updateAccessFlags(Id landOrWaterAccountId, Id recordId, Map<String,Boolean> flags, Date accessExpiry): void`
  - `revokeAccess(Id landOrWaterAccountId, Id recordId): void`

- [ ] **Step 1: Write the test class**

Create `force-app/main/default/classes/WEXAccountAccessControllerTest.cls`:

```apex
@isTest
private class WEXAccountAccessControllerTest {

    @TestSetup
    static void makeData() {
        Id personAccRtId = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('PersonAccount').getRecordTypeId();
        Id companyRtId   = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Company_Account').getRecordTypeId();
        Id landRtId      = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Land_Account').getRecordTypeId();
        Id waterRtId     = Schema.SObjectType.Account.getRecordTypeInfosByDeveloperName().get('Water_Only_Account').getRecordTypeId();
        Id aaLandRtId    = Schema.SObjectType.Account_Access__c.getRecordTypeInfosByDeveloperName().get('Land_Ownership').getRecordTypeId();
        Id aaWaterRtId   = Schema.SObjectType.Account_Access__c.getRecordTypeInfosByDeveloperName().get('Water_Account_Access').getRecordTypeId();

        Account companyAcc = new Account(Name = 'Smith Holdings Pty Ltd', RecordTypeId = companyRtId,
                                         ABN__c = '50110219460', ACN__c = '110219460');
        Account otherCompanyAcc = new Account(Name = 'Other Holdings Pty Ltd', RecordTypeId = companyRtId,
                                              ABN__c = '80000000001', ACN__c = '000000001');
        insert new List<Account>{ companyAcc, otherCompanyAcc };

        Account ownerPersonAcc = new Account(
            RecordTypeId = personAccRtId, FirstName = 'James', LastName = 'Smith',
            PersonEmail  = 'owner@mil-test.invalid'
        );
        Account nonOwnerPersonAcc = new Account(
            RecordTypeId = personAccRtId, FirstName = 'Nora', LastName = 'NonOwner',
            PersonEmail  = 'nonowner@mil-test.invalid'
        );
        Account existingAccessPersonAcc = new Account(
            RecordTypeId = personAccRtId, FirstName = 'Bob', LastName = 'Existing',
            PersonEmail  = 'bob.existing@mil-test.invalid'
        );
        Account targetPersonAcc = new Account(
            RecordTypeId = personAccRtId, FirstName = 'Jane', LastName = 'NewGrant',
            PersonEmail  = 'jane.newgrant@mil-test.invalid'
        );
        insert new List<Account>{ ownerPersonAcc, nonOwnerPersonAcc, existingAccessPersonAcc, targetPersonAcc };

        Map<Id, Account> people = new Map<Id, Account>([
            SELECT Id, PersonContactId FROM Account
            WHERE Id IN (:ownerPersonAcc.Id, :nonOwnerPersonAcc.Id)
        ]);

        Account landAcc = new Account(
            Name = 'Smith Land 00042', RecordTypeId = landRtId,
            LRNO__c = '00042', Status__c = 'Active'
        );
        Account otherLandAcc = new Account(
            Name = 'Other Land 99999', RecordTypeId = landRtId,
            LRNO__c = '99999', Status__c = 'Active'
        );
        Account waterAcc = new Account(
            Name = 'Smith Water 00042W', RecordTypeId = waterRtId, Status__c = 'Active'
        );
        insert new List<Account>{ landAcc, otherLandAcc, waterAcc };

        insert new List<Account_Access__c>{
            new Account_Access__c(
                RecordTypeId = aaLandRtId,
                PersonAccount__c = ownerPersonAcc.Id,
                Land_Account__c  = landAcc.Id,
                Account__c       = companyAcc.Id,
                Customer_Account_Owner__c = true,
                View_Cases__c = true
            ),
            new Account_Access__c(
                RecordTypeId = aaLandRtId,
                PersonAccount__c = existingAccessPersonAcc.Id,
                Land_Account__c  = landAcc.Id,
                Account__c       = companyAcc.Id,
                View_Cases__c = true
            ),
            new Account_Access__c(
                RecordTypeId = aaLandRtId,
                PersonAccount__c = nonOwnerPersonAcc.Id,
                Land_Account__c  = landAcc.Id,
                Account__c       = companyAcc.Id,
                Customer_Account_Owner__c = false
            ),
            new Account_Access__c(
                RecordTypeId = aaLandRtId,
                PersonAccount__c = nonOwnerPersonAcc.Id,
                Land_Account__c  = otherLandAcc.Id,
                Account__c       = otherCompanyAcc.Id,
                Customer_Account_Owner__c = true
            ),
            new Account_Access__c(
                RecordTypeId = aaWaterRtId,
                PersonAccount__c = nonOwnerPersonAcc.Id,
                Water_Account__c = waterAcc.Id,
                Account__c       = companyAcc.Id
            )
        };

        UserRole r;
        List<UserRole> roles = [SELECT Id FROM UserRole LIMIT 1];
        if (roles.isEmpty()) {
            r = new UserRole(Name = 'Test Role', DeveloperName = 'Test_Role_WAAC', RollupDescription = 'Test');
            insert r;
        } else {
            r = roles[0];
        }
        Profile portalProfile = [SELECT Id FROM Profile WHERE Name = 'Customer Community Login User' LIMIT 1];
        System.runAs(new User(Id = UserInfo.getUserId())) {
            update new User(Id = UserInfo.getUserId(), UserRoleId = r.Id);
            insert new User(
                Username = 'waac.owner@mil-test.invalid.test',
                Email = 'owner@mil-test.invalid',
                LastName = 'Smith', FirstName = 'James', Alias = 'jsmith2',
                TimeZoneSidKey = 'Australia/Sydney', LocaleSidKey = 'en_AU',
                EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US',
                ProfileId = portalProfile.Id,
                ContactId = people.get(ownerPersonAcc.Id).PersonContactId
            );
            insert new User(
                Username = 'waac.nonowner@mil-test.invalid.test',
                Email = 'nonowner@mil-test.invalid',
                LastName = 'NonOwner', FirstName = 'Nora', Alias = 'nnonown',
                TimeZoneSidKey = 'Australia/Sydney', LocaleSidKey = 'en_AU',
                EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US',
                ProfileId = portalProfile.Id,
                ContactId = people.get(nonOwnerPersonAcc.Id).PersonContactId
            );
        }
    }

    private static User ownerUser() {
        return [SELECT Id FROM User WHERE Username = 'waac.owner@mil-test.invalid.test' LIMIT 1];
    }
    private static User nonOwnerUser() {
        return [SELECT Id FROM User WHERE Username = 'waac.nonowner@mil-test.invalid.test' LIMIT 1];
    }
    private static Account landAccount() {
        return [SELECT Id FROM Account WHERE LRNO__c = '00042' LIMIT 1];
    }
    private static Account otherLandAccount() {
        return [SELECT Id FROM Account WHERE LRNO__c = '99999' LIMIT 1];
    }
    private static Account waterAccount() {
        return [SELECT Id FROM Account WHERE Name = 'Smith Water 00042W' LIMIT 1];
    }
    private static Account personByEmail(String email) {
        return [SELECT Id FROM Account WHERE PersonEmail = :email LIMIT 1];
    }
    private static Account_Access__c accessRow(Id personAccountId, Id landAccountId) {
        return [SELECT Id, Customer_Account_Owner__c, View_Cases__c, Create_Trades__c FROM Account_Access__c
                WHERE PersonAccount__c = :personAccountId AND Land_Account__c = :landAccountId LIMIT 1];
    }

    @isTest
    static void testIsCustomerAccountOwner_ownerReturnsTrue() {
        Account landAcc = landAccount();
        Test.startTest();
        Boolean result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.isCustomerAccountOwner(landAcc.Id);
        }
        Test.stopTest();
        System.assert(result, 'Owner should be recognized as Customer Account Owner');
    }

    @isTest
    static void testIsCustomerAccountOwner_nonOwnerReturnsFalse() {
        Account landAcc = landAccount();
        Test.startTest();
        Boolean result;
        System.runAs(nonOwnerUser()) {
            result = WEXAccountAccessController.isCustomerAccountOwner(landAcc.Id);
        }
        Test.stopTest();
        System.assert(!result, 'Non-owner should not be recognized as Customer Account Owner');
    }

    @isTest
    static void testGetCompanyAccessList_ownerSucceeds() {
        Account landAcc = landAccount();
        Test.startTest();
        List<Account_Access__c> result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.getCompanyAccessList(landAcc.Id);
        }
        Test.stopTest();
        System.assertEquals(4, result.size(), 'Owner should see all 4 access rows under the company (including the water-account row used by testGrantAccess_waterAccountSucceeds setup)');
    }

    @isTest
    static void testGetCompanyAccessList_nonOwnerThrows() {
        Account landAcc = landAccount();
        Boolean threw = false;
        Test.startTest();
        System.runAs(nonOwnerUser()) {
            try {
                WEXAccountAccessController.getCompanyAccessList(landAcc.Id);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Non-owner should be denied');
    }

    @isTest
    static void testGetCompanyAccounts_ownerSucceeds() {
        Account landAcc = landAccount();
        Account waterAcc = waterAccount();
        Test.startTest();
        List<Map<String, String>> result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.getCompanyAccounts(landAcc.Id);
        }
        Test.stopTest();
        System.assertEquals(2, result.size(), 'Should return both the land and water accounts under this company');
        Set<String> returnedIds = new Set<String>{ result[0].get('id'), result[1].get('id') };
        System.assert(returnedIds.contains(landAcc.Id), 'Should include the land account');
        System.assert(returnedIds.contains(waterAcc.Id), 'Should include the water account');
    }

    @isTest
    static void testFindPersonByEmail_found() {
        Account landAcc = landAccount();
        Account target = personByEmail('jane.newgrant@mil-test.invalid');
        Test.startTest();
        Map<String, String> result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.findPersonByEmail(landAcc.Id, 'jane.newgrant@mil-test.invalid');
        }
        Test.stopTest();
        System.assertNotEquals(null, result, 'Should find the person');
        System.assertEquals(target.Id, result.get('id'));
    }

    @isTest
    static void testFindPersonByEmail_notFound() {
        Account landAcc = landAccount();
        Test.startTest();
        Map<String, String> result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.findPersonByEmail(landAcc.Id, 'nobody@nowhere.invalid');
        }
        Test.stopTest();
        System.assertEquals(null, result, 'Should return null for unknown email');
    }

    @isTest
    static void testFindPersonByEmail_nonOwnerThrows() {
        Account landAcc = landAccount();
        Boolean threw = false;
        Test.startTest();
        System.runAs(nonOwnerUser()) {
            try {
                WEXAccountAccessController.findPersonByEmail(landAcc.Id, 'jane.newgrant@mil-test.invalid');
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Non-owner should be denied');
    }

    @isTest
    static void testGrantAccess_ownerSucceeds() {
        Account landAcc = landAccount();
        Account target = personByEmail('jane.newgrant@mil-test.invalid');
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.grantAccess(
                landAcc.Id, target.Id,
                new Map<String, Boolean>{ 'View_Cases__c' => true, 'View_Trades__c' => true },
                Date.today().addYears(1)
            );
        }
        Test.stopTest();
        Account_Access__c created = accessRow(target.Id, landAcc.Id);
        System.assertNotEquals(null, created.Id, 'Access record should be created');
        System.assertEquals(true, created.View_Cases__c);
        System.assertEquals(false, created.Customer_Account_Owner__c, 'New grant should never be an owner row');
    }

    @isTest
    static void testGrantAccess_waterAccountSucceeds() {
        Account waterAcc = waterAccount();
        Account target = personByEmail('jane.newgrant@mil-test.invalid');
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.grantAccess(
                waterAcc.Id, target.Id,
                new Map<String, Boolean>{ 'View_Water_Orders__c' => true },
                null
            );
        }
        Test.stopTest();
        Account_Access__c created = [
            SELECT Id, RecordType.DeveloperName, Water_Account__c, Land_Account__c, View_Water_Orders__c
            FROM Account_Access__c
            WHERE PersonAccount__c = :target.Id AND Water_Account__c = :waterAcc.Id LIMIT 1
        ];
        System.assertNotEquals(null, created.Id, 'Water account access record should be created');
        System.assertEquals('Water_Account_Access', created.RecordType.DeveloperName, 'Should use Water_Account_Access record type');
        System.assertEquals(null, created.Land_Account__c, 'Land_Account__c should not be set for a water grant');
        System.assertEquals(true, created.View_Water_Orders__c);
    }

    @isTest
    static void testGrantAccess_cannotSetOwnerFlag() {
        Account landAcc = landAccount();
        Account target = personByEmail('jane.newgrant@mil-test.invalid');
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.grantAccess(
                landAcc.Id, target.Id,
                new Map<String, Boolean>{ 'Customer_Account_Owner__c' => true, 'View_Cases__c' => true },
                null
            );
        }
        Test.stopTest();
        Account_Access__c created = accessRow(target.Id, landAcc.Id);
        System.assertEquals(false, created.Customer_Account_Owner__c, 'Customer_Account_Owner__c must never be settable via grantAccess');
    }

    @isTest
    static void testGrantAccess_duplicateBlocked() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Boolean threw = false;
        Test.startTest();
        System.runAs(ownerUser()) {
            try {
                WEXAccountAccessController.grantAccess(landAcc.Id, existing.Id, new Map<String, Boolean>(), null);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Granting access to someone who already has it should be blocked');
    }

    @isTest
    static void testGrantAccess_nonOwnerThrows() {
        Account landAcc = landAccount();
        Account target = personByEmail('jane.newgrant@mil-test.invalid');
        Boolean threw = false;
        Test.startTest();
        System.runAs(nonOwnerUser()) {
            try {
                WEXAccountAccessController.grantAccess(landAcc.Id, target.Id, new Map<String, Boolean>(), null);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Non-owner should be denied');
    }

    @isTest
    static void testUpdateAccessFlags_ownerSucceeds() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Account_Access__c row = accessRow(existing.Id, landAcc.Id);
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.updateAccessFlags(
                landAcc.Id, row.Id, new Map<String, Boolean>{ 'Create_Trades__c' => true }, null
            );
        }
        Test.stopTest();
        Account_Access__c updated = [SELECT Create_Trades__c FROM Account_Access__c WHERE Id = :row.Id];
        System.assertEquals(true, updated.Create_Trades__c);
    }

    @isTest
    static void testUpdateAccessFlags_cannotSetOwnerFlag() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Account_Access__c row = accessRow(existing.Id, landAcc.Id);
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.updateAccessFlags(
                landAcc.Id, row.Id, new Map<String, Boolean>{ 'Customer_Account_Owner__c' => true }, null
            );
        }
        Test.stopTest();
        Account_Access__c updated = [SELECT Customer_Account_Owner__c FROM Account_Access__c WHERE Id = :row.Id];
        System.assertEquals(false, updated.Customer_Account_Owner__c, 'Customer_Account_Owner__c must never be settable via updateAccessFlags');
    }

    @isTest
    static void testUpdateAccessFlags_crossCompanyBlocked() {
        Account landAcc = landAccount();
        Account nonOwner = personByEmail('nonowner@mil-test.invalid');
        Account otherLandAcc = otherLandAccount();
        Account_Access__c otherCompanyRow = [
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :nonOwner.Id AND Land_Account__c = :otherLandAcc.Id LIMIT 1
        ];
        Boolean threw = false;
        Test.startTest();
        System.runAs(ownerUser()) {
            try {
                WEXAccountAccessController.updateAccessFlags(
                    landAcc.Id, otherCompanyRow.Id, new Map<String, Boolean>{ 'View_Cases__c' => true }, null
                );
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Editing a record from a different company should be blocked');
    }

    @isTest
    static void testUpdateAccessFlags_nonOwnerThrows() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Account_Access__c row = accessRow(existing.Id, landAcc.Id);
        Boolean threw = false;
        Test.startTest();
        System.runAs(nonOwnerUser()) {
            try {
                WEXAccountAccessController.updateAccessFlags(
                    landAcc.Id, row.Id, new Map<String, Boolean>{ 'View_Cases__c' => true }, null
                );
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Non-owner should be denied');
    }

    @isTest
    static void testRevokeAccess_ownerSucceeds() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Account_Access__c row = accessRow(existing.Id, landAcc.Id);
        Test.startTest();
        System.runAs(ownerUser()) {
            WEXAccountAccessController.revokeAccess(landAcc.Id, row.Id);
        }
        Test.stopTest();
        System.assertEquals(0, [SELECT COUNT() FROM Account_Access__c WHERE Id = :row.Id]);
    }

    @isTest
    static void testRevokeAccess_ownerRowBlocked() {
        Account landAcc = landAccount();
        Account owner = personByEmail('owner@mil-test.invalid');
        Account_Access__c ownerRow = accessRow(owner.Id, landAcc.Id);
        Boolean threw = false;
        Test.startTest();
        System.runAs(ownerUser()) {
            try {
                WEXAccountAccessController.revokeAccess(landAcc.Id, ownerRow.Id);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Revoking an owner row should be blocked');
        System.assertEquals(1, [SELECT COUNT() FROM Account_Access__c WHERE Id = :ownerRow.Id]);
    }

    @isTest
    static void testRevokeAccess_crossCompanyBlocked() {
        Account landAcc = landAccount();
        Account nonOwner = personByEmail('nonowner@mil-test.invalid');
        Account otherLandAcc = otherLandAccount();
        Account_Access__c otherCompanyRow = [
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :nonOwner.Id AND Land_Account__c = :otherLandAcc.Id LIMIT 1
        ];
        Boolean threw = false;
        Test.startTest();
        System.runAs(ownerUser()) {
            try {
                WEXAccountAccessController.revokeAccess(landAcc.Id, otherCompanyRow.Id);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Revoking a record from a different company should be blocked');
    }

    @isTest
    static void testRevokeAccess_nonOwnerThrows() {
        Account landAcc = landAccount();
        Account existing = personByEmail('bob.existing@mil-test.invalid');
        Account_Access__c row = accessRow(existing.Id, landAcc.Id);
        Boolean threw = false;
        Test.startTest();
        System.runAs(nonOwnerUser()) {
            try {
                WEXAccountAccessController.revokeAccess(landAcc.Id, row.Id);
            } catch (AuraHandledException e) {
                threw = true;
            }
        }
        Test.stopTest();
        System.assert(threw, 'Non-owner should be denied');
    }
}
```

- [ ] **Step 2: Write the test class metadata**

Create `force-app/main/default/classes/WEXAccountAccessControllerTest.cls-meta.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 3: Write a compiling stub implementation**

Create `force-app/main/default/classes/WEXAccountAccessController.cls`:

```apex
public without sharing class WEXAccountAccessController {

    @AuraEnabled(cacheable=true)
    public static Boolean isCustomerAccountOwner(Id landOrWaterAccountId) {
        return false;
    }

    @AuraEnabled(cacheable=true)
    public static List<Account_Access__c> getCompanyAccessList(Id landOrWaterAccountId) {
        return new List<Account_Access__c>();
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getCompanyAccounts(Id landOrWaterAccountId) {
        return new List<Map<String, String>>();
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, String> findPersonByEmail(Id landOrWaterAccountId, String email) {
        return null;
    }

    @AuraEnabled
    public static void grantAccess(
        Id landOrWaterAccountId, Id targetPersonAccountId,
        Map<String, Boolean> flags, Date accessExpiry
    ) {}

    @AuraEnabled
    public static void updateAccessFlags(
        Id landOrWaterAccountId, Id recordId, Map<String, Boolean> flags, Date accessExpiry
    ) {}

    @AuraEnabled
    public static void revokeAccess(Id landOrWaterAccountId, Id recordId) {}
}
```

Create `force-app/main/default/classes/WEXAccountAccessController.cls-meta.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 4: Deploy both classes**

Run: `sf project deploy start --source-dir force-app/main/default/classes/WEXAccountAccessController.cls force-app/main/default/classes/WEXAccountAccessControllerTest.cls --target-org MiL-Dev`
Expected: `Status: Succeeded`, both classes listed as `Created`.

- [ ] **Step 5: Run the test class and confirm it fails**

Run: `sf apex run test --class-names WEXAccountAccessControllerTest --target-org MiL-Dev --result-format human --wait 10 --synchronous`
Expected: Most tests FAIL (stub returns `false`/empty/`null`, mutating methods do nothing) — this confirms the tests actually exercise the stub and aren't vacuously passing. `testGetCompanyAccounts_ownerSucceeds`, `testGetCompanyAccessList_*`, `testFindPersonByEmail_*`, `testGrantAccess_*`, `testUpdateAccessFlags_*`, `testRevokeAccess_*` should all fail.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/classes/WEXAccountAccessController.cls force-app/main/default/classes/WEXAccountAccessController.cls-meta.xml force-app/main/default/classes/WEXAccountAccessControllerTest.cls force-app/main/default/classes/WEXAccountAccessControllerTest.cls-meta.xml
git commit -m "test(access-management): add failing tests + stub for WEXAccountAccessController"
```

---

### Task 2: `WEXAccountAccessController` — real implementation

**Files:**
- Modify: `force-app/main/default/classes/WEXAccountAccessController.cls`

**Interfaces:**
- Consumes: `Account_Access__c` fields `PersonAccount__c, Land_Account__c, Water_Account__c, Account__c, Customer_Account_Owner__c, View_Cases__c, Create_Cases__c, View_Water_Orders__c, Create_Water_Orders__c, View_Trades__c, Create_Trades__c, Create_Transfers__c, View_Invoices__c, Receive_Invoices__c, Limited__c, Access_Expiry__c`; `Account_Access__c` Record Types `Land_Ownership`, `Water_Account_Access`; `Account.RecordType.DeveloperName` value `Water_Only_Account`.
- Produces: same signatures as Task 1, now with real behavior — no changes for downstream tasks to react to.

- [ ] **Step 1: Replace the stub with the real implementation**

Replace the full contents of `force-app/main/default/classes/WEXAccountAccessController.cls`:

```apex
public without sharing class WEXAccountAccessController {

    private static final Set<String> EDITABLE_FLAG_FIELDS = new Set<String>{
        'View_Cases__c', 'Create_Cases__c',
        'View_Water_Orders__c', 'Create_Water_Orders__c',
        'View_Trades__c', 'Create_Trades__c', 'Create_Transfers__c',
        'View_Invoices__c', 'Receive_Invoices__c', 'Limited__c'
    };

    private static Id currentAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }

    private static Id resolveCompanyId(Id landOrWaterAccountId) {
        List<Account_Access__c> rows = [
            SELECT Account__c FROM Account_Access__c
            WHERE Land_Account__c = :landOrWaterAccountId OR Water_Account__c = :landOrWaterAccountId
            LIMIT 1
        ];
        return rows.isEmpty() ? null : rows[0].Account__c;
    }

    @AuraEnabled(cacheable=true)
    public static Boolean isCustomerAccountOwner(Id landOrWaterAccountId) {
        Id companyId = resolveCompanyId(landOrWaterAccountId);
        if (companyId == null) return false;
        Id personId = currentAccountId();
        if (personId == null) return false;
        return ![
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :personId AND Account__c = :companyId AND Customer_Account_Owner__c = true
            LIMIT 1
        ].isEmpty();
    }

    private static void assertOwner(Id landOrWaterAccountId) {
        if (!isCustomerAccountOwner(landOrWaterAccountId)) {
            throw new AuraHandledException('Access denied.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<Account_Access__c> getCompanyAccessList(Id landOrWaterAccountId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);
        return [
            SELECT Id, PersonAccount__c, PersonAccount__r.Name, PersonAccount__r.PersonEmail,
                   Land_Account__c, Land_Account__r.Name,
                   Water_Account__c, Water_Account__r.Name,
                   Limited__c, Access_Expiry__c,
                   View_Cases__c, Create_Cases__c,
                   View_Water_Orders__c, Create_Water_Orders__c,
                   View_Trades__c, Create_Trades__c, Create_Transfers__c,
                   View_Invoices__c, Receive_Invoices__c,
                   Customer_Account_Owner__c
            FROM Account_Access__c
            WHERE Account__c = :companyId
            ORDER BY PersonAccount__r.Name
        ];
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getCompanyAccounts(Id landOrWaterAccountId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        Set<Id> accountIds = new Set<Id>();
        for (Account_Access__c aa : [
            SELECT Land_Account__c, Water_Account__c FROM Account_Access__c WHERE Account__c = :companyId
        ]) {
            if (aa.Land_Account__c != null) accountIds.add(aa.Land_Account__c);
            if (aa.Water_Account__c != null) accountIds.add(aa.Water_Account__c);
        }

        List<Map<String, String>> result = new List<Map<String, String>>();
        for (Account acc : [SELECT Name FROM Account WHERE Id IN :accountIds ORDER BY Name]) {
            result.add(new Map<String, String>{ 'id' => acc.Id, 'name' => acc.Name });
        }
        return result;
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, String> findPersonByEmail(Id landOrWaterAccountId, String email) {
        assertOwner(landOrWaterAccountId);
        List<Account> people = [
            SELECT Id, Name FROM Account
            WHERE IsPersonAccount = true AND PersonEmail = :email
            LIMIT 1
        ];
        if (people.isEmpty()) return null;
        return new Map<String, String>{ 'id' => people[0].Id, 'name' => people[0].Name };
    }

    @AuraEnabled
    public static void grantAccess(
        Id landOrWaterAccountId, Id targetPersonAccountId,
        Map<String, Boolean> flags, Date accessExpiry
    ) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        Boolean dup = ![
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :targetPersonAccountId
              AND (Land_Account__c = :landOrWaterAccountId OR Water_Account__c = :landOrWaterAccountId)
            LIMIT 1
        ].isEmpty();
        if (dup) {
            throw new AuraHandledException('This person already has access to this account.');
        }

        Account target = [SELECT RecordType.DeveloperName FROM Account WHERE Id = :landOrWaterAccountId LIMIT 1];
        Boolean isWater = target.RecordType.DeveloperName == 'Water_Only_Account';

        Account_Access__c newAccess = new Account_Access__c(
            RecordTypeId     = Schema.SObjectType.Account_Access__c.getRecordTypeInfosByDeveloperName()
                                   .get(isWater ? 'Water_Account_Access' : 'Land_Ownership').getRecordTypeId(),
            PersonAccount__c = targetPersonAccountId,
            Account__c       = companyId,
            Access_Expiry__c = accessExpiry
        );
        if (isWater) {
            newAccess.Water_Account__c = landOrWaterAccountId;
        } else {
            newAccess.Land_Account__c = landOrWaterAccountId;
        }
        applyFlags(newAccess, flags);

        try {
            insert newAccess;
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    @AuraEnabled
    public static void updateAccessFlags(
        Id landOrWaterAccountId, Id recordId, Map<String, Boolean> flags, Date accessExpiry
    ) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        List<Account_Access__c> existing = [
            SELECT Id FROM Account_Access__c WHERE Id = :recordId AND Account__c = :companyId LIMIT 1
        ];
        if (existing.isEmpty()) {
            throw new AuraHandledException('Access denied.');
        }

        Account_Access__c rec = new Account_Access__c(Id = recordId, Access_Expiry__c = accessExpiry);
        applyFlags(rec, flags);

        try {
            update rec;
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    @AuraEnabled
    public static void revokeAccess(Id landOrWaterAccountId, Id recordId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        List<Account_Access__c> existing = [
            SELECT Id, Customer_Account_Owner__c FROM Account_Access__c
            WHERE Id = :recordId AND Account__c = :companyId LIMIT 1
        ];
        if (existing.isEmpty()) {
            throw new AuraHandledException('Access denied.');
        }
        if (existing[0].Customer_Account_Owner__c) {
            throw new AuraHandledException('Owner access cannot be revoked here — contact Murray Irrigation support.');
        }

        try {
            delete existing[0];
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    private static void applyFlags(Account_Access__c rec, Map<String, Boolean> flags) {
        if (flags == null) return;
        Map<String, Schema.SObjectField> fieldMap = Account_Access__c.SObjectType.getDescribe().fields.getMap();
        for (String key : flags.keySet()) {
            if (!EDITABLE_FLAG_FIELDS.contains(key)) continue;
            Schema.SObjectField f = fieldMap.get(key.toLowerCase());
            if (f == null) continue;
            rec.put(f, flags.get(key));
        }
    }
}
```

Note: `accessExpiry` on `updateAccessFlags` is always written (even when `null`), matching the "optional, can be cleared" behavior the LWC relies on in Task 3.

- [ ] **Step 2: Deploy**

Run: `sf project deploy start --source-dir force-app/main/default/classes/WEXAccountAccessController.cls --target-org MiL-Dev`
Expected: `Status: Succeeded`.

- [ ] **Step 3: Run the test class and confirm everything passes**

Run: `sf apex run test --class-names WEXAccountAccessControllerTest --target-org MiL-Dev --result-format human --wait 10 --synchronous --code-coverage`
Expected: All 21 test methods PASS. Code coverage for `WEXAccountAccessController` should be high (every branch is exercised by an owner-success test and a denial test, including both the land-account and water-account branches of `grantAccess`).

- [ ] **Step 4: Commit**

```bash
git add force-app/main/default/classes/WEXAccountAccessController.cls
git commit -m "feat(access-management): implement WEXAccountAccessController"
```

---

### Task 3: `milWexAccessManagement` LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.js`
- Create: `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.html`
- Create: `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.css`
- Create: `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.js-meta.xml`

**Interfaces:**
- Consumes: `WEXAccountAccessController.{isCustomerAccountOwner, getCompanyAccessList, getCompanyAccounts, findPersonByEmail, grantAccess, updateAccessFlags, revokeAccess}` (Task 2). Reads `id` from `CurrentPageReference.state.id` (the land/water account id, matching the query-string param used by `milWexWaterAccountDetail`).
- Produces: `c:milWexAccessManagement` component, no attributes, for Task 4 to place in the CMS view.

- [ ] **Step 1: Write the component JS**

Create `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.js`:

```javascript
import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import isCustomerAccountOwner from '@salesforce/apex/WEXAccountAccessController.isCustomerAccountOwner';
import getCompanyAccessList   from '@salesforce/apex/WEXAccountAccessController.getCompanyAccessList';
import getCompanyAccounts     from '@salesforce/apex/WEXAccountAccessController.getCompanyAccounts';
import findPersonByEmail      from '@salesforce/apex/WEXAccountAccessController.findPersonByEmail';
import grantAccess            from '@salesforce/apex/WEXAccountAccessController.grantAccess';
import updateAccessFlags      from '@salesforce/apex/WEXAccountAccessController.updateAccessFlags';
import revokeAccess           from '@salesforce/apex/WEXAccountAccessController.revokeAccess';

const FLAG_FIELDS = [
    { key: 'View_Cases__c',          label: 'View Service Requests' },
    { key: 'Create_Cases__c',        label: 'Create Service Requests' },
    { key: 'View_Water_Orders__c',   label: 'View Water Orders' },
    { key: 'Create_Water_Orders__c', label: 'Create Water Orders' },
    { key: 'View_Trades__c',         label: 'View Trades' },
    { key: 'Create_Trades__c',       label: 'Create Trades' },
    { key: 'Create_Transfers__c',    label: 'Create Transfers' },
    { key: 'View_Invoices__c',       label: 'View Invoices' },
    { key: 'Receive_Invoices__c',    label: 'Receive Invoices' }
];

export default class MilWexAccessManagement extends LightningElement {
    @wire(CurrentPageReference) pageRef;

    @track isOwner = false;
    @track ownerChecked = false;
    @track loadError = false;
    @track records = [];
    @track companyAccounts = [];
    @track isLoading = true;

    @track showAddForm = false;
    @track addEmail = '';
    @track foundPerson = null;
    @track emailSearched = false;
    @track newAccessAccountId = '';
    @track newAccessExpiry = null;
    @track newAccessFlags = {};

    _wiredList;

    get accountId() {
        return this.pageRef?.state?.id;
    }

    get flagFields() {
        return FLAG_FIELDS;
    }

    get noAccountId() {
        return !this.accountId;
    }

    get showDenied() {
        return this.ownerChecked && !this.isOwner && !this.noAccountId && !this.loadError;
    }

    get showTable() {
        return this.ownerChecked && this.isOwner && !this.loadError;
    }

    get showLoadError() {
        return this.loadError;
    }

    get hasRecords() {
        return this.records.length > 0;
    }

    get personNotFound() {
        return this.emailSearched && !this.foundPerson;
    }

    get accountOptions() {
        return this.companyAccounts.map((a) => ({ label: a.name, value: a.id }));
    }

    get disableGrant() {
        return !(this.foundPerson && this.newAccessAccountId);
    }

    @wire(isCustomerAccountOwner, { landOrWaterAccountId: '$accountId' })
    wiredOwner({ data, error }) {
        this.ownerChecked = true;
        if (error) {
            this.loadError = true;
            this.isLoading = false;
            return;
        }
        this.isOwner = !!data;
        if (!this.isOwner) this.isLoading = false;
    }

    @wire(getCompanyAccessList, { landOrWaterAccountId: '$accountId' })
    wiredList(result) {
        this._wiredList = result;
        if (result.data) {
            this.records = result.data.map((r) => this._enrich(r));
            this.isLoading = false;
        } else if (result.error) {
            this.loadError = true;
            this.isLoading = false;
        }
    }

    @wire(getCompanyAccounts, { landOrWaterAccountId: '$accountId' })
    wiredAccounts({ data }) {
        if (data) this.companyAccounts = data;
    }

    _enrich(r) {
        const appliesTo = r.Land_Account__r ? r.Land_Account__r.Name : (r.Water_Account__r ? r.Water_Account__r.Name : '—');
        const expiryLabel = r.Access_Expiry__c
            ? new Intl.DateTimeFormat('en-AU').format(new Date(r.Access_Expiry__c))
            : '—';
        return {
            ...r,
            appliesTo,
            expiryLabel,
            isOwnerRow: !!r.Customer_Account_Owner__c,
            confirmingDelete: false,
            flagValues: FLAG_FIELDS.map((f) => ({ key: f.key, label: f.label, value: !!r[f.key] }))
        };
    }

    handleToggle(event) {
        const id = event.target.dataset.id;
        const field = event.target.dataset.field;
        const value = event.target.checked;
        // Preserve the row's existing expiry — updateAccessFlags always writes Access_Expiry__c,
        // so passing null here would silently convert a time-boxed grant into a permanent one.
        const current = this.records.find((r) => r.Id === id);
        const currentExpiry = current ? current.Access_Expiry__c : null;

        this.records = this.records.map((r) =>
            r.Id === id
                ? { ...r, [field]: value, flagValues: r.flagValues.map((fv) => (fv.key === field ? { ...fv, value } : fv)) }
                : r
        );

        updateAccessFlags({
            landOrWaterAccountId: this.accountId,
            recordId: id,
            flags: { [field]: value },
            accessExpiry: currentExpiry
        }).catch((err) => {
            this.records = this.records.map((r) =>
                r.Id === id
                    ? { ...r, [field]: !value, flagValues: r.flagValues.map((fv) => (fv.key === field ? { ...fv, value: !value } : fv)) }
                    : r
            );
            this._toast('Save failed', err.body?.message ?? 'Could not update permission.', 'error');
        });
    }

    handleDeleteClick(event) {
        const id = event.currentTarget.dataset.id;
        this.records = this.records.map((r) => ({ ...r, confirmingDelete: r.Id === id }));
    }

    handleCancelDelete(event) {
        const id = event.currentTarget.dataset.id;
        this.records = this.records.map((r) => (r.Id === id ? { ...r, confirmingDelete: false } : r));
    }

    handleConfirmDelete(event) {
        const id = event.currentTarget.dataset.id;
        revokeAccess({ landOrWaterAccountId: this.accountId, recordId: id })
            .then(() => {
                this.records = this.records.filter((r) => r.Id !== id);
                this._toast('Access removed', 'That person no longer has access.', 'success');
            })
            .catch((err) => {
                this._toast('Could not remove access', err.body?.message ?? 'Please try again.', 'error');
                this.records = this.records.map((r) => (r.Id === id ? { ...r, confirmingDelete: false } : r));
            });
    }

    handleShowAddForm() {
        this.showAddForm = true;
        this.addEmail = '';
        this.foundPerson = null;
        this.emailSearched = false;
        this.newAccessAccountId = '';
        this.newAccessExpiry = null;
        this.newAccessFlags = {};
    }

    handleCancelAdd() {
        this.showAddForm = false;
    }

    handleEmailChange(event) {
        this.addEmail = event.target.value;
    }

    handleFindPerson() {
        findPersonByEmail({ landOrWaterAccountId: this.accountId, email: this.addEmail })
            .then((result) => {
                this.foundPerson = result;
                this.emailSearched = true;
            })
            .catch((err) => {
                this._toast('Lookup failed', err.body?.message ?? 'Please try again.', 'error');
            });
    }

    handleNewAccessAccountChange(event) {
        this.newAccessAccountId = event.detail.value;
    }

    handleNewAccessExpiryChange(event) {
        this.newAccessExpiry = event.target.value;
    }

    handleNewAccessFlagChange(event) {
        const field = event.target.dataset.field;
        this.newAccessFlags = { ...this.newAccessFlags, [field]: event.target.checked };
    }

    handleGrantAccess() {
        // Pass the chosen account, not this.accountId — grantAccess re-verifies ownership
        // against whichever account is passed, and ownership is company-wide, so this is
        // correct even when the chosen account differs from the one the page loaded with.
        grantAccess({
            landOrWaterAccountId: this.newAccessAccountId,
            targetPersonAccountId: this.foundPerson.id,
            flags: this.newAccessFlags,
            accessExpiry: this.newAccessExpiry
        })
            .then(() => {
                this.showAddForm = false;
                this._toast('Access granted', `${this.foundPerson.name} can now access this account.`, 'success');
                this.isLoading = true;
                return refreshApex(this._wiredList).finally(() => { this.isLoading = false; });
            })
            .catch((err) => {
                this._toast('Could not grant access', err.body?.message ?? 'Please try again.', 'error');
            });
    }

    _toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}
```

- [ ] **Step 2: Write the component HTML**

Create `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.html`:

```html
<template>
    <div class="wam-page">
        <template if:true={noAccountId}>
            <div class="wam-card">
                <p class="wam-error">No account specified.</p>
            </div>
        </template>

        <template if:true={isLoading}>
            <div class="wam-loading">
                <lightning-spinner alternative-text="Loading" size="medium"></lightning-spinner>
            </div>
        </template>

        <template if:true={showDenied}>
            <div class="wam-card">
                <p class="wam-error">You don't have permission to manage access for this account.</p>
            </div>
        </template>

        <template if:true={showLoadError}>
            <div class="wam-card">
                <p class="wam-error">Something went wrong loading this page. Please refresh and try again.</p>
            </div>
        </template>

        <template if:true={showTable}>
            <div class="wam-header">
                <h1 class="wam-header__title">Manage Account Access</h1>
                <button class="wam-btn wam-btn--primary" onclick={handleShowAddForm}>Add Person</button>
            </div>

            <div class="wam-card">
                <template if:true={hasRecords}>
                    <table class="wam-table">
                        <thead>
                            <tr>
                                <th>Person</th>
                                <th>Applies To</th>
                                <template for:each={flagFields} for:item="f">
                                    <th key={f.key} class="wam-table__flag-head">{f.label}</th>
                                </template>
                                <th>Expiry</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            <template for:each={records} for:item="r">
                                <tr key={r.Id}>
                                    <td>{r.PersonAccount__r.Name}</td>
                                    <td>{r.appliesTo}</td>
                                    <template for:each={r.flagValues} for:item="fv">
                                        <td key={fv.key} class="wam-table__flag-cell">
                                            <input type="checkbox" checked={fv.value} data-id={r.Id} data-field={fv.key} onchange={handleToggle} />
                                        </td>
                                    </template>
                                    <td>{r.expiryLabel}</td>
                                    <td>
                                        <template if:false={r.isOwnerRow}>
                                            <template if:false={r.confirmingDelete}>
                                                <button class="wam-link-btn" data-id={r.Id} onclick={handleDeleteClick}>Remove</button>
                                            </template>
                                            <template if:true={r.confirmingDelete}>
                                                <button class="wam-link-btn wam-link-btn--danger" data-id={r.Id} onclick={handleConfirmDelete}>Confirm</button>
                                                <button class="wam-link-btn" data-id={r.Id} onclick={handleCancelDelete}>Cancel</button>
                                            </template>
                                        </template>
                                        <template if:true={r.isOwnerRow}>
                                            <span class="wam-owner-tag" title="Owner access can't be revoked here — contact Murray Irrigation support">Owner</span>
                                        </template>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </template>
                <template if:false={hasRecords}>
                    <p class="wam-empty">No one has access to this account yet.</p>
                </template>
            </div>

            <template if:true={showAddForm}>
                <div class="wam-modal-backdrop">
                    <div class="wam-modal">
                        <h2 class="wam-card__title">Add Person</h2>

                        <div class="wam-field">
                            <label class="wam-field__label" for="wam-email">Email address</label>
                            <input id="wam-email" type="email" class="wam-input" value={addEmail} onchange={handleEmailChange} />
                        </div>
                        <button class="wam-btn wam-btn--ghost" onclick={handleFindPerson}>Find</button>

                        <template if:true={personNotFound}>
                            <p class="wam-error">No portal user found with that email.</p>
                        </template>

                        <template if:true={foundPerson}>
                            <p class="wam-found">Found: {foundPerson.name}</p>

                            <div class="wam-field">
                                <label class="wam-field__label" for="wam-account">Account</label>
                                <lightning-combobox
                                    name="account"
                                    id="wam-account"
                                    options={accountOptions}
                                    value={newAccessAccountId}
                                    onchange={handleNewAccessAccountChange}>
                                </lightning-combobox>
                            </div>

                            <div class="wam-field">
                                <label class="wam-field__label" for="wam-expiry">Access expiry (optional)</label>
                                <input id="wam-expiry" type="date" class="wam-input" onchange={handleNewAccessExpiryChange} />
                            </div>

                            <div class="wam-flag-grid">
                                <template for:each={flagFields} for:item="f">
                                    <label key={f.key} class="wam-flag-check">
                                        <input type="checkbox" data-field={f.key} onchange={handleNewAccessFlagChange} />
                                        {f.label}
                                    </label>
                                </template>
                            </div>

                            <div class="wam-modal__actions">
                                <button class="wam-btn wam-btn--ghost" onclick={handleCancelAdd}>Cancel</button>
                                <button class="wam-btn wam-btn--primary" disabled={disableGrant} onclick={handleGrantAccess}>Grant Access</button>
                            </div>
                        </template>

                        <template if:false={foundPerson}>
                            <div class="wam-modal__actions">
                                <button class="wam-btn wam-btn--ghost" onclick={handleCancelAdd}>Cancel</button>
                            </div>
                        </template>
                    </div>
                </div>
            </template>
        </template>
    </div>
</template>
```

- [ ] **Step 3: Write the component CSS**

Create `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.css`:

```css
@import 'c/milWexGlobalStyles';

.wam-page {
    max-width: 1040px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.wam-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}
.wam-header__title { font-size: 1.4rem; font-weight: 700; color: var(--mil-text,#1a1a1a); margin: 0; }

.wam-card {
    background: #ffffff;
    border: 1px solid var(--mil-border,#e5e7eb);
    border-radius: 10px;
    padding: 1.5rem;
    overflow-x: auto;
}
.wam-card__title { font-size: 1.1rem; font-weight: 700; color: var(--mil-text,#1a1a1a); margin: 0 0 1rem; }

.wam-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.wam-table thead th {
    text-align: left;
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--mil-text-muted,#6b7280);
    padding: 0 0.75rem 0.75rem;
    white-space: nowrap;
}
.wam-table td {
    padding: 0.75rem;
    border-top: 1px solid var(--mil-border,#e5e7eb);
    color: var(--mil-text,#1a1a1a);
}
.wam-table__flag-head, .wam-table__flag-cell { text-align: center; }

.wam-owner-tag {
    display: inline-flex;
    padding: 3px 10px;
    border-radius: 20px;
    background: #e8f5e9;
    color: #2e7d32;
    font-size: 0.7rem;
    font-weight: 700;
}

.wam-link-btn {
    background: none;
    border: none;
    color: var(--mil-blue,#0065a4);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    padding: 0;
    margin-right: 0.5rem;
}
.wam-link-btn--danger { color: var(--mil-red,#c23934); }

.wam-empty { color: var(--mil-text-muted,#6b7280); font-size: 0.875rem; margin: 0; }

.wam-btn {
    display: inline-flex;
    align-items: center;
    padding: 8px 18px;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
}
.wam-btn--primary { background: var(--mil-blue,#0065a4); color: #ffffff; }
.wam-btn--ghost   { background: #ffffff; color: #374151; border-color: #d1d5db; }
.wam-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.wam-loading { display: flex; justify-content: center; padding: 3rem 0; }
.wam-error   { color: var(--mil-red,#c23934); font-size: 0.875rem; margin: 0; }
.wam-found   { color: #2e7d32; font-size: 0.875rem; font-weight: 600; }

.wam-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 1rem; }
.wam-field__label { font-size: 0.75rem; font-weight: 700; color: var(--mil-text-muted,#6b7280); text-transform: uppercase; letter-spacing: 0.04em; }
.wam-input {
    padding: 8px 10px;
    border: 1px solid var(--mil-border,#e5e7eb);
    border-radius: 6px;
    font-size: 0.875rem;
}

.wam-flag-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem 1rem;
    margin-bottom: 1.25rem;
}
.wam-flag-check { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: var(--mil-text,#1a1a1a); }

.wam-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1100;
    padding: 1rem;
}
.wam-modal {
    background: #ffffff;
    border-radius: 10px;
    padding: 1.5rem;
    max-width: 480px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
}
.wam-modal__actions { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 0.5rem; }

@media (max-width: 640px) {
    .wam-page { padding: 1.25rem 1rem; }
    .wam-flag-grid { grid-template-columns: 1fr; }
}
```

- [ ] **Step 4: Write the component metadata**

Create `force-app/main/default/lwc/milWexAccessManagement/milWexAccessManagement.js-meta.xml`:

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

- [ ] **Step 5: Deploy**

Run: `sf project deploy start --source-dir force-app/main/default/lwc/milWexAccessManagement --target-org MiL-Dev`
Expected: `Status: Succeeded`, `milWexAccessManagement` listed as `Created`.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexAccessManagement
git commit -m "feat(access-management): add milWexAccessManagement LWC"
```

---

### Task 4: Wire the component into the User Access List page

**Files:**
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/user_access_list/content.json`

**Interfaces:**
- Consumes: `c:milWexAccessManagement` (Task 3).

- [ ] **Step 1: Replace the placeholder text block with the component**

In `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/user_access_list/content.json`, find this block (currently inside `col1`'s `children`):

```json
                    {
                      "attributes": {
                        "dxpStyle": {},
                        "imageInfos": "",
                        "richTextValue": "<p>User Access List</p>"
                      },
                      "definition": "community_builder:htmlEditor",
                      "id": "eb732c87-b50c-49e4-bd25-59795e4d1fb1",
                      "type": "component"
                    }
```

Replace it with:

```json
                    {
                      "attributes": {},
                      "definition": "c:milWexAccessManagement",
                      "id": "eb732c87-b50c-49e4-bd25-59795e4d1fb1",
                      "type": "component"
                    }
```

(Keep the same `id` — it's just a UUID identifying this slot in the page, no need to generate a new one.)

- [ ] **Step 2: Deploy**

Run: `sf project deploy start --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/user_access_list --target-org MiL-Dev`
Expected: `Status: Succeeded`.

- [ ] **Step 3: Manual smoke test — denied state**

In a browser, log in to the MiL-Dev portal as a non-owner test user (e.g. the "James Smith" active demo user from [[mil-account-access-model]], who is not currently marked `Customer_Account_Owner__c = true` on any row) and navigate to `/user-access-list?id=<any Land account Id they can access>`.
Expected: "You don't have permission to manage access for this account." — no table, no error toast.

- [ ] **Step 4: Grant an owner flag to a test user for the next smoke test**

Run against MiL-Dev (adjust Id if needed — this uses the Smith Family Farming access row identified earlier in this project):

```bash
sf data update record --sobject Account_Access__c --record-id a0S9p0000032EZpEAM --values "Customer_Account_Owner__c=true" --target-org MiL-Dev
```

- [ ] **Step 5: Manual smoke test — owner state**

Log in as that now-owner user, navigate to `/user-access-list?id=<Smith Family Farming Id>`.
Expected: a table listing everyone with access under Smith Holdings Pty Ltd (at least the owner's own row, tagged "Owner" with no Remove button). Click "Add Person", enter a known test email, confirm "Find" either shows a name or "No portal user found". If a match is found, pick an account, toggle a couple of flags, click "Grant Access" — expect a success toast and the new row appearing in the table. Toggle a flag on an existing (non-owner) row — expect it to persist after a page refresh. Click "Remove" then "Confirm" on a non-owner row — expect it to disappear.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/user_access_list/content.json
git commit -m "feat(access-management): wire milWexAccessManagement into the User Access List page"
```

---

### Task 5: "Manage Access" entry point on Water Account Detail

**Files:**
- Modify: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js`
- Modify: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.html`
- Modify: `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.css`

**Interfaces:**
- Consumes: `WEXAccountAccessController.isCustomerAccountOwner` (Task 2).

- [ ] **Step 1: Add the ownership wire and URL getter to the JS**

In `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.js`, add the import and a new `@track` field, wire, and getter. The full file becomes:

```javascript
import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import communityBasePath from '@salesforce/community/basePath';
import getWaterAccountDetail from '@salesforce/apex/WEXAccountsController.getWaterAccountDetail';
import isCustomerAccountOwner from '@salesforce/apex/WEXAccountAccessController.isCustomerAccountOwner';

export default class MilWexWaterAccountDetail extends LightningElement {

    @wire(CurrentPageReference) pageRef;

    @track _isOwner = false;

    get _accountId() {
        return this.pageRef?.state?.id || undefined;
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl() {
        return `${this._base}/my-accounts`;
    }

    get manageAccessUrl() {
        return `${this._base}/user-access-list?id=${this._accountId}`;
    }

    get showManageAccessButton() {
        return this._isOwner;
    }

    @wire(getWaterAccountDetail, { accountId: '$_accountId' })
    wiredDetail;

    @wire(isCustomerAccountOwner, { landOrWaterAccountId: '$_accountId' })
    wiredOwner({ data }) {
        this._isOwner = !!data;
    }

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

- [ ] **Step 2: Add the button to the HTML**

In `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.html`, replace:

```html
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
```

with:

```html
            <div class="wad-header">
                <div>
                    <h1 class="wad-header__name">{detail.name}</h1>
                    <p class="wad-header__meta">
                        <template if:true={detail.lrno}>LRNO: {detail.lrno} &#160;&#183;&#160; </template>
                        {detail.entitlementClass}
                    </p>
                </div>
                <div class="wad-header__actions">
                    <span class="wad-badge">{detail.status}</span>
                    <template if:true={showManageAccessButton}>
                        <a href={manageAccessUrl} class="wad-btn wad-btn--primary">Manage Access</a>
                    </template>
                </div>
            </div>
```

- [ ] **Step 3: Add the supporting CSS**

In `force-app/main/default/lwc/milWexWaterAccountDetail/milWexWaterAccountDetail.css`, add after the existing `.wad-badge` rule:

```css
.wad-header__actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-shrink: 0;
}

.wad-btn--primary {
    background: var(--mil-blue,#0065a4);
    color: #ffffff;
    text-decoration: none;
}
.wad-btn--primary:hover { background: #005089; text-decoration: none; }
```

- [ ] **Step 4: Deploy**

Run: `sf project deploy start --source-dir force-app/main/default/lwc/milWexWaterAccountDetail --target-org MiL-Dev`
Expected: `Status: Succeeded`.

- [ ] **Step 5: Manual smoke test**

As the owner test user from Task 4, navigate to `/water-account-detail?id=<Smith Family Farming Id>`.
Expected: a "Manage Access" button appears next to the status badge and links to `/user-access-list?id=<same Id>`. As the non-owner test user, the button should not appear at all on the same page.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexWaterAccountDetail
git commit -m "feat(access-management): add Manage Access entry point to Water Account Detail"
```
