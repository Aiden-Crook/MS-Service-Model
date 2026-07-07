public with sharing class WEXTransactionTriggerHandler {

    public static void onBeforeInsert(List<WEX_Transaction__c> newRecords) {
        Id currentSeasonId = getCurrentSeasonId();
        for (WEX_Transaction__c t : newRecords) {
            if (t.Trade_Date__c == null) t.Trade_Date__c = System.now();
            if (t.Status__c == null) t.Status__c = 'Pending';
            if (t.Reconciliation_Status__c == null) t.Reconciliation_Status__c = 'Pending';
            if (t.Season__c == null && currentSeasonId != null) t.Season__c = currentSeasonId;
        }
    }

    public static void onAfterInsert(List<WEX_Transaction__c> newRecords) {
        for (WEX_Transaction__c t : newRecords) {
            EventBus.publish(new OrderMatched__e(
                Transaction_ID__c = t.Id,
                Buy_Order_ID__c = t.Buy_Order__c,
                Sell_Order_ID__c = t.Sell_Order__c,
                Quantity_ML__c = t.Quantity_ML__c
            ));
        }
        TransactionSettlementService.enqueueSettlement(newRecords);
        AuditLogger.logBulk(newRecords, 'Created');
    }

    // Single SOQL per trigger invocation — never called per record
    private static Id getCurrentSeasonId() {
        List<WEX_Season__c> seasons = [
            SELECT Id FROM WEX_Season__c
            WHERE Is_Current__c = true
              AND Status__c = 'Active'
            LIMIT 1
        ];
        return seasons.isEmpty() ? null : seasons[0].Id;
    }
}
