/**
 * CRUD facade for buy/sell orders.
 */
public with sharing class OrderManagementService {

    @AuraEnabled
    public static WEX_Buy_Order__c getBuyOrder(String serial) {
        for (WEX_Buy_Order__c o : [
            SELECT Id, Name, Account__c, Allocation_Account__c, Quantity_ML__c,
                   Filled_Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c,
                   Water_Type__c, Payment_Method__c, Status__c, Fee_Amount__c,
                   Listed_Date__c, Reminder_Date__c, Auto_Cancel_Date__c
            FROM WEX_Buy_Order__c WHERE Name = :serial LIMIT 1
        ]) { return o; }
        return null;
    }

    @AuraEnabled
    public static WEX_Sell_Order__c getSellOrder(String serial) {
        for (WEX_Sell_Order__c o : [
            SELECT Id, Name, Account__c, Allocation_Account__c, Quantity_ML__c,
                   Filled_Quantity_ML__c, Remaining_Quantity_ML__c, Price_per_ML__c,
                   Water_Type__c, Status__c, Fee_Amount__c, Total_Proceeds__c,
                   Listed_Date__c, Reminder_Date__c, Auto_Cancel_Date__c, DMS_Transfer_Id__c
            FROM WEX_Sell_Order__c WHERE Name = :serial LIMIT 1
        ]) { return o; }
        return null;
    }

    @AuraEnabled
    public static void cancelBuyOrder(String serial) {
        WEX_Buy_Order__c o = [SELECT Id, Status__c FROM WEX_Buy_Order__c WHERE Name = :serial LIMIT 1];
        if (o.Status__c == 'Filled' || o.Status__c == 'Cancelled') {
            throw new WEXExceptions.ValidationException('Cannot cancel a ' + o.Status__c + ' order');
        }
        o.Status__c = (o.Status__c == 'Part_Filled') ? 'Part_Filled_Cancelled' : 'Cancelled';
        update o;
        EventBus.publish(new OrderCancelled__e(
            Order_ID__c = o.Id,
            Order_Type__c = 'Buy',
            Cancellation_Reason__c = 'User-initiated cancel'
        ));
    }

    @AuraEnabled
    public static void cancelSellOrder(String serial) {
        WEX_Sell_Order__c o = [SELECT Id, Status__c, Allocation_Account__r.Allocation_Account_Code__c, DMS_Transfer_Id__c FROM WEX_Sell_Order__c WHERE Name = :serial LIMIT 1];
        if (o.Status__c == 'Filled' || o.Status__c == 'Cancelled') {
            throw new WEXExceptions.ValidationException('Cannot cancel a ' + o.Status__c + ' order');
        }
        o.Status__c = (o.Status__c == 'Part_Filled') ? 'Part_Filled_Cancelled' : 'Cancelled';
        update o;
        // Release DMS reservation async
        if (String.isNotBlank(o.DMS_Transfer_Id__c)) {
            DMSReleaseAsync.releaseReservation(
                o.Allocation_Account__r.Allocation_Account_Code__c,
                o.DMS_Transfer_Id__c
            );
        }
        EventBus.publish(new OrderCancelled__e(
            Order_ID__c = o.Id,
            Order_Type__c = 'Sell',
            Cancellation_Reason__c = 'User-initiated cancel'
        ));
    }

    @AuraEnabled
    public static void setBuyOrderDates(String serial, DateTime reminderDate, DateTime autoCancelDate) {
        WEX_Buy_Order__c o = [SELECT Id FROM WEX_Buy_Order__c WHERE Name = :serial LIMIT 1];
        o.Reminder_Date__c = reminderDate;
        o.Auto_Cancel_Date__c = autoCancelDate;
        update o;
    }

    @AuraEnabled
    public static void setSellOrderDates(String serial, DateTime reminderDate, DateTime autoCancelDate) {
        WEX_Sell_Order__c o = [SELECT Id FROM WEX_Sell_Order__c WHERE Name = :serial LIMIT 1];
        o.Reminder_Date__c = reminderDate;
        o.Auto_Cancel_Date__c = autoCancelDate;
        update o;
    }
}
