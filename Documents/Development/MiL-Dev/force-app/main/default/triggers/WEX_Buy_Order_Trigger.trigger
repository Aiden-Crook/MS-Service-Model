trigger WEX_Buy_Order_Trigger on WEX_Buy_Order__c (before insert, after insert, before update, after update) {
    if (Trigger.isBefore && Trigger.isInsert) WEXBuyOrderTriggerHandler.onBeforeInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isInsert) WEXBuyOrderTriggerHandler.onAfterInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isUpdate) WEXBuyOrderTriggerHandler.onAfterUpdate(Trigger.new, Trigger.oldMap);
}
