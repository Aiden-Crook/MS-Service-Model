/**
 * Customer alert management. Evaluation logic lives in MarketAlertEvaluator (Schedulable).
 */
public with sharing class NotificationService {

    @AuraEnabled
    public static WEX_Notification__c createNotification(WEX_Notification__c notif) {
        notif.Is_Active__c = true;
        insert notif;
        return notif;
    }

    @AuraEnabled(cacheable=true)
    public static List<WEX_Notification__c> getActiveForAllocation(Id allocationId, String type) {
        return [
            SELECT Id, Type__c, Delivery_Method__c, Contact_Info__c, Water_Type__c,
                   Target_Price__c, Direction__c, Last_Triggered__c
            FROM WEX_Notification__c
            WHERE Allocation_Account__c = :allocationId
              AND Type__c = :type
              AND Is_Active__c = true
              AND Soft_Delete__c = false
            ORDER BY CreatedDate DESC
        ];
    }

    @AuraEnabled
    public static void softDelete(Id notificationId) {
        WEX_Notification__c n = [SELECT Id FROM WEX_Notification__c WHERE Id = :notificationId LIMIT 1];
        n.Is_Active__c = false;
        n.Soft_Delete__c = true;
        update n;
    }

    public static void recordDelivery(Id notificationId, String method, String recipient,
                                       Decimal triggeredPrice, Boolean delivered, String error) {
        WEX_Notification_Log__c log = new WEX_Notification_Log__c(
            Notification__c = notificationId,
            Trigger_Date__c = System.now(),
            Delivery_Method__c = method,
            Recipient__c = recipient,
            Triggered_Price__c = triggeredPrice,
            Delivered__c = delivered,
            Delivery_Error__c = error
        );
        insert log;
        WEX_Notification__c n = new WEX_Notification__c(Id = notificationId, Last_Triggered__c = System.now());
        update n;
    }
}
