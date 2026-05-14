trigger WEX_Quote_Trigger on WEX_Quote__c (before insert) {
    if (Trigger.isBefore && Trigger.isInsert) {
        WEXQuoteTriggerHandler.onBeforeInsert(Trigger.new);
    }
}
