public with sharing class WEXEncumbranceTriggerHandler {

    public static void onAfterInsert(List<WEX_Encumbrance__c> newRecords) {
        for (WEX_Encumbrance__c e : newRecords) {
            if (e.Status__c == 'Active') {
                EventBus.publish(new SuspensionApplied__e(
                    Allocation_Account_ID__c = e.Allocation_Account__c,
                    Encumbrance_Type__c = String.valueOf(e.Encumbrance_Type__c),
                    Reason__c = e.Reason__c == null ? '' : e.Reason__c.left(255)
                ));
            }
        }
        propagateSuspensionInfo(newRecords);
        AuditLogger.logBulk(newRecords, 'Created');
    }

    public static void onAfterUpdate(List<WEX_Encumbrance__c> newRecords, Map<Id, SObject> oldMap) {
        propagateSuspensionInfo(newRecords);
        AuditLogger.logUpdate(newRecords, oldMap);
    }

    /**
     * Populate the parent allocation's Suspension_Reason__c / Suspension_Date__c
     * with details of the earliest active encumbrance.
     */
    private static void propagateSuspensionInfo(List<WEX_Encumbrance__c> records) {
        Set<Id> allocIds = new Set<Id>();
        for (WEX_Encumbrance__c e : records) allocIds.add(e.Allocation_Account__c);
        if (allocIds.isEmpty()) return;

        Map<Id, WEX_Encumbrance__c> earliestByAlloc = new Map<Id, WEX_Encumbrance__c>();
        for (WEX_Encumbrance__c e : [
            SELECT Id, Allocation_Account__c, Reason__c, Dealing_Date__c
            FROM WEX_Encumbrance__c
            WHERE Allocation_Account__c IN :allocIds
              AND Status__c = 'Active'
            ORDER BY Dealing_Date__c ASC
        ]) {
            if (!earliestByAlloc.containsKey(e.Allocation_Account__c)) {
                earliestByAlloc.put(e.Allocation_Account__c, e);
            }
        }

        List<WEX_Allocation_Account__c> updates = new List<WEX_Allocation_Account__c>();
        for (Id allocId : allocIds) {
            WEX_Encumbrance__c earliest = earliestByAlloc.get(allocId);
            updates.add(new WEX_Allocation_Account__c(
                Id = allocId,
                Suspension_Reason__c = earliest == null ? null : earliest.Reason__c,
                Suspension_Date__c = earliest == null ? null : earliest.Dealing_Date__c.date()
            ));
        }
        if (!updates.isEmpty()) update updates;
    }
}
