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
        System.assertEquals(4, result.size(), 'Owner should see all 4 access rows under the company (3 land + 1 water)');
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
        Test.startTest();
        List<Map<String, String>> result;
        System.runAs(ownerUser()) {
            result = WEXAccountAccessController.getCompanyAccounts(landAcc.Id);
        }
        Test.stopTest();
        System.assertEquals(2, result.size(), 'Should return the land and water accounts under this company');
        Map<String, String> ids = new Map<String, String>{ landAcc.Id => 'land' };
        for (Map<String, String> r : result) {
            System.assert(ids.containsKey(r.get('id')) || r.get('id') == waterAccount().Id, 'Should include land and water accounts');
        }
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
