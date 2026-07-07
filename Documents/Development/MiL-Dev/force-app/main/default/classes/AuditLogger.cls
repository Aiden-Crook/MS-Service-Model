/**
 * Writes WEX_Audit_Log__c records for sensitive object changes.
 * Trigger handlers call AuditLogger.logBulk(records, action) on after-insert/update/delete.
 */
public with sharing class AuditLogger {

    public static void logBulk(List<SObject> records, String action) {
        if (records == null || records.isEmpty()) return;
        List<WEX_Audit_Log__c> logs = new List<WEX_Audit_Log__c>();
        String objectName = records[0].getSObjectType().getDescribe().getName();
        DateTime now = System.now();
        Id userId = UserInfo.getUserId();
        for (SObject rec : records) {
            logs.add(new WEX_Audit_Log__c(
                Object_Name__c = objectName,
                Record_Id__c = (Id) rec.get('Id'),
                Action__c = action,
                User__c = userId,
                Timestamp__c = now
            ));
        }
        Database.insert(logs, false);
    }

    public static void logUpdate(List<SObject> newRecords, Map<Id, SObject> oldMap) {
        if (newRecords == null || newRecords.isEmpty()) return;
        List<WEX_Audit_Log__c> logs = new List<WEX_Audit_Log__c>();
        String objectName = newRecords[0].getSObjectType().getDescribe().getName();
        DateTime now = System.now();
        Id userId = UserInfo.getUserId();
        Map<String, Schema.SObjectField> fieldMap = newRecords[0].getSObjectType().getDescribe().fields.getMap();
        for (SObject rec : newRecords) {
            SObject oldRec = oldMap.get((Id) rec.get('Id'));
            Map<String, Object> changes = new Map<String, Object>();
            for (String f : fieldMap.keySet()) {
                Object oldVal = oldRec.get(f);
                Object newVal = rec.get(f);
                if (oldVal != newVal) {
                    changes.put(f, new Map<String, Object>{
                        'old' => oldVal,
                        'new' => newVal
                    });
                }
            }
            if (changes.isEmpty()) continue;
            logs.add(new WEX_Audit_Log__c(
                Object_Name__c = objectName,
                Record_Id__c = (Id) rec.get('Id'),
                Action__c = 'Updated',
                Changed_Fields__c = JSON.serialize(changes).left(32000),
                User__c = userId,
                Timestamp__c = now
            ));
        }
        if (!logs.isEmpty()) Database.insert(logs, false);
    }
}
