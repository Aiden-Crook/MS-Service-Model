/**
 * Batchable used purely as a delayed-execution wrapper for retrying SettlementQueueable.
 * scheduleBatch lets us defer Queueable enqueue by N minutes.
 */
public with sharing class SettlementRetryBatch implements Database.Batchable<SObject>, Database.AllowsCallouts {
    private List<Id> transactionIds;
    private Integer retryCount;

    public SettlementRetryBatch(List<Id> transactionIds, Integer retryCount) {
        this.transactionIds = transactionIds;
        this.retryCount = retryCount;
    }

    public Iterable<SObject> start(Database.BatchableContext bc) {
        return [SELECT Id FROM WEX_Transaction__c WHERE Id IN :transactionIds];
    }

    public void execute(Database.BatchableContext bc, List<SObject> scope) {
        // No-op — we just want the delayed callback
    }

    public void finish(Database.BatchableContext bc) {
        System.enqueueJob(new SettlementQueueable(transactionIds, retryCount));
    }
}
