/**
 * Commit a quote — creates the buy/sell order + matching transactions in one atomic operation.
 * Uses SELECT FOR UPDATE to lock counter-orders during matching.
 */
public with sharing class QuoteCommitmentService {

    public class CommitResult {
        @AuraEnabled public Boolean success;
        @AuraEnabled public Integer transactionsCreated;
        @AuraEnabled public String orderSerial;
        @AuraEnabled public String error;
    }

    @AuraEnabled
    public static CommitResult commitQuote(String quoteUuid, String part) {
        CommitResult result = new CommitResult();
        if (String.isBlank(quoteUuid)) {
            result.error = 'Quote UUID is required';
            return result;
        }
        Savepoint sp = Database.setSavepoint();

        try {
            WEX_Quote__c quote = [
                SELECT Id, Status__c, Quote_Type__c, Expires_At__c, Allocation_Account__c,
                       Water_Type__c, Order_Quantity__c, Order_Price__c, Matching_Quantity__c,
                       Matching_Price__c, Order_Fee__c, Matching_Fee__c
                FROM WEX_Quote__c
                WHERE Quote_UUID__c = :quoteUuid
                FOR UPDATE
            ];

            if (quote.Status__c != 'Draft') {
                result.error = 'Quote already committed or expired';
                return result;
            }
            if (quote.Expires_At__c != null && quote.Expires_At__c < System.now()) {
                result.error = 'Quote expired';
                return result;
            }

            // Re-validate market price hasn't moved past threshold
            MarketDataService.MarketPrice mp = MarketDataService.getCurrentPrices(String.valueOf(quote.Water_Type__c));
            Decimal currentRef = quote.Quote_Type__c == 'Buy' ? mp.lowestSellPrice : mp.highestBuyPrice;
            if (currentRef != null && BREService.isOutsideMarketThreshold(
                    String.valueOf(quote.Water_Type__c), currentRef, quote.Order_Price__c)) {
                result.error = 'Market price moved beyond threshold; quote no longer valid';
                return result;
            }

            // Create order (when full or matching+order has remaining)
            Id newOrderId = null;
            String newOrderSerial = null;
            Boolean createOrder = (part == 'full' || (part == 'matching' && quote.Order_Quantity__c > 0));

            if (createOrder && quote.Quote_Type__c == 'Buy' && quote.Order_Quantity__c > 0) {
                WEX_Buy_Order__c newBuy = new WEX_Buy_Order__c(
                    Account__c = currentUserAccountId(),
                    Allocation_Account__c = quote.Allocation_Account__c,
                    Quantity_ML__c = quote.Order_Quantity__c,
                    Price_per_ML__c = quote.Order_Price__c,
                    Water_Type__c = quote.Water_Type__c,
                    Payment_Method__c = 'Account',
                    Status__c = 'Active',
                    Fee_Amount__c = quote.Order_Fee__c,
                    Listed_Date__c = System.now(),
                    Quote__c = quote.Id
                );
                insert newBuy;
                newOrderId = newBuy.Id;
                newOrderSerial = newBuy.Name;
            } else if (createOrder && quote.Quote_Type__c == 'Sell' && quote.Order_Quantity__c > 0) {
                WEX_Sell_Order__c newSell = new WEX_Sell_Order__c(
                    Account__c = currentUserAccountId(),
                    Allocation_Account__c = quote.Allocation_Account__c,
                    Quantity_ML__c = quote.Order_Quantity__c,
                    Price_per_ML__c = quote.Order_Price__c,
                    Water_Type__c = quote.Water_Type__c,
                    Status__c = 'Active',
                    Fee_Amount__c = quote.Order_Fee__c,
                    Listed_Date__c = System.now(),
                    Quote__c = quote.Id
                );
                insert newSell;
                newOrderId = newSell.Id;
                newOrderSerial = newSell.Name;
            }

            // Match against counter-orders with row locking
            List<WEX_Transaction__c> txns = new List<WEX_Transaction__c>();
            if (quote.Matching_Quantity__c != null && quote.Matching_Quantity__c > 0) {
                Decimal remaining = quote.Matching_Quantity__c;
                if (quote.Quote_Type__c == 'Buy') {
                    // Two-step: order first (no lock), then lock by ID
                    List<Id> orderedSellIds = new List<Id>();
                    for (WEX_Sell_Order__c s : [
                        SELECT Id FROM WEX_Sell_Order__c
                        WHERE Water_Type__c = :quote.Water_Type__c
                          AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                          AND Price_per_ML__c <= :quote.Order_Price__c
                        ORDER BY Price_per_ML__c ASC, Listed_Date__c ASC
                        LIMIT 100
                    ]) orderedSellIds.add(s.Id);
                    Map<Id, WEX_Sell_Order__c> sellsById = new Map<Id, WEX_Sell_Order__c>([
                        SELECT Id, Quantity_ML__c, Filled_Quantity_ML__c, Price_per_ML__c
                        FROM WEX_Sell_Order__c WHERE Id IN :orderedSellIds FOR UPDATE
                    ]);
                    for (Id sellId : orderedSellIds) {
                        if (remaining <= 0) break;
                        WEX_Sell_Order__c sell = sellsById.get(sellId);
                        if (sell == null) continue;
                        Decimal avail = sell.Quantity_ML__c - (sell.Filled_Quantity_ML__c == null ? 0 : sell.Filled_Quantity_ML__c);
                        if (avail <= 0) continue;
                        Decimal take = Math.min(avail, remaining);
                        txns.add(new WEX_Transaction__c(
                            Buy_Order__c = newOrderId,
                            Sell_Order__c = sell.Id,
                            Trade_Date__c = System.now(),
                            Water_Type__c = quote.Water_Type__c,
                            Quantity_ML__c = take,
                            Unit_Price__c = sell.Price_per_ML__c,
                            Status__c = 'Pending'
                        ));
                        remaining -= take;
                    }
                } else {
                    // Two-step: order first (no lock), then lock by ID
                    List<Id> orderedBuyIds = new List<Id>();
                    for (WEX_Buy_Order__c b : [
                        SELECT Id FROM WEX_Buy_Order__c
                        WHERE Water_Type__c = :quote.Water_Type__c
                          AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                          AND Price_per_ML__c >= :quote.Order_Price__c
                        ORDER BY Price_per_ML__c DESC, Listed_Date__c ASC
                        LIMIT 100
                    ]) orderedBuyIds.add(b.Id);
                    Map<Id, WEX_Buy_Order__c> buysById = new Map<Id, WEX_Buy_Order__c>([
                        SELECT Id, Quantity_ML__c, Filled_Quantity_ML__c, Price_per_ML__c
                        FROM WEX_Buy_Order__c WHERE Id IN :orderedBuyIds FOR UPDATE
                    ]);
                    for (Id buyId : orderedBuyIds) {
                        if (remaining <= 0) break;
                        WEX_Buy_Order__c buy = buysById.get(buyId);
                        if (buy == null) continue;
                        Decimal avail = buy.Quantity_ML__c - (buy.Filled_Quantity_ML__c == null ? 0 : buy.Filled_Quantity_ML__c);
                        if (avail <= 0) continue;
                        Decimal take = Math.min(avail, remaining);
                        txns.add(new WEX_Transaction__c(
                            Buy_Order__c = buy.Id,
                            Sell_Order__c = newOrderId,
                            Trade_Date__c = System.now(),
                            Water_Type__c = quote.Water_Type__c,
                            Quantity_ML__c = take,
                            Unit_Price__c = buy.Price_per_ML__c,
                            Status__c = 'Pending'
                        ));
                        remaining -= take;
                    }
                }
                if (!txns.isEmpty()) insert txns;
            }

            quote.Status__c = (part == 'full' ? 'Committed_Full' : 'Committed_Matching');
            quote.Committed_Date__c = System.now();
            quote.Committed_Part__c = (part == 'full' ? 'Full' : 'Matching');
            update quote;

            result.success = true;
            result.transactionsCreated = txns.size();
            result.orderSerial = newOrderSerial;
            return result;

        } catch (Exception e) {
            Database.rollback(sp);
            result.success = false;
            result.error = e.getMessage();
            return result;
        }
    }

    private static Id currentUserAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }
}
