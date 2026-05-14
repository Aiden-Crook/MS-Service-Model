trigger WEX_Allocation_Relationship_Trigger on WEX_Allocation_Relationship__c (after insert, after update, after delete) {
    if (Trigger.isAfter && Trigger.isInsert) SharingHelper.shareForRelationships(Trigger.new);
    if (Trigger.isAfter && Trigger.isUpdate) {
        // Re-sync sharing on relationship change
        SharingHelper.revokeForRelationships(Trigger.old);
        SharingHelper.shareForRelationships(Trigger.new);
    }
    if (Trigger.isAfter && Trigger.isDelete) SharingHelper.revokeForRelationships(Trigger.old);
}
