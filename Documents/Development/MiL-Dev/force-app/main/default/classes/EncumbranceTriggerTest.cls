@isTest
private class EncumbranceTriggerTest {

    @isTest
    static void testEncumbrancePropagation() {
        Account a = TestDataFactory.createAccount('Enc Test');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC-ENC1', 'Primary');

        WEX_Encumbrance__c enc = new WEX_Encumbrance__c(
            Encumbrance_ID__c = 'ENC-T1',
            Allocation_Account__c = alloc.Id,
            Encumbrance_Type__c = 'Suspension_Trade',
            Dealing_Date__c = System.now(),
            Status__c = 'Active',
            Reason__c = 'Test suspension'
        );
        Test.startTest();
        insert enc;
        Test.stopTest();

        WEX_Allocation_Account__c reloaded = [
            SELECT Is_Suspended__c, Suspension_Reason__c, Active_Encumbrance_Count__c
            FROM WEX_Allocation_Account__c WHERE Id = :alloc.Id
        ];
        System.assertEquals(true, reloaded.Is_Suspended__c, 'Allocation should be flagged suspended');
        System.assertEquals('Test suspension', reloaded.Suspension_Reason__c);
    }
}
