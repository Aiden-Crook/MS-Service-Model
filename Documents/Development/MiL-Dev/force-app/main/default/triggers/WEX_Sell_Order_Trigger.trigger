trigger WEX_Sell_Order_Trigger on WEX_Sell_Order__c (before insert, after insert, before update, after update) {
    if (Trigger.isBefore && Trigger.isInsert) WEXSellOrderTriggerHandler.onBeforeInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isInsert) WEXSellOrderTriggerHandler.onAfterInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isUpdate) WEXSellOrderTriggerHandler.onAfterUpdate(Trigger.new, Trigger.oldMap);
}
