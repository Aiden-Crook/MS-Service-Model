public with sharing class WEXSellOrderTriggerHandler {

    public static void onBeforeInsert(List<WEX_Sell_Order__c> newRecords) {
        for (WEX_Sell_Order__c o : newRecords) {
            if (o.Listed_Date__c == null) o.Listed_Date__c = System.now();
            if (o.Status__c == null) o.Status__c = 'Active';
            if (o.Fee_Amount__c == null) {
                Decimal amount = (o.Quantity_ML__c == null ? 0 : o.Quantity_ML__c)
                               * (o.Price_per_ML__c == null ? 0 : o.Price_per_ML__c);
                o.Fee_Amount__c = BREService.calculateFee('Sell', 'Standard', amount);
            }
        }
    }

    public static void onAfterInsert(List<WEX_Sell_Order__c> newRecords) {
        List<Id> ids = new List<Id>();
        for (WEX_Sell_Order__c o : newRecords) {
            if (o.Status__c == 'Active' || o.Status__c == 'Listed') {
                if (o.Quote__c == null) ids.add(o.Id);
                EventBus.publish(new OrderListed__e(
                    Order_ID__c = o.Id,
                    Order_Type__c = 'Sell',
                    Water_Type__c = String.valueOf(o.Water_Type__c),
                    Quantity_ML__c = o.Quantity_ML__c,
                    Price__c = o.Price_per_ML__c
                ));
            }
        }
        if (!ids.isEmpty()) System.enqueueJob(new OrderMatchingQueueable(null, ids));
        AuditLogger.logBulk(newRecords, 'Created');
    }

    public static void onAfterUpdate(List<WEX_Sell_Order__c> newRecords, Map<Id, SObject> oldMap) {
        AuditLogger.logUpdate(newRecords, oldMap);
    }
}
