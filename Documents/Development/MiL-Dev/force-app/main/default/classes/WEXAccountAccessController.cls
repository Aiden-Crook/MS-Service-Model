public without sharing class WEXAccountAccessController {

    @AuraEnabled(cacheable=true)
    public static Boolean isCustomerAccountOwner(Id landOrWaterAccountId) {
        return false;
    }

    @AuraEnabled(cacheable=true)
    public static List<Account_Access__c> getCompanyAccessList(Id landOrWaterAccountId) {
        return new List<Account_Access__c>();
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getCompanyAccounts(Id landOrWaterAccountId) {
        return new List<Map<String, String>>();
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, String> findPersonByEmail(Id landOrWaterAccountId, String email) {
        return null;
    }

    @AuraEnabled
    public static void grantAccess(
        Id landOrWaterAccountId, Id targetPersonAccountId,
        Map<String, Boolean> flags, Date accessExpiry
    ) {}

    @AuraEnabled
    public static void updateAccessFlags(
        Id landOrWaterAccountId, Id recordId, Map<String, Boolean> flags, Date accessExpiry
    ) {}

    @AuraEnabled
    public static void revokeAccess(Id landOrWaterAccountId, Id recordId) {}
}
