@isTest
private class QuoteCalculationServiceTest {

    @isTest
    static void testCalculateBuyQuoteNoMatching() {
        Account buyer = TestDataFactory.createAccount('Buyer 1');
        WEX_Allocation_Account__c alloc = TestDataFactory.createAllocation(buyer, 'WAC-B1', 'Primary');
        TestDataFactory.createEntitlement(alloc, 'WT', 1000);

        QuoteCalculationService.QuoteRequest req = new QuoteCalculationService.QuoteRequest();
        req.allocationAccountId = alloc.Id;
        req.quantity = 100;
        req.price = 150;
        req.waterType = 'WT';

        Test.startTest();
        QuoteCalculationService.QuoteResponse resp = QuoteCalculationService.calculateBuyQuote(req);
        Test.stopTest();

        System.assertNotEquals(null, resp.quoteUuid);
        System.assertEquals(0, resp.matchingQuantity, 'No matching since no sell orders');
        System.assertEquals(100, resp.orderQuantity);
    }

    @isTest
    static void testCalculateBuyQuoteWithMatching() {
        Account buyer = TestDataFactory.createAccount('Buyer 2');
        Account seller = TestDataFactory.createAccount('Seller 2');
        WEX_Allocation_Account__c buyerAlloc = TestDataFactory.createAllocation(buyer, 'WAC-B2', 'Primary');
        WEX_Allocation_Account__c sellerAlloc = TestDataFactory.createAllocation(seller, 'WAC-S2', 'Primary');
        TestDataFactory.createEntitlement(sellerAlloc, 'WT', 5000);
        TestDataFactory.createSellOrder(seller, sellerAlloc, 50, 140, 'WT');

        QuoteCalculationService.QuoteRequest req = new QuoteCalculationService.QuoteRequest();
        req.allocationAccountId = buyerAlloc.Id;
        req.quantity = 100;
        req.price = 150;
        req.waterType = 'WT';

        Test.startTest();
        QuoteCalculationService.QuoteResponse resp = QuoteCalculationService.calculateBuyQuote(req);
        Test.stopTest();

        System.assertEquals(50, resp.matchingQuantity);
        System.assertEquals(50, resp.orderQuantity);
    }
}
