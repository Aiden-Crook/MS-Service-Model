/**
 * Settlement orchestration. Called from trigger on WEX_Transaction__c after insert.
 * Enqueues SettlementQueueable which does the actual DMS + Workday work async.
 */
public with sharing class TransactionSettlementService {

    public static void enqueueSettlement(List<WEX_Transaction__c> txns) {
        if (txns == null || txns.isEmpty()) return;
        Set<Id> txnIds = new Set<Id>();
        for (WEX_Transaction__c t : txns) {
            if (t.Status__c == 'Pending') txnIds.add(t.Id);
        }
        if (!txnIds.isEmpty()) {
            System.enqueueJob(new SettlementQueueable(new List<Id>(txnIds), 0));
        }
    }
}
