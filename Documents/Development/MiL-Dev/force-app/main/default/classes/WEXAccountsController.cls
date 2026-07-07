public with sharing class WEXAccountsController {

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getAccountSummary(Id accountId) {
        try {
            Account a = [
                SELECT Name, Preferred_Name__c, Status__c, LRNO__c, Area__c,
                       Available_Water_Allocation__c, Water_Allocation__c,
                       Water_Entitlements__c, Delivery_Entitlements__c, Shares__c,
                       Water_Entitlement_Class__c, ABN__c, ACN__c
                FROM Account WHERE Id = :accountId WITH USER_MODE LIMIT 1
            ];
            return new Map<String, Object>{
                'id'                       => a.Id,
                'name'                     => a.Name != null ? a.Name : '',
                'preferredName'            => a.Preferred_Name__c != null ? a.Preferred_Name__c : '',
                'status'                   => a.Status__c != null ? a.Status__c : '',
                'lrno'                     => a.LRNO__c != null ? a.LRNO__c : '',
                'area'                     => a.Area__c,
                'availableWaterAllocation' => a.Available_Water_Allocation__c,
                'waterAllocation'          => a.Water_Allocation__c,
                'waterEntitlements'        => a.Water_Entitlements__c,
                'deliveryEntitlements'     => a.Delivery_Entitlements__c,
                'shares'                   => a.Shares__c,
                'entitlementClass'         => a.Water_Entitlement_Class__c != null ? a.Water_Entitlement_Class__c : '',
                'abn'                      => a.ABN__c != null ? a.ABN__c : '',
                'acn'                      => a.ACN__c != null ? a.ACN__c : ''
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load account summary.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, Object>> getAccessibleAccountsList() {
        try {
            List<Map<String, Object>> result = new List<Map<String, Object>>();
            User u = [SELECT ContactId, AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
            if (u.ContactId == null) return result;

            List<AccountContactRelation> relations = [
                SELECT AccountId, Account.Name, Account.LRNO__c, Account.Status__c,
                       Account.Area__c, Account.Water_Entitlements__c, Account.Shares__c
                FROM AccountContactRelation
                WHERE ContactId = :u.ContactId AND IsActive = true
                ORDER BY Account.Name LIMIT 50
            ];

            if (!relations.isEmpty()) {
                for (AccountContactRelation acr : relations) {
                    result.add(new Map<String, Object>{
                        'id'               => acr.AccountId,
                        'name'             => acr.Account.Name != null ? acr.Account.Name : '',
                        'lrno'             => acr.Account.LRNO__c != null ? acr.Account.LRNO__c : '',
                        'status'           => acr.Account.Status__c != null ? acr.Account.Status__c : '',
                        'area'             => acr.Account.Area__c,
                        'waterEntitlements'=> acr.Account.Water_Entitlements__c,
                        'shares'           => acr.Account.Shares__c
                    });
                }
            } else if (u.AccountId != null) {
                Account a = [
                    SELECT Name, LRNO__c, Status__c, Area__c, Water_Entitlements__c, Shares__c
                    FROM Account WHERE Id = :u.AccountId WITH USER_MODE LIMIT 1
                ];
                result.add(new Map<String, Object>{
                    'id'               => u.AccountId,
                    'name'             => a.Name != null ? a.Name : '',
                    'lrno'             => a.LRNO__c != null ? a.LRNO__c : '',
                    'status'           => a.Status__c != null ? a.Status__c : '',
                    'area'             => a.Area__c,
                    'waterEntitlements'=> a.Water_Entitlements__c,
                    'shares'           => a.Shares__c
                });
            }
            return result;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load accounts list.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getRecentActivity(Id accountId) {
        try {
            List<Map<String, String>> cases = new List<Map<String, String>>();
            for (Case c : [
                SELECT CaseNumber, Type, External_Status__c, CreatedDate
                FROM Case WHERE AccountId = :accountId WITH USER_MODE
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                cases.add(new Map<String, String>{
                    'caseNumber' => c.CaseNumber != null ? c.CaseNumber : '',
                    'type'       => c.Type != null ? c.Type : '',
                    'status'     => c.External_Status__c != null ? c.External_Status__c : '',
                    'date'       => String.valueOf(c.CreatedDate.date())
                });
            }

            List<Map<String, String>> orders = new List<Map<String, String>>();
            for (Water_Order__c wo : [
                SELECT Name, Status__c, Start_Date__c
                FROM Water_Order__c WHERE Water_Account__c = :accountId WITH USER_MODE
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                orders.add(new Map<String, String>{
                    'name'   => wo.Name != null ? wo.Name : '',
                    'status' => wo.Status__c != null ? wo.Status__c : '',
                    'date'   => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : ''
                });
            }

            List<Map<String, String>> trades = new List<Map<String, String>>();
            for (Trade__c t : [
                SELECT Name, Type__c, Status__c, CreatedDate
                FROM Trade__c WHERE Account__c = :accountId WITH USER_MODE
                ORDER BY CreatedDate DESC LIMIT 3
            ]) {
                trades.add(new Map<String, String>{
                    'name'   => t.Name != null ? t.Name : '',
                    'type'   => t.Type__c != null ? t.Type__c : '',
                    'status' => t.Status__c != null ? t.Status__c : '',
                    'date'   => String.valueOf(t.CreatedDate.date())
                });
            }

            return new Map<String, Object>{
                'cases'  => cases,
                'orders' => orders,
                'trades' => trades
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load recent activity.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getWaterAccountDetail(Id accountId) {
        try {
            Account a = [
                SELECT Name, Preferred_Name__c, Status__c, LRNO__c, Area__c,
                       Available_Water_Allocation__c, Water_Allocation__c,
                       Water_Entitlements__c, Delivery_Entitlements__c, Shares__c,
                       Water_Entitlement_Class__c, ABN__c, ACN__c,
                       Banned_From_Exchange__c
                FROM Account WHERE Id = :accountId WITH USER_MODE LIMIT 1
            ];
            return new Map<String, Object>{
                'id'                       => a.Id,
                'name'                     => a.Name != null ? a.Name : '',
                'preferredName'            => a.Preferred_Name__c != null ? a.Preferred_Name__c : '',
                'status'                   => a.Status__c != null ? a.Status__c : '',
                'lrno'                     => a.LRNO__c != null ? a.LRNO__c : '',
                'area'                     => a.Area__c,
                'availableWaterAllocation' => a.Available_Water_Allocation__c,
                'waterAllocation'          => a.Water_Allocation__c,
                'waterEntitlements'        => a.Water_Entitlements__c,
                'deliveryEntitlements'     => a.Delivery_Entitlements__c,
                'shares'                   => a.Shares__c,
                'entitlementClass'         => a.Water_Entitlement_Class__c != null ? a.Water_Entitlement_Class__c : '',
                'bannedFromExchange'       => a.Banned_From_Exchange__c
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load account detail.');
        }
    }
}
