/**
 * Allocation account queries: list allocations for an account, list entitlements for an allocation,
 * compute available balance, fetch encumbrances.
 */
public with sharing class AllocationAccountService {

    public class AllocationView {
        @AuraEnabled public String id;
        @AuraEnabled public String code;
        @AuraEnabled public String accountType;
        @AuraEnabled public Boolean isSuspended;
        @AuraEnabled public Decimal currentAllocationML;
        @AuraEnabled public Decimal availableBalanceML;
        @AuraEnabled public Map<String, Decimal> entitlementsByClass;
    }

    @AuraEnabled(cacheable=true)
    public static List<AllocationView> getAllocationsForAccount(Id accountId) {
        if (accountId == null) accountId = currentUserAccountId();
        if (accountId == null) return new List<AllocationView>();
        Map<Id, AllocationView> byId = new Map<Id, AllocationView>();
        for (WEX_Allocation_Account__c a : [
            SELECT Id, Allocation_Account_Code__c, Account_Type__c, Is_Suspended__c,
                   Current_Allocation_ML__c, Available_Balance_ML__c
            FROM WEX_Allocation_Account__c
            WHERE Account__c = :accountId
            WITH USER_MODE
            ORDER BY Allocation_Account_Code__c
        ]) {
            AllocationView v = new AllocationView();
            v.id = a.Id;
            v.code = a.Allocation_Account_Code__c;
            v.accountType = String.valueOf(a.Account_Type__c);
            v.isSuspended = a.Is_Suspended__c;
            v.currentAllocationML = a.Current_Allocation_ML__c;
            v.availableBalanceML = a.Available_Balance_ML__c;
            v.entitlementsByClass = new Map<String, Decimal>();
            byId.put(a.Id, v);
        }
        for (WEX_Entitlement__c e : [
            SELECT Allocation_Account__c, Entitlement_Class__c, Quantity_ML__c
            FROM WEX_Entitlement__c
            WHERE Allocation_Account__c IN :byId.keySet()
              AND Status__c = 'Active'
            WITH USER_MODE
        ]) {
            AllocationView v = byId.get(e.Allocation_Account__c);
            if (v == null) continue;
            String klass = String.valueOf(e.Entitlement_Class__c);
            Decimal existing = v.entitlementsByClass.containsKey(klass) ? v.entitlementsByClass.get(klass) : 0;
            v.entitlementsByClass.put(klass, existing + (e.Quantity_ML__c == null ? 0 : e.Quantity_ML__c));
        }
        return byId.values();
    }

    public static WEX_Allocation_Account__c getById(Id allocationId) {
        for (WEX_Allocation_Account__c a : [
            SELECT Id, Allocation_Account_Code__c, Account__c, Account_Type__c,
                   Is_Suspended__c, Trading_Enabled__c,
                   Current_Allocation_ML__c, Available_Balance_ML__c
            FROM WEX_Allocation_Account__c
            WHERE Id = :allocationId LIMIT 1
        ]) {
            return a;
        }
        return null;
    }

    public static List<WEX_Entitlement__c> getEntitlements(Id allocationId) {
        return [
            SELECT Id, Entitlement_Class__c, Quantity_ML__c, Status__c,
                   Start_Date__c, End_Date__c
            FROM WEX_Entitlement__c
            WHERE Allocation_Account__c = :allocationId
            ORDER BY Entitlement_Class__c
        ];
    }

    public static List<WEX_Encumbrance__c> getActiveEncumbrances(Id allocationId) {
        return [
            SELECT Id, Encumbrance_Type__c, Status__c, Reason__c, Dealing_Date__c
            FROM WEX_Encumbrance__c
            WHERE Allocation_Account__c = :allocationId
              AND Status__c = 'Active'
        ];
    }

    private static Id currentUserAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }
}
