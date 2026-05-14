public with sharing class WEXQuoteTriggerHandler {
    public static void onBeforeInsert(List<WEX_Quote__c> newRecords) {
        for (WEX_Quote__c q : newRecords) {
            if (String.isBlank(q.Quote_UUID__c)) q.Quote_UUID__c = UUIDGenerator.newUUID();
            if (q.Status__c == null) q.Status__c = 'Draft';
        }
    }
}
