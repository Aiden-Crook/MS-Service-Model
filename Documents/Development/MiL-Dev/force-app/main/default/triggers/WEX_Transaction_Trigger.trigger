trigger WEX_Transaction_Trigger on WEX_Transaction__c (before insert, after insert) {
    if (Trigger.isBefore && Trigger.isInsert) WEXTransactionTriggerHandler.onBeforeInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isInsert) WEXTransactionTriggerHandler.onAfterInsert(Trigger.new);
}
