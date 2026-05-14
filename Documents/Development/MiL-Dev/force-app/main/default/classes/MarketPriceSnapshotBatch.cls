/**
 * Daily snapshot of market prices into WEX_Market_Price__c.
 * Scheduled cron: daily 5 PM.
 */
public with sharing class MarketPriceSnapshotBatch implements Schedulable {
    public void execute(SchedulableContext ctx) {
        List<WEX_Market_Price__c> snapshots = new List<WEX_Market_Price__c>();
        for (String wt : new List<String>{ 'WT', 'DE' }) {
            MarketDataService.MarketPrice mp = MarketDataService.getCurrentPrices(wt);
            snapshots.add(new WEX_Market_Price__c(
                Record_Date__c = System.now(),
                Water_Type__c = wt,
                Scale__c = 'Day',
                Lowest_Sell_Price__c = mp.lowestSellPrice,
                Highest_Buy_Price__c = mp.highestBuyPrice,
                Weighted_Avg_Price__c = mp.weightedAvgPrice24h,
                Total_Volume__c = mp.volume24h
            ));
        }
        if (!snapshots.isEmpty()) insert snapshots;
    }
}
