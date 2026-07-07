/**
 * Deletes WEX_Audit_Log__c records older than 180 days.
 * Big Object archive (WEX_Audit_Log_Archive__b) is a Phase 3 follow-up.
 * Scheduled cron: daily 2 AM.
 */
public with sharing class AuditLogArchiveBatch implements Database.Batchable<SObject>, Schedulable {
    public void execute(SchedulableContext ctx) {
        Database.executeBatch(this, 500);
    }
    public Database.QueryLocator start(Database.BatchableContext bc) {
        DateTime cutoff = System.now().addDays(-180);
        return Database.getQueryLocator([
            SELECT Id FROM WEX_Audit_Log__c WHERE Timestamp__c < :cutoff
        ]);
    }
    public void execute(Database.BatchableContext bc, List<WEX_Audit_Log__c> scope) {
        // TODO: insert into WEX_Audit_Log_Archive__b before delete (Big Object work)
        delete scope;
    }
    public void finish(Database.BatchableContext bc) {}
}
