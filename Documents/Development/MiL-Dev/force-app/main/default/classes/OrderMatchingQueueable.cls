/**
 * After-insert matching attempt for direct-listed orders (not from a quote).
 * Tries to opportunistically match a newly-listed order against the opposite book.
 */
public with sharing class OrderMatchingQueueable implements Queueable {
    private List<Id> buyOrderIds;
    private List<Id> sellOrderIds;

    public OrderMatchingQueueable(List<Id> buyOrderIds, List<Id> sellOrderIds) {
        this.buyOrderIds = buyOrderIds;
        this.sellOrderIds = sellOrderIds;
    }

    public void execute(QueueableContext ctx) {
        if (buyOrderIds != null && !buyOrderIds.isEmpty()) matchBuyOrders();
        if (sellOrderIds != null && !sellOrderIds.isEmpty()) matchSellOrders();
    }

    private void matchBuyOrders() {
        List<WEX_Transaction__c> toInsert = new List<WEX_Transaction__c>();
        for (WEX_Buy_Order__c buy : [
            SELECT Id, Water_Type__c, Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c
            FROM WEX_Buy_Order__c
            WHERE Id IN :buyOrderIds
              AND Status__c IN ('Listed', 'Active')
            FOR UPDATE
        ]) {
            Decimal remaining = buy.Remaining_Quantity_ML__c == null ? 0 : buy.Remaining_Quantity_ML__c;
            if (remaining <= 0) continue;
            for (WEX_Sell_Order__c sell : [
                SELECT Id, Quantity_ML__c, Filled_Quantity_ML__c, Price_per_ML__c
                FROM WEX_Sell_Order__c
                WHERE Water_Type__c = :buy.Water_Type__c
                  AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                  AND Price_per_ML__c <= :buy.Price_per_ML__c
                ORDER BY Price_per_ML__c ASC, Listed_Date__c ASC
                LIMIT 50
            ]) {
                if (remaining <= 0) break;
                Decimal avail = sell.Quantity_ML__c - (sell.Filled_Quantity_ML__c == null ? 0 : sell.Filled_Quantity_ML__c);
                if (avail <= 0) continue;
                Decimal take = Math.min(avail, remaining);
                toInsert.add(new WEX_Transaction__c(
                    Buy_Order__c = buy.Id,
                    Sell_Order__c = sell.Id,
                    Trade_Date__c = System.now(),
                    Water_Type__c = buy.Water_Type__c,
                    Quantity_ML__c = take,
                    Unit_Price__c = sell.Price_per_ML__c,
                    Status__c = 'Pending'
                ));
                remaining -= take;
            }
        }
        if (!toInsert.isEmpty()) insert toInsert;
    }

    private void matchSellOrders() {
        List<WEX_Transaction__c> toInsert = new List<WEX_Transaction__c>();
        for (WEX_Sell_Order__c sell : [
            SELECT Id, Water_Type__c, Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c
            FROM WEX_Sell_Order__c
            WHERE Id IN :sellOrderIds
              AND Status__c IN ('Listed', 'Active')
            FOR UPDATE
        ]) {
            Decimal remaining = sell.Remaining_Quantity_ML__c == null ? 0 : sell.Remaining_Quantity_ML__c;
            if (remaining <= 0) continue;
            for (WEX_Buy_Order__c buy : [
                SELECT Id, Quantity_ML__c, Filled_Quantity_ML__c, Price_per_ML__c
                FROM WEX_Buy_Order__c
                WHERE Water_Type__c = :sell.Water_Type__c
                  AND Status__c IN ('Listed', 'Active', 'Part_Filled')
                  AND Price_per_ML__c >= :sell.Price_per_ML__c
                ORDER BY Price_per_ML__c DESC, Listed_Date__c ASC
                LIMIT 50
            ]) {
                if (remaining <= 0) break;
                Decimal avail = buy.Quantity_ML__c - (buy.Filled_Quantity_ML__c == null ? 0 : buy.Filled_Quantity_ML__c);
                if (avail <= 0) continue;
                Decimal take = Math.min(avail, remaining);
                toInsert.add(new WEX_Transaction__c(
                    Buy_Order__c = buy.Id,
                    Sell_Order__c = sell.Id,
                    Trade_Date__c = System.now(),
                    Water_Type__c = sell.Water_Type__c,
                    Quantity_ML__c = take,
                    Unit_Price__c = buy.Price_per_ML__c,
                    Status__c = 'Pending'
                ));
                remaining -= take;
            }
        }
        if (!toInsert.isEmpty()) insert toInsert;
    }
}
