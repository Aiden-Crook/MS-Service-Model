@IsTest
private class ACServiceRequestFormControllerTest {

    @IsTest
    static void testGetActiveForms_returnsOnlyActiveRecordsInSortOrder() {
        Test.startTest();
        List<Service_Request_Form__mdt> results = ACServiceRequestFormController.getActiveForms();
        Test.stopTest();

        System.assertNotEquals(null, results, 'Expected a list, not null');
        System.assert(results.size() > 0, 'Expected at least one active form record');

        for (Service_Request_Form__mdt form : results) {
            System.assertEquals(true, form.Active__c, 'Every returned record must be active: ' + form.DeveloperName);
        }

        Decimal previousSort = -1;
        for (Service_Request_Form__mdt form : results) {
            System.assert(form.Sort_Order__c >= previousSort,
                'Records must be ordered ascending by Sort_Order__c');
            previousSort = form.Sort_Order__c;
        }
    }

    @IsTest
    static void testGetActiveForms_excludesInactiveForm9() {
        Test.startTest();
        List<Service_Request_Form__mdt> results = ACServiceRequestFormController.getActiveForms();
        Test.stopTest();

        for (Service_Request_Form__mdt form : results) {
            System.assertNotEquals('Form_9', form.DeveloperName,
                'Form_9 is seeded inactive and must not appear in getActiveForms()');
        }
    }
}
