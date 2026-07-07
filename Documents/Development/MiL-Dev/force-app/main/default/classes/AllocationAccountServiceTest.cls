@isTest
private class AllocationAccountServiceTest {

    @TestSetup
    static void setup() {
        Account a = TestDataFactory.createAccount('Test Customer 1');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(a, 'WAC001', 'Primary');
        TestDataFactory.createEntitlement(alloc, 'WT', 5000);
        TestDataFactory.createEntitlement(alloc, 'DE', 2000);
    }

    @isTest
    static void testGetAllocationsForAccount() {
        Account a = [SELECT Id FROM Account WHERE Name = 'Test Customer 1' LIMIT 1];
        Test.startTest();
        List<AllocationAccountService.AllocationView> views = AllocationAccountService.getAllocationsForAccount(a.Id);
        Test.stopTest();
        System.assertEquals(1, views.size(), 'Expected 1 allocation view');
        AllocationAccountService.AllocationView v = views[0];
        System.assertEquals('WAC001', v.code);
        System.assertEquals('Primary', v.accountType);
        System.assert(v.entitlementsByClass.containsKey('WT'));
        System.assertEquals(5000, v.entitlementsByClass.get('WT'));
    }

    @isTest
    static void testGetEntitlements() {
        WEX_Allocation_Account__c alloc = [SELECT Id FROM WEX_Allocation_Account__c LIMIT 1];
        List<WEX_Entitlement__c> ents = AllocationAccountService.getEntitlements(alloc.Id);
        System.assertEquals(2, ents.size());
    }
}
