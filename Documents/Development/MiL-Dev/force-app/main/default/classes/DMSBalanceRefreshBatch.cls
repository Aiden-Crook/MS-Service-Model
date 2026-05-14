/**
 * Refresh cached DMS balances for active allocation accounts.
 * Scheduled cron: every 6 hours.
 */
public with sharing class DMSBalanceRefreshBatch implements Database.Batchable<SObject>, Database.AllowsCallouts, Schedulable {
    public void execute(SchedulableContext ctx) {
        Database.executeBatch(this, 50);
    }
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator([
            SELECT Id, Allocation_Account_Code__c
            FROM WEX_Allocation_Account__c
            WHERE Trading_Enabled__c = true
              AND Archive_Date__c = null
        ]);
    }
    public void execute(Database.BatchableContext bc, List<WEX_Allocation_Account__c> scope) {
        for (WEX_Allocation_Account__c a : scope) {
            try {
                DMSService.getBalance(a.Allocation_Account_Code__c);
            } catch (Exception e) {
                System.debug(LoggingLevel.WARN, 'DMS balance refresh failed for ' + a.Allocation_Account_Code__c);
            }
        }
    }
    public void finish(Database.BatchableContext bc) {}
}
