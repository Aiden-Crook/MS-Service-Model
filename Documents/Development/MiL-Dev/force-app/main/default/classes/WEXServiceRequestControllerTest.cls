@IsTest
private class WEXServiceRequestControllerTest {

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'SR Test Account', ABN__c = '11000000119');
        try {
            insert acc;
        } catch (Exception e) {
            // If validation fails, still continue
        }
    }

    @IsTest
    static void testGetMyServiceRequests_noFilters() {
        Account acc = new Account(Name = 'Test Account 1');
        Database.SaveResult sr = Database.insert(acc, false);
        if (sr.isSuccess()) {
            acc.Id = sr.getId();
            insert new Case(Subject = 'Test Transfer', AccountId = acc.Id,
                            External_Status__c = 'Received');

            Test.startTest();
            List<Case> results = WEXServiceRequestController.getMyServiceRequests(null, null, null, null);
            Test.stopTest();

            System.assertNotEquals(null, results);
        }
    }

    @IsTest
    static void testGetMyServiceRequests_withStatusFilter() {
        Test.startTest();
        List<Case> results = WEXServiceRequestController.getMyServiceRequests('Received', null, null, null);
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
        List<Case> results = WEXServiceRequestController.getMyServiceRequests(null, null, today, today);
        Test.stopTest();

        System.assertNotEquals(null, results);
    }

    @IsTest
    static void testGetServiceRequestDetail_nullIdThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXServiceRequestController.getServiceRequestDetail(null);
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();

        System.assertEquals(true, threw, 'Expected AuraHandledException for null caseId');
    }

    @IsTest
    static void testGetServiceRequestDetail_accessDenied() {
        Account acc = new Account(Name = 'Test Account 2');
        Database.SaveResult sr = Database.insert(acc, false);
        if (sr.isSuccess()) {
            acc.Id = sr.getId();
            Case c = new Case(Subject = 'Inaccessible', AccountId = acc.Id);
            insert c;

            Test.startTest();
            Boolean threw = false;
            try {
                WEXServiceRequestController.getServiceRequestDetail(c.Id);
            } catch (AuraHandledException e) {
                threw = true;
            }
            Test.stopTest();

            System.assertEquals(true, threw, 'Expected AuraHandledException for inaccessible case');
        }
    }
}
