/**
 * Market price aggregation and order-book queries.
 */
public with sharing class MarketDataService {

    public class MarketPrice {
        @AuraEnabled public String waterType;
        @AuraEnabled public Decimal lowestSellPrice;
        @AuraEnabled public Decimal highestBuyPrice;
        @AuraEnabled public Decimal weightedAvgPrice24h;
        @AuraEnabled public Decimal volume24h;
        @AuraEnabled public DateTime lastUpdate;
    }

    public class OrderRow {
        @AuraEnabled public String serial;
        @AuraEnabled public Decimal price;
        @AuraEnabled public Decimal quantity;
        @AuraEnabled public DateTime listedDate;
    }

    public class OrderBookSnapshot {
        @AuraEnabled public List<OrderRow> bids = new List<OrderRow>();
        @AuraEnabled public List<OrderRow> asks = new List<OrderRow>();
    }

    @AuraEnabled(cacheable=true)
    public static MarketPrice getCurrentPrices(String waterType) {
        if (String.isBlank(waterType)) waterType = 'WT';
        String cacheKey = 'prices_' + waterType;
        Object cached = CacheManager.getMarket(cacheKey);
        if (cached != null) return (MarketPrice) cached;

        MarketPrice mp = new MarketPrice();
        mp.waterType = waterType;
        mp.lastUpdate = System.now();

        AggregateResult[] sells = [
            SELECT MIN(Price_per_ML__c) minP
            FROM WEX_Sell_Order__c
            WHERE Water_Type__c = :waterType
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
        ];
        if (!sells.isEmpty()) mp.lowestSellPrice = (Decimal) sells[0].get('minP');

        AggregateResult[] buys = [
            SELECT MAX(Price_per_ML__c) maxP
            FROM WEX_Buy_Order__c
            WHERE Water_Type__c = :waterType
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
        ];
        if (!buys.isEmpty()) mp.highestBuyPrice = (Decimal) buys[0].get('maxP');

        AggregateResult[] vol = [
            SELECT SUM(Quantity_ML__c) volume, AVG(Unit_Price__c) avgPrice
            FROM WEX_Transaction__c
            WHERE Water_Type__c = :waterType
              AND Trade_Date__c = LAST_N_DAYS:1
              AND Status__c = 'Settled'
        ];
        if (!vol.isEmpty()) {
            mp.volume24h = (Decimal) vol[0].get('volume');
            mp.weightedAvgPrice24h = (Decimal) vol[0].get('avgPrice');
        }

        Integer ttl = SystemSettings.getInt('cache_ttl_market_seconds', 60);
        CacheManager.putMarket(cacheKey, mp, ttl);
        return mp;
    }

    @AuraEnabled(cacheable=true)
    public static OrderBookSnapshot getOrderBook(String waterType, Integer maxRows) {
        if (String.isBlank(waterType)) waterType = 'WT';
        if (maxRows == null || maxRows <= 0) maxRows = 20;
        OrderBookSnapshot snap = new OrderBookSnapshot();
        for (WEX_Buy_Order__c o : [
            SELECT Name, Price_per_ML__c, Remaining_Quantity_ML__c, Listed_Date__c
            FROM WEX_Buy_Order__c
            WHERE Water_Type__c = :waterType
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            ORDER BY Price_per_ML__c DESC, Listed_Date__c ASC
            LIMIT :maxRows
        ]) {
            OrderRow r = new OrderRow();
            r.serial = o.Name;
            r.price = o.Price_per_ML__c;
            r.quantity = o.Remaining_Quantity_ML__c;
            r.listedDate = o.Listed_Date__c;
            snap.bids.add(r);
        }
        for (WEX_Sell_Order__c o : [
            SELECT Name, Price_per_ML__c, Remaining_Quantity_ML__c, Listed_Date__c
            FROM WEX_Sell_Order__c
            WHERE Water_Type__c = :waterType
              AND Status__c IN ('Listed', 'Active', 'Part_Filled')
            ORDER BY Price_per_ML__c ASC, Listed_Date__c ASC
            LIMIT :maxRows
        ]) {
            OrderRow r = new OrderRow();
            r.serial = o.Name;
            r.price = o.Price_per_ML__c;
            r.quantity = o.Remaining_Quantity_ML__c;
            r.listedDate = o.Listed_Date__c;
            snap.asks.add(r);
        }
        return snap;
    }

    @AuraEnabled(cacheable=true)
    public static List<WEX_Market_Price__c> getHistory(String waterType, String scale, Integer periods) {
        if (String.isBlank(waterType)) waterType = 'WT';
        if (String.isBlank(scale)) scale = 'Day';
        if (periods == null || periods <= 0) periods = 30;
        return [
            SELECT Id, Record_Date__c, Lowest_Sell_Price__c, Highest_Buy_Price__c,
                   Weighted_Avg_Price__c, Total_Volume__c, Total_Value__c
            FROM WEX_Market_Price__c
            WHERE Water_Type__c = :waterType
              AND Scale__c = :scale
            ORDER BY Record_Date__c DESC
            LIMIT :periods
        ];
    }
}
