public without sharing class WEXAccountAccessController {

    private static final Set<String> EDITABLE_FLAG_FIELDS = new Set<String>{
        'View_Cases__c', 'Create_Cases__c',
        'View_Water_Orders__c', 'Create_Water_Orders__c',
        'View_Trades__c', 'Create_Trades__c', 'Create_Transfers__c',
        'View_Invoices__c', 'Receive_Invoices__c', 'Limited__c'
    };

    private static Id currentAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }

    private static Id resolveCompanyId(Id landOrWaterAccountId) {
        List<Account_Access__c> rows = [
            SELECT Account__c FROM Account_Access__c
            WHERE Land_Account__c = :landOrWaterAccountId OR Water_Account__c = :landOrWaterAccountId
            LIMIT 1
        ];
        return rows.isEmpty() ? null : rows[0].Account__c;
    }

    @AuraEnabled(cacheable=true)
    public static Boolean isCustomerAccountOwner(Id landOrWaterAccountId) {
        Id companyId = resolveCompanyId(landOrWaterAccountId);
        if (companyId == null) return false;
        Id personId = currentAccountId();
        if (personId == null) return false;
        return ![
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :personId AND Account__c = :companyId AND Customer_Account_Owner__c = true
            LIMIT 1
        ].isEmpty();
    }

    private static void assertOwner(Id landOrWaterAccountId) {
        if (!isCustomerAccountOwner(landOrWaterAccountId)) {
            throw new AuraHandledException('Access denied.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<Account_Access__c> getCompanyAccessList(Id landOrWaterAccountId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);
        return [
            SELECT Id, PersonAccount__c, PersonAccount__r.Name, PersonAccount__r.PersonEmail,
                   Land_Account__c, Land_Account__r.Name,
                   Water_Account__c, Water_Account__r.Name,
                   Limited__c, Access_Expiry__c,
                   View_Cases__c, Create_Cases__c,
                   View_Water_Orders__c, Create_Water_Orders__c,
                   View_Trades__c, Create_Trades__c, Create_Transfers__c,
                   View_Invoices__c, Receive_Invoices__c,
                   Customer_Account_Owner__c
            FROM Account_Access__c
            WHERE Account__c = :companyId
            ORDER BY PersonAccount__r.Name
        ];
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getCompanyAccounts(Id landOrWaterAccountId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        Set<Id> accountIds = new Set<Id>();
        for (Account_Access__c aa : [
            SELECT Land_Account__c, Water_Account__c FROM Account_Access__c WHERE Account__c = :companyId
        ]) {
            if (aa.Land_Account__c != null) accountIds.add(aa.Land_Account__c);
            if (aa.Water_Account__c != null) accountIds.add(aa.Water_Account__c);
        }

        List<Map<String, String>> result = new List<Map<String, String>>();
        for (Account acc : [SELECT Name FROM Account WHERE Id IN :accountIds ORDER BY Name]) {
            result.add(new Map<String, String>{ 'id' => acc.Id, 'name' => acc.Name });
        }
        return result;
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, String> findPersonByEmail(Id landOrWaterAccountId, String email) {
        assertOwner(landOrWaterAccountId);
        List<Account> people = [
            SELECT Id, Name FROM Account
            WHERE IsPersonAccount = true AND PersonEmail = :email
            LIMIT 1
        ];
        if (people.isEmpty()) return null;
        return new Map<String, String>{ 'id' => people[0].Id, 'name' => people[0].Name };
    }

    @AuraEnabled
    public static void grantAccess(
        Id landOrWaterAccountId, Id targetPersonAccountId,
        Map<String, Boolean> flags, Date accessExpiry
    ) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        Boolean dup = ![
            SELECT Id FROM Account_Access__c
            WHERE PersonAccount__c = :targetPersonAccountId
              AND (Land_Account__c = :landOrWaterAccountId OR Water_Account__c = :landOrWaterAccountId)
            LIMIT 1
        ].isEmpty();
        if (dup) {
            throw new AuraHandledException('This person already has access to this account.');
        }

        Account target = [SELECT RecordType.DeveloperName FROM Account WHERE Id = :landOrWaterAccountId LIMIT 1];
        Boolean isWater = target.RecordType.DeveloperName == 'Water_Only_Account';

        Account_Access__c newAccess = new Account_Access__c(
            RecordTypeId     = Schema.SObjectType.Account_Access__c.getRecordTypeInfosByDeveloperName()
                                   .get(isWater ? 'Water_Account_Access' : 'Land_Ownership').getRecordTypeId(),
            PersonAccount__c = targetPersonAccountId,
            Account__c       = companyId,
            Access_Expiry__c = accessExpiry
        );
        if (isWater) {
            newAccess.Water_Account__c = landOrWaterAccountId;
        } else {
            newAccess.Land_Account__c = landOrWaterAccountId;
        }
        applyFlags(newAccess, flags);

        try {
            insert newAccess;
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    @AuraEnabled
    public static void updateAccessFlags(
        Id landOrWaterAccountId, Id recordId, Map<String, Boolean> flags, Date accessExpiry
    ) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        List<Account_Access__c> existing = [
            SELECT Id FROM Account_Access__c WHERE Id = :recordId AND Account__c = :companyId LIMIT 1
        ];
        if (existing.isEmpty()) {
            throw new AuraHandledException('Access denied.');
        }

        Account_Access__c rec = new Account_Access__c(Id = recordId, Access_Expiry__c = accessExpiry);
        applyFlags(rec, flags);

        try {
            update rec;
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    @AuraEnabled
    public static void revokeAccess(Id landOrWaterAccountId, Id recordId) {
        assertOwner(landOrWaterAccountId);
        Id companyId = resolveCompanyId(landOrWaterAccountId);

        List<Account_Access__c> existing = [
            SELECT Id, Customer_Account_Owner__c FROM Account_Access__c
            WHERE Id = :recordId AND Account__c = :companyId LIMIT 1
        ];
        if (existing.isEmpty()) {
            throw new AuraHandledException('Access denied.');
        }
        if (existing[0].Customer_Account_Owner__c) {
            throw new AuraHandledException('Owner access cannot be revoked here — contact Murray Irrigation support.');
        }

        try {
            delete existing[0];
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    private static void applyFlags(Account_Access__c rec, Map<String, Boolean> flags) {
        if (flags == null) return;
        Map<String, Schema.SObjectField> fieldMap = Account_Access__c.SObjectType.getDescribe().fields.getMap();
        for (String key : flags.keySet()) {
            if (!EDITABLE_FLAG_FIELDS.contains(key)) continue;
            Schema.SObjectField f = fieldMap.get(key.toLowerCase());
            if (f == null) continue;
            rec.put(f, flags.get(key));
        }
    }
}
