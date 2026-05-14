/**
 * Business rules engine — pure Apex implementation using WEX_Fee_Structure__c records.
 * Fee structures are configured in Setup via the WEX_Fee_Structure__c object.
 * Type values: 'Buy_Standard', 'Buy_Market', 'Sell_Standard', 'Sell_Market'
 */
public with sharing class BREService {

    public static Decimal calculateFee(String orderType, String marketType, Decimal amount) {
        if (amount == null || amount == 0) return 0;
        List<WEX_Fee_Structure__c> structures = [
            SELECT Fixed_Fee__c, Percentage_Fee__c
            FROM WEX_Fee_Structure__c
            WHERE Active__c = true
              AND Type__c = :(orderType + '_' + marketType)
              AND Start_Date__c <= :System.today()
              AND (End_Date__c = null OR End_Date__c >= :System.today())
            ORDER BY Start_Date__c DESC
            LIMIT 1
        ];

        if (structures.isEmpty()) {
            throw new WEXExceptions.ConfigurationException(
                'No active WEX_Fee_Structure__c found for type: ' + orderType + '_' + marketType
                + '. Create a fee structure record in Setup before processing transactions.'
            );
        }

        WEX_Fee_Structure__c fs = structures[0];
        Decimal fixed = fs.Fixed_Fee__c == null ? 0 : fs.Fixed_Fee__c;
        Decimal pct   = fs.Percentage_Fee__c == null ? 0 : fs.Percentage_Fee__c;
        return fixed + (amount * pct / 100);
    }

    public static EligibilityResult checkEligibility(WEX_Allocation_Account__c alloc, Decimal qty, String direction) {
        EligibilityResult r = new EligibilityResult();
        if (alloc == null) {
            r.eligible = false;
            r.denyReason = 'Allocation account not found';
            return r;
        }
        if (alloc.Is_Suspended__c) {
            r.eligible = false;
            r.denyReason = 'Allocation account is suspended';
            return r;
        }
        if (!alloc.Trading_Enabled__c) {
            r.eligible = false;
            r.denyReason = 'Trading is disabled on this allocation account';
            return r;
        }
        if (direction == 'Sell') {
            if (alloc.Account_Type__c == 'Delegated') {
                r.eligible = false;
                r.denyReason = 'Delegated accounts cannot sell water';
                return r;
            }
            if (alloc.Available_Balance_ML__c != null && qty > alloc.Available_Balance_ML__c) {
                r.eligible = false;
                r.denyReason = 'Insufficient allocation balance';
                return r;
            }
        }
        r.eligible = true;
        return r;
    }

    public static Boolean isOutsideMarketThreshold(String waterType, Decimal currentPrice, Decimal requestedPrice) {
        if (currentPrice == null || requestedPrice == null || currentPrice == 0) return false;
        Decimal thresholdPct = (waterType == 'WT')
            ? SystemSettings.getDecimal('market_threshold_wt_percent', 5)
            : SystemSettings.getDecimal('market_threshold_de_percent', 7);
        Decimal deviation = Math.abs(((requestedPrice - currentPrice) / currentPrice) * 100);
        return deviation > thresholdPct;
    }

    public class EligibilityResult {
        public Boolean eligible;
        public String denyReason;
    }
}
