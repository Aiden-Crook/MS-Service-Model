@IsTest
private class WEXServiceRequestControllerTest {

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'SR Test Account', ABN__c = '50110219460', ACN__c = '110219460');
        insert acc;
    }

    @IsTest
    static void testGetMyServiceRequests_noFilters() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        insert new Case(Subject = 'Test Transfer', AccountId = acc.Id,
                        External_Status__c = 'Draft');

        Test.startTest();
        List<Case> results = WEXServiceRequestController.getMyServiceRequests(null, null, null, null, null);
        Test.stopTest();

        System.assertNotEquals(null, results);
    }

    @IsTest
    static void testGetMyServiceRequests_withStatusFilter() {
        Test.startTest();
        List<Case> results = WEXServiceRequestController.getMyServiceRequests('Received', null, null, null, null);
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
        List<Case> results = WEXServiceRequestController.getMyServiceRequests(null, null, today, today, null);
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
        // Use a fake case ID that doesn't exist, should throw access denied
        Id fakeCaseId = '5009p00000V01ZAAQ1';

        Test.startTest();
        Boolean threw = false;
        try {
            WEXServiceRequestController.getServiceRequestDetail(fakeCaseId);
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();

        System.assertEquals(true, threw, 'Expected AuraHandledException for inaccessible case');
    }

    @IsTest
    static void testGetCaseHistory_returnsHistory() {
        Account acc = [SELECT Id FROM Account LIMIT 1];
        Case c = new Case(Subject = 'History Test', AccountId = acc.Id,
                          External_Status__c = 'Draft');
        insert c;

        Test.startTest();
        List<CaseHistory> history = WEXServiceRequestController.getCaseHistory(c.Id);
        Test.stopTest();

        System.assertNotEquals(null, history, 'Expected non-null history list');
    }

    @IsTest
    static void testGetCaseHistory_nullIdThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXServiceRequestController.getCaseHistory(null);
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();

        System.assertEquals(true, threw, 'Expected AuraHandledException for null caseId');
    }
}
