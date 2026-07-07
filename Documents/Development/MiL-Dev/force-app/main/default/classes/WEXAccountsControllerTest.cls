@IsTest
private class WEXAccountsControllerTest {

    @TestSetup
    static void setup() {
        Id waterRtId = Schema.SObjectType.Account
            .getRecordTypeInfosByDeveloperName()
            .get('Water_Only_Account')
            .getRecordTypeId();

        Account acc = new Account(
            Name = 'Test Water Account',
            RecordTypeId = waterRtId,
            ABN__c = '50110219460',
            ACN__c = '110219460',
            LRNO__c = 'LR001',
            Area__c = 100.5,
            Water_Entitlements__c = 500.0,
            Delivery_Entitlements__c = 400.0,
            Shares__c = 10.0,
            Available_Water_Allocation__c = 250.0,
            Water_Allocation__c = 500.0
        );
        insert acc;

        Contact con = new Contact(
            FirstName = 'Test', LastName = 'User',
            Email = 'testuser@example.com', AccountId = acc.Id
        );
        insert con;

        // Create Case for activity tests
        Case c = new Case(AccountId = acc.Id, Subject = 'Test Case');
        insert c;

        Water_Order__c wo = new Water_Order__c(
            Water_Account__c = acc.Id,
            Start_Date__c = Date.today()
        );
        insert wo;

        Trade__c t = new Trade__c(
            Account__c = acc.Id,
            Quantity__c = 50.0,
            Type__c = 'Buy',
            Resource__c = 'Water_ML'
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
            // Assign WEX portal user permission set so WITH USER_MODE FLS checks pass
            PermissionSet ps = [SELECT Id FROM PermissionSet WHERE Name = 'MiL_WEX_Portal_User' LIMIT 1];
            insert new PermissionSetAssignment(AssigneeId = u.Id, PermissionSetId = ps.Id);
        }
    }

    @IsTest
    static void testGetAccountSummary() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        Test.startTest();
        Map<String, Object> result = WEXAccountsController.getAccountSummary(acc.Id);
        Test.stopTest();
        System.assertEquals('Test Water Account', result.get('name'), 'Expected account name');
        System.assertEquals('LR001', result.get('lrno'), 'Expected LRNO');
        System.assertEquals(500.0, result.get('waterEntitlements'), 'Expected water entitlements');
    }

    @IsTest
    static void testGetAccessibleAccountsList_withRelation() {
        User portalUser = [SELECT Id FROM User WHERE Username = 'testuser@example.com.accttest' LIMIT 1];
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        // Create AccountContactRelation for portal user's contact
        Contact con = [SELECT Id FROM Contact WHERE Email = 'testuser@example.com' LIMIT 1];
        List<AccountContactRelation> existing = [SELECT Id FROM AccountContactRelation WHERE ContactId = :con.Id AND AccountId = :acc.Id LIMIT 1];
        if (existing.isEmpty()) {
            AccountContactRelation acr = new AccountContactRelation(
                AccountId = acc.Id, ContactId = con.Id, IsActive = true
            );
            insert acr;
        }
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
        List<Object> orders = (List<Object>) result.get('orders');
        List<Object> trades = (List<Object>) result.get('trades');
        System.assertEquals(1, orders.size(), 'Expected 1 order');
        System.assertEquals(1, trades.size(), 'Expected 1 trade');
    }

    @IsTest
    static void testGetWaterAccountDetail() {
        Account acc = [SELECT Id FROM Account WHERE Name = 'Test Water Account' LIMIT 1];
        Test.startTest();
        Map<String, Object> result = WEXAccountsController.getWaterAccountDetail(acc.Id);
        Test.stopTest();
        System.assertEquals('Test Water Account', result.get('name'), 'Expected name');
        System.assertEquals(250.0, result.get('availableWaterAllocation'), 'Expected available allocation');
        System.assertEquals('', result.get('entitlementClass'), 'Expected entitlement class to be empty');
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
        // Portal user has ContactId but no ACR — should get 1 account from fallback path (User.AccountId)
        System.assertEquals(1, result.size(), 'Expected 1 account from fallback path');
        System.assertEquals('Test Water Account', result[0].get('name'), 'Expected account name in fallback');
    }
}
