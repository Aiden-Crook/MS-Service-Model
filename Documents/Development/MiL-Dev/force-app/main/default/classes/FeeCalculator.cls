public with sharing class FeeCalculator {

    public static Decimal calculateBuyOrderFee(WEX_Buy_Order__c order) {
        String marketType = order.RecordType.DeveloperName == 'Market_Price' ? 'Market' : 'Standard';
        Decimal amount = (order.Quantity_ML__c == null ? 0 : order.Quantity_ML__c)
                       * (order.Price_per_ML__c == null ? 0 : order.Price_per_ML__c);
        return BREService.calculateFee('Buy', marketType, amount);
    }

    public static Decimal calculateSellOrderFee(WEX_Sell_Order__c order) {
        String marketType = order.RecordType.DeveloperName == 'Market_Price' ? 'Market' : 'Standard';
        Decimal amount = (order.Quantity_ML__c == null ? 0 : order.Quantity_ML__c)
                       * (order.Price_per_ML__c == null ? 0 : order.Price_per_ML__c);
        return BREService.calculateFee('Sell', marketType, amount);
    }

    public static Map<Id, Decimal> calculateBuyFeesBulk(List<WEX_Transaction__c> txns) {
        Set<Id> orderIds = new Set<Id>();
        for (WEX_Transaction__c t : txns) {
            if (t.Buy_Order__c != null) orderIds.add(t.Buy_Order__c);
        }
        Map<Id, String> rtByOrder = new Map<Id, String>();
        for (WEX_Buy_Order__c o : [SELECT Id, RecordType.DeveloperName FROM WEX_Buy_Order__c WHERE Id IN :orderIds]) {
            rtByOrder.put(o.Id, o.RecordType.DeveloperName);
        }
        Map<Id, Decimal> fees = new Map<Id, Decimal>();
        for (WEX_Transaction__c t : txns) {
            String marketType = rtByOrder.get(t.Buy_Order__c) == 'Market_Price' ? 'Market' : 'Standard';
            fees.put(t.Id, BREService.calculateFee('Buy', marketType, t.Total_Amount__c));
        }
        return fees;
    }

    public static Map<Id, Decimal> calculateSellFeesBulk(List<WEX_Transaction__c> txns) {
        Set<Id> orderIds = new Set<Id>();
        for (WEX_Transaction__c t : txns) {
            if (t.Sell_Order__c != null) orderIds.add(t.Sell_Order__c);
        }
        Map<Id, String> rtByOrder = new Map<Id, String>();
        for (WEX_Sell_Order__c o : [SELECT Id, RecordType.DeveloperName FROM WEX_Sell_Order__c WHERE Id IN :orderIds]) {
            rtByOrder.put(o.Id, o.RecordType.DeveloperName);
        }
        Map<Id, Decimal> fees = new Map<Id, Decimal>();
        for (WEX_Transaction__c t : txns) {
            String marketType = rtByOrder.get(t.Sell_Order__c) == 'Market_Price' ? 'Market' : 'Standard';
            fees.put(t.Id, BREService.calculateFee('Sell', marketType, t.Total_Amount__c));
        }
        return fees;
    }
}
