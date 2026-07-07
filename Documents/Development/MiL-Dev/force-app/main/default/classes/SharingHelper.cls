/**
 * Apex managed sharing for WEX_Allocation_Account__c via WEX_Allocation_Relationship__c.
 * When a delegation or broker authorisation is added/removed, share the parent allocation
 * with the secondary account's portal users (Read access).
 *
 * Uses the custom Apex sharing reason `Delegation` declared on WEX_Allocation_Account__c.
 * Salesforce exposes this as RowCause.Delegation__c on the share object.
 */
public with sharing class SharingHelper {

    public static void shareForRelationships(List<WEX_Allocation_Relationship__c> newRels) {
        if (newRels == null || newRels.isEmpty()) return;
        Set<Id> secondaryAccountIds = new Set<Id>();
        Map<Id, Id> relToAllocation = new Map<Id, Id>();
        Map<Id, Id> relToSecondary = new Map<Id, Id>();

        for (WEX_Allocation_Relationship__c r : newRels) {
            String relType = String.valueOf(r.Relationship_Type__c);
            if (relType == 'Delegation' || relType == 'Broker_Authorisation') {
                secondaryAccountIds.add(r.Secondary_Account__c);
                relToAllocation.put(r.Id, r.Allocation_Account__c);
                relToSecondary.put(r.Id, r.Secondary_Account__c);
            }
        }
        if (secondaryAccountIds.isEmpty()) return;

        Map<Id, List<Id>> accountToUsers = new Map<Id, List<Id>>();
        for (User u : [
            SELECT Id, AccountId FROM User
            WHERE AccountId IN :secondaryAccountIds
              AND IsActive = true
              AND IsPortalEnabled = true
        ]) {
            if (!accountToUsers.containsKey(u.AccountId)) {
                accountToUsers.put(u.AccountId, new List<Id>());
            }
            accountToUsers.get(u.AccountId).add(u.Id);
        }

        List<WEX_Allocation_Account__Share> shares = new List<WEX_Allocation_Account__Share>();
        for (Id relId : relToAllocation.keySet()) {
            Id secondaryAccountId = relToSecondary.get(relId);
            List<Id> userIds = accountToUsers.get(secondaryAccountId);
            if (userIds == null) continue;
            for (Id uid : userIds) {
                shares.add(new WEX_Allocation_Account__Share(
                    ParentId = relToAllocation.get(relId),
                    UserOrGroupId = uid,
                    AccessLevel = 'Read',
                    RowCause = Schema.WEX_Allocation_Account__Share.RowCause.Delegation__c
                ));
            }
        }
        Database.insert(shares, false);
    }

    public static void revokeForRelationships(List<WEX_Allocation_Relationship__c> deletedRels) {
        if (deletedRels == null || deletedRels.isEmpty()) return;
        Set<Id> allocIds = new Set<Id>();
        Set<Id> secAccountIds = new Set<Id>();
        for (WEX_Allocation_Relationship__c r : deletedRels) {
            allocIds.add(r.Allocation_Account__c);
            secAccountIds.add(r.Secondary_Account__c);
        }

        Set<Id> userIds = new Set<Id>();
        for (User u : [SELECT Id FROM User WHERE AccountId IN :secAccountIds]) {
            userIds.add(u.Id);
        }

        List<WEX_Allocation_Account__Share> toDelete = [
            SELECT Id FROM WEX_Allocation_Account__Share
            WHERE ParentId IN :allocIds
              AND UserOrGroupId IN :userIds
              AND RowCause = :Schema.WEX_Allocation_Account__Share.RowCause.Delegation__c
        ];
        if (!toDelete.isEmpty()) Database.delete(toDelete, false);
    }
}
