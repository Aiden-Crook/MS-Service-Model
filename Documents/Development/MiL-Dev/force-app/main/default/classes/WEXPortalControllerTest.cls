@IsTest
private class WEXPortalControllerTest {

    @TestSetup
    static void setup() {
        Account waterAcc = new Account(Name = 'Portal Test Account');
        insert waterAcc;

        Season__c season = new Season__c(
            Name = '2025-26', Is_Active__c = true, Status__c = 'Active',
            Allocation_Rate__c = 0.75,
            Trading_Open_Date__c = Date.today().addDays(-10),
            Trading_Close_Date__c = Date.today().addDays(60),
            Start_Date__c = Date.today().addDays(-30),
            End_Date__c = Date.today().addDays(90)
        );
        insert season;

        Season_Allocation__c alloc = new Season_Allocation__c(
            Account__c = waterAcc.Id, Season__c = season.Id,
            Water_Allocation_ML__c = 150, Allocation_Rate__c = 0.75,
            Allocation_Date__c = Date.today(), Allocation_Type__c = 'Standard'
        );
        insert alloc;

        Outlet__c outlet = new Outlet__c(
            Name = 'Test Outlet', Account__c = waterAcc.Id,
            Status__c = 'Active', Outlet_Id__c = 'OUT-001', Max_Flow_Rate__c = 10
        );
        insert outlet;
    }

    @IsTest
    static void testGetActiveSeason() {
        Season__c season = WEXPortalController.getActiveSeason();
        System.assertNotEquals(null, season);
        System.assertEquals(true, season.Is_Active__c);
    }

    @IsTest
    static void testGetMyOutlets() {
        // Outlets are returned scoped to the running user's account
        List<Outlet__c> outlets = WEXPortalController.getMyOutlets();
        System.assertNotEquals(null, outlets);
    }

    @IsTest
    static void testGetMyInvoices() {
        List<Invoice__c> invoices = WEXPortalController.getMyInvoices();
        System.assertNotEquals(null, invoices);
    }

    @IsTest
    static void testPlaceAndCancelTrade() {
        Season__c season = [SELECT Id FROM Season__c LIMIT 1];

        Test.startTest();
        Id tradeId = WEXPortalController.placeTrade('Buy', 'Water Allocation', season.Id, 10, 45, Date.today().addDays(7), false);
        System.assertNotEquals(null, tradeId);

        WEXPortalController.cancelTrade(tradeId);
        Test.stopTest();

        System.assertEquals('Cancelled', [SELECT Status__c FROM Trade__c WHERE Id = :tradeId].Status__c);
    }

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
}
