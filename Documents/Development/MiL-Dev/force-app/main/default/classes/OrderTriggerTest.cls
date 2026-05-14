@isTest
private class OrderTriggerTest {

    @isTest
    static void testBuyOrderInsertSetsDefaults() {
        Account a = TestDataFactory.createAccount('Order Test');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC-O1', 'Primary');
        TestDataFactory.createEntitlement(alloc, 'WT', 5000);

        Test.startTest();
        WEX_Buy_Order__c o = TestDataFactory.createBuyOrder(a, alloc, 100, 150, 'WT');
        Test.stopTest();

        o = [SELECT Status__c, Fee_Amount__c, Listed_Date__c FROM WEX_Buy_Order__c WHERE Id = :o.Id];
        System.assertEquals('Active', o.Status__c);
        System.assertNotEquals(null, o.Fee_Amount__c, 'Fee should be auto-calculated');
        System.assertNotEquals(null, o.Listed_Date__c);
    }

    @isTest
    static void testSellOrderBlockedOnSuspension() {
        Account a = TestDataFactory.createAccount('Susp Test');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC-O2', 'Primary');
        TestDataFactory.createEntitlement(alloc, 'WT', 5000);
        insert new WEX_Encumbrance__c(
            Encumbrance_ID__c = 'ENC-OS1',
            Allocation_Account__c = alloc.Id,
            Encumbrance_Type__c = 'Suspension_Trade',
            Dealing_Date__c = System.now(),
            Status__c = 'Active'
        );

        Boolean errored = false;
        Test.startTest();
        try {
            TestDataFactory.createSellOrder(a, alloc, 100, 150, 'WT');
        } catch (DmlException e) {
            errored = true;
            System.assert(e.getMessage().contains('suspended'));
        }
        Test.stopTest();
        System.assertEquals(true, errored, 'Sell order on suspended allocation should fail');
    }
}
