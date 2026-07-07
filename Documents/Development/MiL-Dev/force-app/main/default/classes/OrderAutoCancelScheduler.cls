/**
 * Cancels unfilled buy/sell orders past their Auto_Cancel_Date__c.
 * Scheduled cron: every hour.
 */
public with sharing class OrderAutoCancelScheduler implements Schedulable {
    public void execute(SchedulableContext ctx) {
        List<WEX_Buy_Order__c> buys = [
            SELECT Id, Status__c FROM WEX_Buy_Order__c
            WHERE Auto_Cancel_Date__c != null
              AND Auto_Cancel_Date__c < :System.now()
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            LIMIT 200
        ];
        for (WEX_Buy_Order__c o : buys) {
            o.Status__c = (o.Status__c == 'Part_Filled') ? 'Part_Filled_Cancelled' : 'Cancelled';
        }
        if (!buys.isEmpty()) update buys;

        List<WEX_Sell_Order__c> sells = [
            SELECT Id, Status__c FROM WEX_Sell_Order__c
            WHERE Auto_Cancel_Date__c != null
              AND Auto_Cancel_Date__c < :System.now()
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            LIMIT 200
        ];
        for (WEX_Sell_Order__c o : sells) {
            o.Status__c = (o.Status__c == 'Part_Filled') ? 'Part_Filled_Cancelled' : 'Cancelled';
        }
        if (!sells.isEmpty()) update sells;
    }
}
