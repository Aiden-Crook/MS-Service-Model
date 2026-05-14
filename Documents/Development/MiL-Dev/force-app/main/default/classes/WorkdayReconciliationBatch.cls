/**
 * Daily reconciliation: poll Workday for each Submitted document, transition Posted/Reconciled.
 * Scheduled cron: daily 6 AM.
 *
 * TODO: actual Workday status poll requires Get_Customer_Invoices / Get_Supplier_Invoices.
 */
public with sharing class WorkdayReconciliationBatch implements Database.Batchable<SObject>, Database.AllowsCallouts, Schedulable {
    public void execute(SchedulableContext ctx) {
        Database.executeBatch(this, 100);
    }
    public Database.QueryLocator start(Database.BatchableContext bc) {
        return Database.getQueryLocator([
            SELECT Id, Workday_Doc_ID__c, Document_Type__c, Status__c
            FROM WEX_Workday_Document__c
            WHERE Status__c = 'Submitted'
        ]);
    }
    public void execute(Database.BatchableContext bc, List<WEX_Workday_Document__c> scope) {
        // TODO: poll Workday for each doc; flip to Posted/Reconciled or leave as Submitted
        for (WEX_Workday_Document__c d : scope) {
            // Placeholder: assume posted after one day
            if (d.Status__c == 'Submitted') {
                d.Status__c = 'Posted';
                d.Posted_Date__c = System.now();
            }
        }
        update scope;
    }
    public void finish(Database.BatchableContext bc) {}
}
