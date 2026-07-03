public with sharing class WEXPortalController {

    private static Id getCurrentAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }

    // ── Dashboard ─────────────────────────────────────────────────────────────

    public class DashboardData {
        @AuraEnabled public Season_Allocation__c allocation;
        @AuraEnabled public Integer activeTradesCount;
        @AuraEnabled public Integer pendingOrdersCount;
        @AuraEnabled public List<Water_Licence__c> licences;
    }

    @AuraEnabled(cacheable=true)
    public static DashboardData getDashboardData() {
        Id accountId = getCurrentAccountId();
        DashboardData data = new DashboardData();

        List<Season__c> activeSeasons = [
            SELECT Id FROM Season__c WHERE Is_Active__c = true LIMIT 1
        ];
        Id seasonId = activeSeasons.isEmpty() ? null : activeSeasons[0].Id;

        if (seasonId != null) {
            List<Season_Allocation__c> allocs = [
                SELECT Id, Water_Allocation_ML__c, Allocation_Rate__c,
                       Water_Traded_In_ML__c, Water_Traded_Out_ML__c,
                       Water_Used_ML__c, Season_End_Balance_ML__c, Season__r.Name
                FROM Season_Allocation__c
                WHERE Account__c = :accountId AND Season__c = :seasonId
                LIMIT 1
            ];
            data.allocation = allocs.isEmpty() ? null : allocs[0];
        }

        data.activeTradesCount = [
            SELECT COUNT() FROM Trade__c WHERE Account__c = :accountId AND Status__c = 'Open'
        ];
        data.pendingOrdersCount = [
            SELECT COUNT() FROM Water_Order__c
            WHERE Water_Account__c = :accountId AND Status__c IN ('Draft', 'Submitted to DMS', 'In Progress')
        ];
        data.licences = [
            SELECT Id, Licence_Number__c, Licence_Type__c, Status__c, Expiry_Date__c, Water_Source__c
            FROM Water_Licence__c WHERE Account__c = :accountId AND Status__c = 'Active'
            ORDER BY Licence_Number__c
        ];

        return data;
    }

    // ── Trade Marketplace ─────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Trade__c> getOpenMarketTrades(String tradeType, String resource) {
        String q = 'SELECT Id, Type__c, Resource__c, Quantity__c, Price_Per_Unit__c, ' +
                   'Total_Price__c, Expiry_Date__c, Account__r.Name, Season__r.Name ' +
                   'FROM Trade__c WHERE Status__c = \'Open\' ';
        if (String.isNotBlank(tradeType)) q += 'AND Type__c = :tradeType ';
        if (String.isNotBlank(resource))  q += 'AND Resource__c = :resource ';
        q += 'ORDER BY Price_Per_Unit__c ASC, CreatedDate ASC LIMIT 200';
        return Database.query(q);
    }

    @AuraEnabled(cacheable=true)
    public static List<Trade__c> getMyTrades() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Type__c, Resource__c, Quantity__c, Price_Per_Unit__c,
                   Status__c, Expiry_Date__c, Season__r.Name, CreatedDate
            FROM Trade__c WHERE Account__c = :accountId
            ORDER BY CreatedDate DESC LIMIT 100
        ];
    }

    @AuraEnabled
    public static Id placeTrade(String tradeType, String resource, Id seasonId,
                                Decimal quantity, Decimal price, Date expiryDate,
                                Boolean marketRate) {
        Id accountId = getCurrentAccountId();
        Boolean isMarket = marketRate == true;
        Trade__c t = new Trade__c(
            Account__c        = accountId,
            Type__c           = tradeType,
            Resource__c       = resource,
            Season__c         = seasonId,
            Quantity__c       = quantity,
            Market_Rate__c    = isMarket,
            Price_Per_Unit__c = isMarket ? null : price,
            Total_Price__c    = isMarket ? null : (quantity * price),
            Expiry_Date__c    = expiryDate,
            Status__c         = 'Open'
        );
        insert t;
        return t.Id;
    }

    @AuraEnabled
    public static void cancelTrade(Id tradeId) {
        Id accountId = getCurrentAccountId();
        Trade__c t = [SELECT Id, Account__c, Status__c FROM Trade__c WHERE Id = :tradeId LIMIT 1];
        if (t.Account__c != accountId) throw new AuraHandledException('Access denied.');
        if (t.Status__c != 'Open') throw new AuraHandledException('Only Open trades can be cancelled.');
        t.Status__c = 'Cancelled';
        t.Cancellation_Reason__c = 'Cancelled by owner';
        update t;
    }

    // ── Water Orders ──────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Outlet__c> getMyOutlets() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Name, Outlet_Id__c, Outlet_Type__c, Max_Flow_Rate__c,
                   Min_Flow_Rate__c, Status__c, Location__c
            FROM Outlet__c
            WHERE Account__c = :accountId AND Status__c = 'Active'
            ORDER BY Name
        ];
    }

    @AuraEnabled(cacheable=true)
    public static Season__c getActiveSeason() {
        List<Season__c> seasons = [
            SELECT Id, Name, Allocation_Rate__c, Trading_Open_Date__c,
                   Trading_Close_Date__c, Start_Date__c, End_Date__c
            FROM Season__c WHERE Is_Active__c = true LIMIT 1
        ];
        return seasons.isEmpty() ? null : seasons[0];
    }

    public class WaterOrderInput {
        @AuraEnabled public Id outletId;
        @AuraEnabled public Decimal flowRate;
        @AuraEnabled public Datetime startTime;
        @AuraEnabled public Datetime endTime;
        @AuraEnabled public String cropUsage;
        @AuraEnabled public String notes;
    }

    @AuraEnabled
    public static Id saveDraftWaterOrder(WaterOrderInput input) {
        Id accountId = getCurrentAccountId();
        Season__c season = getActiveSeason();
        if (season == null) throw new AuraHandledException('No active season found.');

        Water_Order__c order = new Water_Order__c(
            Water_Account__c  = accountId,
            Season__c         = season.Id,
            Start_Date__c     = input.startTime != null ? input.startTime.date() : null,
            Crop_Usage__c     = input.cropUsage,
            Notes__c          = input.notes,
            Status__c         = 'Draft',
            Correlation_Id__c = UUIDGenerator.newUUID()
        );
        insert order;

        if (input.outletId != null) {
            Flow_Request__c req = new Flow_Request__c(
                Water_Order__c    = order.Id,
                Outlet__c         = input.outletId,
                Flow_Rate__c      = input.flowRate,
                Start_Time__c     = input.startTime,
                End_Time__c       = input.endTime,
                Status__c         = 'Draft',
                Correlation_Id__c = UUIDGenerator.newUUID()
            );
            insert req;
        }

        return order.Id;
    }

    @AuraEnabled
    public static void submitWaterOrder(Id orderId) {
        Id accountId = getCurrentAccountId();
        Water_Order__c order = [
            SELECT Id, Water_Account__c, Status__c FROM Water_Order__c WHERE Id = :orderId LIMIT 1
        ];
        if (order.Water_Account__c != accountId) throw new AuraHandledException('Access denied.');
        if (order.Status__c != 'Draft') throw new AuraHandledException('Only Draft orders can be submitted.');

        order.Status__c       = 'Submitted to DMS';
        order.Correlation_Id__c = UUIDGenerator.newUUID();
        update order;

        List<Flow_Request__c> reqs = [
            SELECT Id FROM Flow_Request__c WHERE Water_Order__c = :orderId AND Status__c = 'Draft'
        ];
        for (Flow_Request__c r : reqs) r.Status__c = 'Pending';
        if (!reqs.isEmpty()) update reqs;

        EventBus.publish(new Flow_Request_Submit__e(
            Water_Order_Id__c  = orderId,
            Flow_Request_Id__c = reqs.isEmpty() ? null : reqs[0].Id
        ));
    }

    @AuraEnabled(cacheable=true)
    public static List<Water_Order__c> getMyWaterOrders() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Name, Status__c, Start_Date__c, Crop_Usage__c,
                   Total_Volume_Delivered_ML__c, DMS_Order_Status_Code__c, Season__r.Name
            FROM Water_Order__c WHERE Water_Account__c = :accountId
            ORDER BY CreatedDate DESC LIMIT 50
        ];
    }

    // ── Invoices ──────────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Invoice__c> getMyInvoices() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Name, Invoice_Date__c, Due_Date__c,
                   Invoice_Status__c, Total_Amount__c
            FROM Invoice__c WHERE Account__c = :accountId
            ORDER BY Invoice_Date__c DESC LIMIT 50
        ];
    }

    // InvoiceLine__c is not in the portal object list — served via Apex without sharing
    @AuraEnabled(cacheable=true)
    public static List<InvoiceLine__c> getInvoiceLines(Id invoiceId) {
        Id accountId = getCurrentAccountId();
        // Verify the invoice belongs to this user before returning lines
        List<Invoice__c> inv = [SELECT Id FROM Invoice__c WHERE Id = :invoiceId AND Account__c = :accountId LIMIT 1];
        if (inv.isEmpty()) throw new AuraHandledException('Access denied.');
        return getInvoiceLinesUnsafe(invoiceId);
    }

    private without sharing class UnsafeReader {
        public List<InvoiceLine__c> readLines(Id invoiceId) {
            return [
                SELECT Id, Description__c, Quantity__c, Unit_Price__c, Line_Amount__c, Sort_Order__c
                FROM InvoiceLine__c WHERE Invoice__c = :invoiceId ORDER BY Sort_Order__c ASC
            ];
        }
    }

    private static List<InvoiceLine__c> getInvoiceLinesUnsafe(Id invoiceId) {
        return new UnsafeReader().readLines(invoiceId);
    }

    // ── Market Data ───────────────────────────────────────────────────────────

    public class MarketSummary {
        @AuraEnabled public Integer openBuys;
        @AuraEnabled public Integer openSells;
        @AuraEnabled public Decimal lowestSellWT;
        @AuraEnabled public Decimal highestBuyWT;
        @AuraEnabled public Decimal lowestSellDE;
        @AuraEnabled public Decimal highestBuyDE;
        @AuraEnabled public Boolean tradingOpen;
    }

    @AuraEnabled(cacheable=true)
    public static MarketSummary getMarketSummary() {
        Season__c season = getActiveSeason();
        MarketSummary ms = new MarketSummary();
        ms.tradingOpen = false;

        if (season == null) return ms;

        Date today = Date.today();
        ms.tradingOpen = (today >= season.Trading_Open_Date__c && today <= season.Trading_Close_Date__c);

        ms.openBuys  = [SELECT COUNT() FROM Trade__c WHERE Status__c = 'Open' AND Type__c = 'Buy'  AND Season__c = :season.Id AND Market_Rate__c = false];
        ms.openSells = [SELECT COUNT() FROM Trade__c WHERE Status__c = 'Open' AND Type__c = 'Sell' AND Season__c = :season.Id AND Market_Rate__c = false];

        List<AggregateResult> sellPrices = [
            SELECT Resource__c res, MIN(Price_Per_Unit__c) minPrice
            FROM Trade__c
            WHERE Status__c = 'Open' AND Type__c = 'Sell' AND Season__c = :season.Id AND Market_Rate__c = false
            GROUP BY Resource__c
        ];
        List<AggregateResult> buyPrices = [
            SELECT Resource__c res, MAX(Price_Per_Unit__c) maxPrice
            FROM Trade__c
            WHERE Status__c = 'Open' AND Type__c = 'Buy' AND Season__c = :season.Id AND Market_Rate__c = false
            GROUP BY Resource__c
        ];

        for (AggregateResult ar : sellPrices) {
            String res = (String) ar.get('res');
            if (res == 'Water (ML)')             ms.lowestSellWT = (Decimal) ar.get('minPrice');
            else if (res == 'Delivery Entitlements') ms.lowestSellDE = (Decimal) ar.get('minPrice');
        }
        for (AggregateResult ar : buyPrices) {
            String res = (String) ar.get('res');
            if (res == 'Water (ML)')             ms.highestBuyWT = (Decimal) ar.get('maxPrice');
            else if (res == 'Delivery Entitlements') ms.highestBuyDE = (Decimal) ar.get('maxPrice');
        }

        return ms;
    }

    @AuraEnabled(cacheable=true)
    public static List<Transfer__c> getRecentSales(Integer limitCount) {
        Integer lim = (limitCount != null && limitCount > 0) ? limitCount : 20;
        return [
            SELECT Id, Resource__c, Quantity__c, Price_Per_Unit__c, Transfer_Date__c,
                   From_Account__r.Name, To_Account__r.Name
            FROM Transfer__c
            WHERE Transfer_Type__c = 'Market'
            ORDER BY Transfer_Date__c DESC, CreatedDate DESC
            LIMIT :lim
        ];
    }

    @AuraEnabled(cacheable=true)
    public static List<Transfer__c> getMarketHistory(String resource, Integer daysBack) {
        Integer days = (daysBack != null && daysBack > 0) ? daysBack : 30;
        Date since = Date.today().addDays(-days);
        String q = 'SELECT Id, Resource__c, Quantity__c, Price_Per_Unit__c, Transfer_Date__c ' +
                   'FROM Transfer__c ' +
                   'WHERE Transfer_Type__c = \'Market\' AND Transfer_Date__c >= :since ';
        if (String.isNotBlank(resource)) q += 'AND Resource__c = :resource ';
        q += 'ORDER BY Transfer_Date__c ASC LIMIT 500';
        return Database.query(q);
    }

    // ── Fee Quote ─────────────────────────────────────────────────────────────

    public class FeeQuote {
        @AuraEnabled public Decimal buyerFee;
        @AuraEnabled public Decimal sellerFee;
        @AuraEnabled public String  feeDisplay;
    }

    @AuraEnabled(cacheable=true)
    public static FeeQuote getFeeQuote(Decimal quantity, Decimal pricePerML, Boolean marketRate) {
        Boolean isMarket = marketRate == true;
        String tradeType = isMarket ? 'Market' : 'Standard';
        Decimal qty   = quantity   != null ? quantity   : 0;
        Decimal price = pricePerML != null ? pricePerML : 0;

        List<Fee_Config__mdt> configs = [
            SELECT Applies_To__c, Fixed_Amount__c, Rate_Percent__c, MasterLabel
            FROM Fee_Config__mdt
            WHERE Trade_Type__c = :tradeType
        ];

        Decimal buyerFee  = 0;
        Decimal sellerFee = 0;

        for (Fee_Config__mdt fc : configs) {
            Decimal rateDecimal = (fc.Rate_Percent__c != null ? fc.Rate_Percent__c : 0) / 100;
            Decimal fixed       = fc.Fixed_Amount__c  != null ? fc.Fixed_Amount__c  : 0;
            Decimal fee = fixed + (price * rateDecimal * qty);

            if (fc.Applies_To__c == 'Buyer' || fc.Applies_To__c == 'Both')  buyerFee  += fee;
            if (fc.Applies_To__c == 'Seller' || fc.Applies_To__c == 'Both') sellerFee += fee;
        }

        FeeQuote q = new FeeQuote();
        q.buyerFee  = buyerFee.setScale(2, RoundingMode.HALF_UP);
        q.sellerFee = sellerFee.setScale(2, RoundingMode.HALF_UP);
        q.feeDisplay = isMarket
            ? '0.5% per ML (market rate — no fixed fee)'
            : '$15.00 fixed + 1.5% per ML';
        return q;
    }

    // ── Payments ──────────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Payment__c> getMyPayments() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Name, Payment_Date__c, Payment_Amount__c,
                   Payment_Method__c, Status__c, Invoice__r.Name, Payment_Reference__c
            FROM Payment__c WHERE Account__c = :accountId
            ORDER BY Payment_Date__c DESC LIMIT 50
        ];
    }

    // ── Price Alerts ──────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Price_Alert__c> getMyPriceAlerts() {
        Id accountId = getCurrentAccountId();
        return [
            SELECT Id, Resource__c, Direction__c, Threshold_Price__c,
                   Notification_Method__c, Contact_Detail__c, Status__c, Last_Triggered__c
            FROM Price_Alert__c
            WHERE Account__c = :accountId AND Status__c != 'Cancelled'
            ORDER BY CreatedDate DESC
        ];
    }

    @AuraEnabled
    public static Id createPriceAlert(String resource, String direction,
                                      Decimal thresholdPrice, String method, String contactDetail) {
        Id accountId = getCurrentAccountId();
        Price_Alert__c alert = new Price_Alert__c(
            Account__c             = accountId,
            Resource__c            = resource,
            Direction__c           = direction,
            Threshold_Price__c     = thresholdPrice,
            Notification_Method__c = method,
            Contact_Detail__c      = contactDetail,
            Status__c              = 'Active'
        );
        insert alert;
        return alert.Id;
    }

    @AuraEnabled
    public static void cancelPriceAlert(Id alertId) {
        Id accountId = getCurrentAccountId();
        Price_Alert__c alert = [SELECT Id, Account__c FROM Price_Alert__c WHERE Id = :alertId LIMIT 1];
        if (alert.Account__c != accountId) throw new AuraHandledException('Access denied.');
        alert.Status__c = 'Cancelled';
        update alert;
    }

    // ── Service Requests ─────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<Case> getMyServiceRequests(
        String statusFilter, String typeFilter, String fromDate, String toDate
    ) {
        Id accountId = getCurrentAccountId();
        Date fd = String.isNotBlank(fromDate) ? Date.valueOf(fromDate) : null;
        Date td = String.isNotBlank(toDate)   ? Date.valueOf(toDate)   : null;

        String q = 'SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type, ' +
                   'External_Status__c, CreatedDate, LastModifiedDate ' +
                   'FROM Case ' +
                   'WHERE (AccountId = :accountId OR Actioning_Account__c = :accountId) ';
        if (String.isNotBlank(statusFilter)) q += 'AND External_Status__c = :statusFilter ';
        if (String.isNotBlank(typeFilter))   q += 'AND Type = :typeFilter ';
        if (fd != null)                      q += 'AND CreatedDate >= :fd ';
        if (td != null)                      q += 'AND CreatedDate <= :td ';
        q += 'ORDER BY CreatedDate DESC LIMIT 200';
        return Database.query(q);
    }

    @AuraEnabled(cacheable=true)
    public static Case getServiceRequestDetail(Id caseId) {
        if (caseId == null) throw new AuraHandledException('Case ID is required.');
        Id accountId = getCurrentAccountId();
        List<Case> cases = [
            SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type,
                   External_Status__c, Description, CreatedDate, LastModifiedDate,
                   Completion_Date__c, Expected_Settlement__c,
                   Customer_Name__c, Customer_Email__c, Customer_Contact_Phone__c
            FROM Case
            WHERE Id = :caseId
            AND (AccountId = :accountId OR Actioning_Account__c = :accountId)
            LIMIT 1
        ];
        if (cases.isEmpty()) throw new AuraHandledException('Access denied.');
        return cases[0];
    }
}
