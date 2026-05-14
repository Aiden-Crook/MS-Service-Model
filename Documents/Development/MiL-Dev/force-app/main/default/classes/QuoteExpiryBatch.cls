public with sharing class QuoteExpiryBatch implements Database.Batchable<SObject> {
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator([
            SELECT Id FROM WEX_Quote__c
            WHERE Status__c = 'Draft' AND Expires_At__c < :System.now()
        ]);
    }
    public void execute(Database.BatchableContext bc, List<WEX_Quote__c> scope) {
        for (WEX_Quote__c q : scope) q.Status__c = 'Expired';
        update scope;
    }
    public void finish(Database.BatchableContext bc) {}
}
