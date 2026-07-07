/**
 * Emails reminders for unfilled orders hitting Reminder_Date__c today.
 * Scheduled cron: daily 9 AM.
 */
public with sharing class OrderReminderScheduler implements Schedulable {
    public void execute(SchedulableContext ctx) {
        List<Messaging.SingleEmailMessage> emails = new List<Messaging.SingleEmailMessage>();
        Date today = System.today();
        for (WEX_Buy_Order__c o : [
            SELECT Id, Name, Account__r.Name, Account__c, Quantity_ML__c, Price_per_ML__c, Auto_Cancel_Date__c
            FROM WEX_Buy_Order__c
            WHERE Reminder_Date__c = :today
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            LIMIT 200
        ]) {
            emails.add(buildEmail(o.Account__c, 'Buy', o.Name, o.Quantity_ML__c, o.Price_per_ML__c, o.Auto_Cancel_Date__c));
        }
        for (WEX_Sell_Order__c o : [
            SELECT Id, Name, Account__r.Name, Account__c, Quantity_ML__c, Price_per_ML__c, Auto_Cancel_Date__c
            FROM WEX_Sell_Order__c
            WHERE Reminder_Date__c = :today
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            LIMIT 200
        ]) {
            emails.add(buildEmail(o.Account__c, 'Sell', o.Name, o.Quantity_ML__c, o.Price_per_ML__c, o.Auto_Cancel_Date__c));
        }
        if (!emails.isEmpty()) Messaging.sendEmail(emails, false);
    }

    private Messaging.SingleEmailMessage buildEmail(Id accountId, String orderType, String serial,
                                                     Decimal qty, Decimal price, DateTime autoCancel) {
        Messaging.SingleEmailMessage m = new Messaging.SingleEmailMessage();
        m.setTargetObjectId(accountId);
        m.setSubject('WEX Order Reminder: ' + orderType + ' Order ' + serial);
        m.setPlainTextBody(
            'Your ' + orderType.toLowerCase() + ' order ' + serial +
            ' (' + qty + ' ML @ ' + price + ') is still active.\n\n' +
            (autoCancel != null ? ('It will auto-cancel on ' + autoCancel + ' if unfilled.\n\n') : '') +
            'Manage your order in the WEX portal.'
        );
        return m;
    }
}
