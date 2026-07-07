/**
 * Calculate buy/sell quotes. Computes matching portion + remaining order portion,
 * fees via BRE, and persists a 15-min lived WEX_Quote__c record.
 */
public with sharing class QuoteCalculationService {

    public class QuoteRequest {
        @AuraEnabled public Id allocationAccountId;
        @AuraEnabled public Decimal quantity;
        @AuraEnabled public Decimal price;
        @AuraEnabled public String waterType;
        @AuraEnabled public String direction;  // Buy or Sell
    }

    public class QuoteResponse {
        @AuraEnabled public String quoteUuid;
        @AuraEnabled public Decimal matchingQuantity;
        @AuraEnabled public Decimal matchingPrice;
        @AuraEnabled public Decimal matchingFee;
        @AuraEnabled public Decimal orderQuantity;
        @AuraEnabled public Decimal orderPrice;
        @AuraEnabled public Decimal orderFee;
        @AuraEnabled public DateTime expiresAt;
        @AuraEnabled public String denyReason;
    }

    @AuraEnabled
    public static QuoteResponse calculateBuyQuote(QuoteRequest req) {
        return calculate(req, 'Buy');
    }

    @AuraEnabled
    public static QuoteResponse calculateSellQuote(QuoteRequest req) {
        return calculate(req, 'Sell');
    }

    private static QuoteResponse calculate(QuoteRequest req, String direction) {
        QuoteResponse resp = new QuoteResponse();

        WEX_Allocation_Account__c alloc = AllocationAccountService.getById(req.allocationAccountId);
        BREService.EligibilityResult er = BREService.checkEligibility(alloc, req.quantity, direction);
        if (!er.eligible) {
            resp.denyReason = er.denyReason;
            return resp;
        }

        Decimal matchQty = 0;
        Decimal matchPriceSum = 0;
        Decimal remaining = req.quantity;

        if (direction == 'Buy') {
            for (WEX_Sell_Order__c sell : [
                SELECT Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c
                FROM WEX_Sell_Order__c
                WHERE Water_Type__c = :req.waterType
                  AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                  AND Price_per_ML__c <= :req.price
                ORDER BY Price_per_ML__c ASC, Listed_Date__c ASC
                LIMIT 100
            ]) {
                if (remaining <= 0) break;
                Decimal avail = sell.Remaining_Quantity_ML__c == null ? 0 : sell.Remaining_Quantity_ML__c;
                if (avail <= 0) continue;
                Decimal take = Math.min(avail, remaining);
                matchQty += take;
                matchPriceSum += take * sell.Price_per_ML__c;
                remaining -= take;
            }
        } else {
            for (WEX_Buy_Order__c buy : [
                SELECT Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c
                FROM WEX_Buy_Order__c
                WHERE Water_Type__c = :req.waterType
                  AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                  AND Price_per_ML__c >= :req.price
                ORDER BY Price_per_ML__c DESC, Listed_Date__c ASC
                LIMIT 100
            ]) {
                if (remaining <= 0) break;
                Decimal avail = buy.Remaining_Quantity_ML__c == null ? 0 : buy.Remaining_Quantity_ML__c;
                if (avail <= 0) continue;
                Decimal take = Math.min(avail, remaining);
                matchQty += take;
                matchPriceSum += take * buy.Price_per_ML__c;
                remaining -= take;
            }
        }

        Decimal matchPrice = matchQty > 0 ? (matchPriceSum / matchQty) : null;
        Decimal matchFee = matchQty > 0 ? BREService.calculateFee(direction, 'Standard', matchQty * matchPrice) : 0;
        Decimal orderQty = remaining > 0 ? remaining : 0;
        Decimal orderFee = orderQty > 0 ? BREService.calculateFee(direction, 'Standard', orderQty * req.price) : 0;

        String uuid = UUIDGenerator.newUUID();
        WEX_Quote__c quote = new WEX_Quote__c(
            Quote_UUID__c = uuid,
            Quote_Type__c = direction,
            Allocation_Account__c = req.allocationAccountId,
            Requested_Quantity__c = req.quantity,
            Requested_Price__c = req.price,
            Water_Type__c = req.waterType,
            Matching_Quantity__c = matchQty,
            Matching_Price__c = matchPrice,
            Matching_Fee__c = matchFee,
            Order_Quantity__c = orderQty,
            Order_Price__c = req.price,
            Order_Fee__c = orderFee,
            Status__c = 'Draft'
        );
        insert quote;

        resp.quoteUuid = uuid;
        resp.matchingQuantity = matchQty;
        resp.matchingPrice = matchPrice;
        resp.matchingFee = matchFee;
        resp.orderQuantity = orderQty;
        resp.orderPrice = req.price;
        resp.orderFee = orderFee;
        // Expires_At__c is a formula in the DB but we compute and return it here for the client
        resp.expiresAt = quote.CreatedDate == null
            ? System.now().addMinutes(SystemSettings.getInt('quote_expiry_minutes', 15))
            : quote.CreatedDate.addMinutes(SystemSettings.getInt('quote_expiry_minutes', 15));
        return resp;
    }
}
