@isTest
private class BREServiceTest {

    @isTest
    static void testCalculateFeeStandard() {
        Decimal fee = BREService.calculateFee('Buy', 'Standard', 1000);
        System.assert(fee > 0, 'Standard fee should be positive');
    }

    @isTest
    static void testCalculateFeeMarket() {
        Decimal feeM = BREService.calculateFee('Buy', 'Market', 1000);
        Decimal feeS = BREService.calculateFee('Buy', 'Standard', 1000);
        System.assert(feeM < feeS, 'Market fee should be lower than standard');
    }

    @isTest
    static void testEligibilityPrimaryActive() {
        Account a = TestDataFactory.createAccount('Eligibility Test');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC-E1', 'Primary');
        TestDataFactory.createEntitlement(alloc, 'WT', 1000);
        alloc = [SELECT Account_Type__c, Is_Suspended__c, Trading_Enabled__c, Available_Balance_ML__c
                 FROM WEX_Allocation_Account__c WHERE Id = :alloc.Id];
        BREService.EligibilityResult r = BREService.checkEligibility(alloc, 100, 'Buy');
        System.assertEquals(true, r.eligible);
    }

    @isTest
    static void testEligibilityDelegatedCannotSell() {
        Account a = TestDataFactory.createAccount('Delegate Test');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC-E2', 'Delegated');
        alloc = [SELECT Account_Type__c, Is_Suspended__c, Trading_Enabled__c, Available_Balance_ML__c
                 FROM WEX_Allocation_Account__c WHERE Id = :alloc.Id];
        BREService.EligibilityResult r = BREService.checkEligibility(alloc, 100, 'Sell');
        System.assertEquals(false, r.eligible);
        System.assert(r.denyReason.contains('Delegated'));
    }

    @isTest
    static void testMarketThreshold() {
        Boolean within = BREService.isOutsideMarketThreshold('WT', 100, 102);
        System.assertEquals(false, within);
        Boolean outside = BREService.isOutsideMarketThreshold('WT', 100, 120);
        System.assertEquals(true, outside);
    }
}
