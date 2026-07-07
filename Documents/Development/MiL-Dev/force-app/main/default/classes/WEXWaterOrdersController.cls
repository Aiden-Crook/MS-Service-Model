// without sharing: portal users access water orders via Account_Access__c, not sharing rules.
// Access control is enforced programmatically via isAccountAccessible().
public without sharing class WEXWaterOrdersController {

    private static Boolean isAccountAccessible(Id accountId) {
        List<User> users = [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (users.isEmpty()) return false;
        User u = users[0];
        // Internal users have no AccountId — allow unrestricted access
        if (u.AccountId == null) return true;
        return ![SELECT Id FROM Account_Access__c
                 WHERE PersonAccount__c = :u.AccountId
                 AND (Land_Account__c = :accountId OR Water_Account__c = :accountId)
                 AND View_Water_Orders__c = true
                 LIMIT 1].isEmpty();
    }

    @AuraEnabled(cacheable=true)
    public static List<Map<String, Object>> getWaterOrdersList(Id accountId, Map<String, Object> filters) {
        try {
            if (!isAccountAccessible(accountId)) {
                throw new AuraHandledException('Account not accessible.');
            }

            List<String> statusFilter = new List<String>();
            if (filters != null && filters.get('status') != null) {
                for (Object s : (List<Object>) filters.get('status')) {
                    statusFilter.add((String) s);
                }
            }
            Date dateFrom = (filters != null && filters.get('dateFrom') != null)
                ? Date.valueOf((String) filters.get('dateFrom')) : null;
            Date dateTo = (filters != null && filters.get('dateTo') != null)
                ? Date.valueOf((String) filters.get('dateTo')) : null;

            String q = 'SELECT Id, Name, Water_Account__c, Water_Account__r.Name, ' +
                       'Total_Volume_Requested_ML__c, Status__c, Start_Date__c ' +
                       'FROM Water_Order__c WHERE Water_Account__c = :accountId ';
            if (!statusFilter.isEmpty()) q += 'AND Status__c IN :statusFilter ';
            if (dateFrom != null)        q += 'AND Start_Date__c >= :dateFrom ';
            if (dateTo != null)          q += 'AND Start_Date__c <= :dateTo ';
            q += 'ORDER BY Start_Date__c DESC LIMIT 200';

            List<Map<String, Object>> result = new List<Map<String, Object>>();
            for (Water_Order__c wo : Database.query(q)) {
                result.add(new Map<String, Object>{
                    'id'               => wo.Id,
                    'name'             => wo.Name,
                    'waterAccount'     => wo.Water_Account__c,
                    'waterAccountName' => wo.Water_Account__r != null ? wo.Water_Account__r.Name : '',
                    'volumeRequested'  => wo.Total_Volume_Requested_ML__c,
                    'status'           => wo.Status__c,
                    'startDate'        => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : null
                });
            }
            return result;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load water orders.');
        }
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getOrderDetail(Id accountId, Id orderId) {
        try {
            if (!isAccountAccessible(accountId)) {
                throw new AuraHandledException('Account not accessible.');
            }

            List<Water_Order__c> orders = [
                SELECT Id, Name, Water_Account__c, Season__r.Name, Status__c, Start_Date__c,
                       Crop_Usage__c, Total_Volume_Requested_ML__c, Total_Volume_Delivered_ML__c,
                       DMS_Id__c, Cancellation_Reason__c
                FROM Water_Order__c
                WHERE Id = :orderId AND Water_Account__c = :accountId
                LIMIT 1
            ];
            if (orders.isEmpty()) {
                throw new AuraHandledException('Water Order not found or not accessible.');
            }
            Water_Order__c wo = orders[0];

            List<Map<String, Object>> flowRequests = new List<Map<String, Object>>();
            for (Flow_Request__c fr : [
                SELECT Id, Outlet__r.Name, Flow_Rate__c, Start_Time__c, End_Time__c,
                       Duration__c, Volume_ML__c, Status__c
                FROM Flow_Request__c
                WHERE Water_Order__c = :orderId
                ORDER BY Start_Time__c ASC
            ]) {
                flowRequests.add(new Map<String, Object>{
                    'id'        => fr.Id,
                    'outlet'    => fr.Outlet__r != null ? fr.Outlet__r.Name : '',
                    'flowRate'  => fr.Flow_Rate__c,
                    'startTime' => fr.Start_Time__c,
                    'endTime'   => fr.End_Time__c,
                    'duration'  => fr.Duration__c,
                    'volume'    => fr.Volume_ML__c,
                    'status'    => fr.Status__c
                });
            }

            return new Map<String, Object>{
                'id'                   => wo.Id,
                'name'                 => wo.Name,
                'waterAccount'         => wo.Water_Account__c,
                'season'               => wo.Season__r != null ? wo.Season__r.Name : '',
                'status'               => wo.Status__c,
                'startDate'            => wo.Start_Date__c != null ? String.valueOf(wo.Start_Date__c) : null,
                'cropUsage'            => wo.Crop_Usage__c,
                'totalVolumeRequested' => wo.Total_Volume_Requested_ML__c,
                'totalVolumeDelivered' => wo.Total_Volume_Delivered_ML__c,
                'dmsId'                => wo.DMS_Id__c,
                'cancellationReason'   => wo.Cancellation_Reason__c,
                'flowRequests'         => flowRequests
            };
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load order detail.');
        }
    }
}
