/**
 * Evaluates active WEX_Notification__c records against current market prices
 * and enqueues deliveries for any that trigger.
 * Scheduled cron: every 5 min.
 */
public with sharing class MarketAlertScheduler implements Schedulable {
    public void execute(SchedulableContext ctx) {
        List<WEX_Notification__c> active = [
            SELECT Id, Water_Type__c, Target_Price__c, Direction__c, Last_Triggered__c
            FROM WEX_Notification__c
            WHERE Type__c = 'Market_Price'
              AND Is_Active__c = true
              AND Soft_Delete__c = false
        ];
        Map<String, Decimal> currentByType = new Map<String, Decimal>();
        for (String wt : new List<String>{ 'WT', 'DE' }) {
            MarketDataService.MarketPrice mp = MarketDataService.getCurrentPrices(wt);
            currentByType.put(wt, mp.weightedAvgPrice24h != null ? mp.weightedAvgPrice24h : mp.lowestSellPrice);
        }
        List<Id> triggered = new List<Id>();
        Map<Id, Decimal> prices = new Map<Id, Decimal>();
        for (WEX_Notification__c n : active) {
            Decimal current = currentByType.get(String.valueOf(n.Water_Type__c));
            if (current == null || n.Target_Price__c == null) continue;
            Boolean fire = (n.Direction__c == 'Above' && current > n.Target_Price__c)
                        || (n.Direction__c == 'Below' && current < n.Target_Price__c);
            // 1-hour de-dup
            if (n.Last_Triggered__c != null && n.Last_Triggered__c.addMinutes(60) > System.now()) continue;
            if (fire) {
                triggered.add(n.Id);
                prices.put(n.Id, current);
            }
        }
        if (!triggered.isEmpty()) {
            System.enqueueJob(new NotificationDeliveryQueueable(triggered, prices));
        }
    }
}
