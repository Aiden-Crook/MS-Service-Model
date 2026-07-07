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

        // Outlet__c is a required lookup on Flow_Request__c, and Flow_Request__c enforces
        // Outlet must be Active + DMS-synced (not covered by the original brief) — created
        // here, mirroring WEXTestDataFactory's pattern, so the Flow_Request__c inserts below succeed.
        Outlet__c outlet = new Outlet__c(
            Name = 'WO Test Outlet 1', Account__c = waterAcc.Id,
            Status__c = 'Active', Outlet_Id__c = 'OUT-WO-TEST-001',
            DMS_Sync_Status__c = 'Synced'
        );
        insert outlet;

        Water_Order__c wo = new Water_Order__c(Water_Account__c = waterAcc.Id, Start_Date__c = Date.today());
        insert wo;

        DateTime seg1Start = DateTime.now().addDays(1);
        insert new Flow_Request__c(
            Water_Order__c = wo.Id, Outlet__c = outlet.Id, Flow_Rate__c = 5,
            Start_Time__c = seg1Start, End_Time__c = seg1Start.addHours(4), Status__c = 'Draft'
        );
        DateTime seg2Start = DateTime.now().addDays(2);
        insert new Flow_Request__c(
            Water_Order__c = wo.Id, Outlet__c = outlet.Id, Flow_Rate__c = 2,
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
