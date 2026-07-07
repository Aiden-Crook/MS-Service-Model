/**
 * Marks WEX_Quote__c records past expiry as Expired.
 * Scheduled cron: every 5 min.
 */
public with sharing class QuoteExpiryScheduler implements Schedulable {
    public void execute(SchedulableContext ctx) {
        Database.executeBatch(new QuoteExpiryBatch(), 200);
    }
}
