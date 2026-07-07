trigger WEX_Encumbrance_Trigger on WEX_Encumbrance__c (after insert, after update) {
    if (Trigger.isAfter && Trigger.isInsert) WEXEncumbranceTriggerHandler.onAfterInsert(Trigger.new);
    if (Trigger.isAfter && Trigger.isUpdate) WEXEncumbranceTriggerHandler.onAfterUpdate(Trigger.new, Trigger.oldMap);
}
