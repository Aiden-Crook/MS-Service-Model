/**
 * Async notification delivery — sends email/SMS for triggered alerts.
 * Email goes through Salesforce Messaging; SMS via MuleSoft (TODO).
 */
public with sharing class NotificationDeliveryQueueable implements Queueable, Database.AllowsCallouts {
    private List<Id> notificationIds;
    private Map<Id, Decimal> triggeredPrices;

    public NotificationDeliveryQueueable(List<Id> notificationIds, Map<Id, Decimal> triggeredPrices) {
        this.notificationIds = notificationIds;
        this.triggeredPrices = triggeredPrices == null ? new Map<Id, Decimal>() : triggeredPrices;
    }

    public void execute(QueueableContext ctx) {
        List<Messaging.SingleEmailMessage> emails = new List<Messaging.SingleEmailMessage>();
        for (WEX_Notification__c n : [
            SELECT Id, Delivery_Method__c, Contact_Info__c, Water_Type__c, Target_Price__c, Direction__c
            FROM WEX_Notification__c WHERE Id IN :notificationIds
        ]) {
            Decimal triggered = triggeredPrices.get(n.Id);
            try {
                if (n.Delivery_Method__c == 'Email') {
                    Messaging.SingleEmailMessage m = new Messaging.SingleEmailMessage();
                    m.setToAddresses(new List<String>{ n.Contact_Info__c });
                    m.setSubject('WEX Market Alert: ' + n.Water_Type__c + ' price ' + n.Direction__c + ' ' + n.Target_Price__c);
                    m.setPlainTextBody(
                        'A market price alert you configured has triggered.\n\n' +
                        'Water Type: ' + n.Water_Type__c + '\n' +
                        'Target Price: ' + n.Target_Price__c + '\n' +
                        'Direction: ' + n.Direction__c + '\n' +
                        'Current Price: ' + (triggered == null ? 'unknown' : String.valueOf(triggered)) + '\n\n' +
                        'View the market in the WEX portal.'
                    );
                    emails.add(m);
                    NotificationService.recordDelivery(n.Id, 'Email', n.Contact_Info__c, triggered, true, null);
                } else {
                    // TODO: SMS via MuleSoft Twilio gateway
                    NotificationService.recordDelivery(n.Id, 'SMS', n.Contact_Info__c, triggered, false, 'SMS delivery not yet implemented');
                }
            } catch (Exception e) {
                NotificationService.recordDelivery(n.Id, n.Delivery_Method__c, n.Contact_Info__c, triggered, false, e.getMessage());
            }
        }
        if (!emails.isEmpty()) {
            Messaging.sendEmail(emails, false);
        }
    }
}
