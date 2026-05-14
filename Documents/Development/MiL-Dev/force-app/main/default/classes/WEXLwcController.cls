public with sharing class WEXLwcController {

    // ── Market Ticker ──────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Market_Price__c> getLatestMarketPrices() {
        return [
            SELECT Id, Water_Type__c, Weighted_Avg_Price__c, Highest_Buy_Price__c,
                   Lowest_Sell_Price__c, Total_Volume__c, Total_Value__c, Record_Date__c
            FROM WEX_Market_Price__c
            ORDER BY Record_Date__c DESC
            LIMIT 20
        ];
    }

    // ── Order Book ─────────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getOrderBook(String waterType) {
        List<WEX_Buy_Order__c> buyOrders = [
            SELECT Id, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c
            FROM WEX_Buy_Order__c
            WHERE Status__c IN ('Open', 'Listed', 'Active', 'Part_Filled')
            AND Water_Type__c = :waterType
            ORDER BY Price_per_ML__c DESC
            LIMIT 50
        ];
        List<WEX_Sell_Order__c> sellOrders = [
            SELECT Id, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c
            FROM WEX_Sell_Order__c
            WHERE Status__c IN ('Open', 'Listed', 'Active', 'Part_Filled')
            AND Water_Type__c = :waterType
            ORDER BY Price_per_ML__c ASC
            LIMIT 50
        ];
        return new Map<String, Object>{
            'buyOrders' => buyOrders,
            'sellOrders' => sellOrders
        };
    }

    // ── My Orders ──────────────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getMyOrders(String allocationAccountId) {
        List<WEX_Buy_Order__c> myBuys = [
            SELECT Id, Name, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c, Expiry_Date__c, Fee_Amount__c
            FROM WEX_Buy_Order__c
            WHERE Allocation_Account__c = :allocationAccountId
            ORDER BY Listed_Date__c DESC
            LIMIT 100
        ];
        List<WEX_Sell_Order__c> mySells = [
            SELECT Id, Name, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c, Expiry_Date__c, Fee_Amount__c
            FROM WEX_Sell_Order__c
            WHERE Allocation_Account__c = :allocationAccountId
            ORDER BY Listed_Date__c DESC
            LIMIT 100
        ];
        return new Map<String, Object>{
            'buyOrders' => myBuys,
            'sellOrders' => mySells
        };
    }

    // ── Cancel Order (look up Name from Id, then delegate to service) ──────────

    @AuraEnabled
    public static void cancelBuyOrder(String orderId) {
        try {
            WEX_Buy_Order__c o = [SELECT Name FROM WEX_Buy_Order__c WHERE Id = :orderId LIMIT 1];
            OrderManagementService.cancelBuyOrder(o.Name);
        } catch (WEXExceptions.ValidationException ve) {
            throw new AuraHandledException(ve.getMessage());
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled
    public static void cancelSellOrder(String orderId) {
        try {
            WEX_Sell_Order__c o = [SELECT Name FROM WEX_Sell_Order__c WHERE Id = :orderId LIMIT 1];
            OrderManagementService.cancelSellOrder(o.Name);
        } catch (WEXExceptions.ValidationException ve) {
            throw new AuraHandledException(ve.getMessage());
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Quote Calculator ───────────────────────────────────────────────────────

    @AuraEnabled
    public static Map<String, Object> calculateQuote(
        String allocationAccountId,
        String quoteType,
        String waterType,
        Decimal quantity,
        Decimal requestedPrice
    ) {
        try {
            QuoteCalculationService.QuoteRequest req = new QuoteCalculationService.QuoteRequest();
            req.allocationAccountId = allocationAccountId;
            req.direction = quoteType;
            req.waterType = waterType;
            req.quantity = quantity;
            req.price = requestedPrice != null ? requestedPrice : 0;

            QuoteCalculationService.QuoteResponse resp = quoteType == 'Buy'
                ? QuoteCalculationService.calculateBuyQuote(req)
                : QuoteCalculationService.calculateSellQuote(req);

            if (resp.denyReason != null) {
                throw new AuraHandledException(resp.denyReason);
            }
            return new Map<String, Object>{
                'quoteId'          => resp.quoteUuid,
                'matchingPrice'    => resp.matchingPrice,
                'matchingQuantity' => resp.matchingQuantity,
                'matchingFee'      => resp.matchingFee,
                'orderFee'         => resp.orderFee,
                'totalCost'        => (resp.matchingPrice != null ? resp.matchingQuantity * resp.matchingPrice : 0)
                                        + (resp.orderFee != null ? resp.orderFee : 0)
                                        + (resp.matchingFee != null ? resp.matchingFee : 0),
                'expiresAt'        => resp.expiresAt
            };
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled
    public static String commitQuote(String quoteId) {
        try {
            QuoteCommitmentService.CommitResult result = QuoteCommitmentService.commitQuote(quoteId, 'Full');
            if (!result.success) {
                throw new AuraHandledException(result.error);
            }
            return result.orderSerial;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Place Order (direct — bypasses quote, for limit orders) ───────────────

    @AuraEnabled
    public static String placeBuyOrder(
        String allocationAccountId,
        String waterType,
        Decimal quantity,
        Decimal pricePerMl,
        String paymentMethod
    ) {
        try {
            WEX_Allocation_Account__c alloc = [
                SELECT Id, Is_Suspended__c, Trading_Enabled__c FROM WEX_Allocation_Account__c
                WHERE Id = :allocationAccountId LIMIT 1
            ];
            if (alloc.Is_Suspended__c) throw new AuraHandledException('Account is suspended.');
            if (alloc.Trading_Enabled__c == false) throw new AuraHandledException('Trading is not enabled on this account.');

            WEX_Buy_Order__c order = new WEX_Buy_Order__c(
                Allocation_Account__c = allocationAccountId,
                Water_Type__c = waterType,
                Quantity_ML__c = quantity,
                Price_per_ML__c = pricePerMl,
                Payment_Method__c = paymentMethod,
                Status__c = 'Open',
                Listed_Date__c = System.today()
            );
            insert order;
            return order.Name;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled
    public static String placeSellOrder(
        String allocationAccountId,
        String waterType,
        Decimal quantity,
        Decimal pricePerMl
    ) {
        try {
            WEX_Allocation_Account__c alloc = [
                SELECT Id, Is_Suspended__c, Trading_Enabled__c FROM WEX_Allocation_Account__c
                WHERE Id = :allocationAccountId LIMIT 1
            ];
            if (alloc.Is_Suspended__c) throw new AuraHandledException('Account is suspended.');
            if (alloc.Trading_Enabled__c == false) throw new AuraHandledException('Trading is not enabled on this account.');

            WEX_Sell_Order__c order = new WEX_Sell_Order__c(
                Allocation_Account__c = allocationAccountId,
                Water_Type__c = waterType,
                Quantity_ML__c = quantity,
                Price_per_ML__c = pricePerMl,
                Status__c = 'Open',
                Listed_Date__c = System.today()
            );
            insert order;
            return order.Name;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Transaction History ────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Transaction__c> getTransactionHistory(String allocationAccountId) {
        return [
            SELECT Id, Name, Status__c, Quantity_ML__c, Buy_Fee__c, Sell_Fee__c,
                   Buyer_Account_Name__c, Seller_Account_Name__c,
                   Government_Notification_Status__c, Reconciliation_Status__c,
                   CreatedDate
            FROM WEX_Transaction__c
            WHERE Buy_Order__r.Allocation_Account__c = :allocationAccountId
            OR Sell_Order__r.Allocation_Account__c = :allocationAccountId
            ORDER BY CreatedDate DESC
            LIMIT 200
        ];
    }

    // ── Notification Manager ───────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Notification__c> getNotifications(String allocationAccountId) {
        return [
            SELECT Id, Type__c, Water_Type__c, Direction__c, Target_Price__c,
                   Delivery_Method__c, Is_Active__c, Last_Triggered__c, Contact_Info__c
            FROM WEX_Notification__c
            WHERE Allocation_Account__c = :allocationAccountId
            AND Soft_Delete__c = false
            ORDER BY CreatedDate DESC
            LIMIT 100
        ];
    }

    @AuraEnabled
    public static void toggleNotification(String notificationId, Boolean isActive) {
        try {
            update new WEX_Notification__c(Id = notificationId, Is_Active__c = isActive);
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    @AuraEnabled
    public static void deleteNotification(String notificationId) {
        try {
            update new WEX_Notification__c(Id = notificationId, Soft_Delete__c = true, Is_Active__c = false);
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Broker Customer Selector ───────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Allocation_Account__c> getAccountsByBroker(String accountId) {
        return [
            SELECT Id, Name, Account_Type__c, Available_Balance_ML__c,
                   Current_Allocation_ML__c, Is_Suspended__c, Account__r.Name,
                   Allocation_Account_Code__c
            FROM WEX_Allocation_Account__c
            WHERE Account__c = :accountId
            ORDER BY Name ASC
            LIMIT 200
        ];
    }

    // ── Public Market View ─────────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getPublicMarketSummary() {
        List<WEX_Market_Price__c> prices = [
            SELECT Id, Water_Type__c, Weighted_Avg_Price__c, Highest_Buy_Price__c,
                   Lowest_Sell_Price__c, Total_Volume__c, Record_Date__c
            FROM WEX_Market_Price__c
            ORDER BY Record_Date__c DESC
            LIMIT 10
        ];
        Integer openBuys = [SELECT COUNT() FROM WEX_Buy_Order__c
                            WHERE Status__c IN ('Open', 'Listed', 'Active', 'Part_Filled')];
        Integer openSells = [SELECT COUNT() FROM WEX_Sell_Order__c
                             WHERE Status__c IN ('Open', 'Listed', 'Active', 'Part_Filled')];
        return new Map<String, Object>{
            'prices' => prices,
            'openBuyCount' => openBuys,
            'openSellCount' => openSells
        };
    }

    // ── Portal: My Allocation Accounts ────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Allocation_Account__c> getMyAllocationAccounts() {
        User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (u.ContactId == null) return new List<WEX_Allocation_Account__c>();
        Contact c = [SELECT AccountId FROM Contact WHERE Id = :u.ContactId LIMIT 1];
        if (c.AccountId == null) return new List<WEX_Allocation_Account__c>();
        return [
            SELECT Id, Name, Allocation_Account_Code__c, Available_Balance_ML__c,
                   Account_Type__c, Is_Suspended__c, Trading_Enabled__c
            FROM WEX_Allocation_Account__c
            WHERE Account__c = :c.AccountId
            ORDER BY Name ASC
        ];
    }

    // ── Portal: Broker Agreements ──────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Broker_Agreement__c> getBrokerAgreements() {
        User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (u.ContactId == null) return new List<WEX_Broker_Agreement__c>();
        Contact c = [SELECT AccountId FROM Contact WHERE Id = :u.ContactId LIMIT 1];
        if (c.AccountId == null) return new List<WEX_Broker_Agreement__c>();
        return [
            SELECT Id, Name, Client_Account__r.Name, Agreement_Date__c, Expiry_Date__c, Status__c
            FROM WEX_Broker_Agreement__c
            WHERE Broker_Account__c = :c.AccountId
            ORDER BY Agreement_Date__c DESC
            LIMIT 100
        ];
    }

    // ── Portal: Client Allocation Accounts (Broker view) ──────────────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Allocation_Account__c> getClientAllocationAccounts(String clientId) {
        return [
            SELECT Id, Name, Allocation_Account_Code__c, Available_Balance_ML__c,
                   Account_Type__c, Is_Suspended__c
            FROM WEX_Allocation_Account__c
            WHERE Account__c = :clientId
            ORDER BY Name ASC
            LIMIT 100
        ];
    }

    // ── All-Accounts Order View (Portal My Orders page) ───────────────────────

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getAllMyOrders() {
        List<WEX_Allocation_Account__c> allocs = getMyAllocationAccounts();
        if (allocs.isEmpty()) {
            return new Map<String, Object>{ 'buyOrders' => new List<Object>(), 'sellOrders' => new List<Object>() };
        }
        Set<Id> allocIds = new Map<Id, WEX_Allocation_Account__c>(allocs).keySet();
        List<WEX_Buy_Order__c> myBuys = [
            SELECT Id, Name, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c, Expiry_Date__c, Fee_Amount__c,
                   Allocation_Account__r.Name
            FROM WEX_Buy_Order__c
            WHERE Allocation_Account__c IN :allocIds
            ORDER BY Listed_Date__c DESC
            LIMIT 200
        ];
        List<WEX_Sell_Order__c> mySells = [
            SELECT Id, Name, Price_per_ML__c, Quantity_ML__c, Remaining_Quantity_ML__c,
                   Status__c, Water_Type__c, Listed_Date__c, Expiry_Date__c, Fee_Amount__c,
                   Allocation_Account__r.Name
            FROM WEX_Sell_Order__c
            WHERE Allocation_Account__c IN :allocIds
            ORDER BY Listed_Date__c DESC
            LIMIT 200
        ];
        return new Map<String, Object>{ 'buyOrders' => myBuys, 'sellOrders' => mySells };
    }

    // ── All-Accounts Transaction View (Portal Transactions page) ──────────────

    @AuraEnabled(cacheable=true)
    public static List<WEX_Transaction__c> getAllMyTransactions() {
        List<WEX_Allocation_Account__c> allocs = getMyAllocationAccounts();
        if (allocs.isEmpty()) return new List<WEX_Transaction__c>();
        Set<Id> allocIds = new Map<Id, WEX_Allocation_Account__c>(allocs).keySet();
        return [
            SELECT Id, Name, Status__c, Quantity_ML__c, Buy_Fee__c, Sell_Fee__c,
                   Buyer_Account_Name__c, Seller_Account_Name__c,
                   Government_Notification_Status__c, Reconciliation_Status__c,
                   CreatedDate
            FROM WEX_Transaction__c
            WHERE Buy_Order__r.Allocation_Account__c IN :allocIds
            OR Sell_Order__r.Allocation_Account__c IN :allocIds
            ORDER BY CreatedDate DESC
            LIMIT 500
        ];
    }

    // ── Create Notification (Price Alert) ─────────────────────────────────────

    @AuraEnabled
    public static void createNotification(
        String allocationAccountId,
        String type,
        String waterType,
        String direction,
        Decimal targetPrice,
        String deliveryMethod,
        String contactInfo
    ) {
        try {
            insert new WEX_Notification__c(
                Allocation_Account__c = allocationAccountId,
                Type__c = type,
                Water_Type__c = waterType,
                Direction__c = direction,
                Target_Price__c = targetPrice,
                Delivery_Method__c = deliveryMethod,
                Contact_Info__c = contactInfo,
                Is_Active__c = true,
                Soft_Delete__c = false
            );
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Update Sell Order Price ────────────────────────────────────────────────

    @AuraEnabled
    public static void updateSellOrderPrice(String orderId, Decimal newPrice) {
        try {
            WEX_Sell_Order__c o = [SELECT Id, Status__c FROM WEX_Sell_Order__c WHERE Id = :orderId LIMIT 1];
            if (o.Status__c != 'Open') throw new AuraHandledException('Only Open orders can be edited.');
            if (newPrice == null || newPrice <= 0) throw new AuraHandledException('Price must be greater than zero.');
            o.Price_per_ML__c = newPrice;
            update o;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Update Buy Bid (withdraw + relist with new price/quantity) ─────────────

    @AuraEnabled
    public static String updateBuyBid(String orderId, Decimal newPrice, Decimal newQuantity) {
        try {
            WEX_Buy_Order__c o = [
                SELECT Id, Name, Status__c, Allocation_Account__c, Water_Type__c, Payment_Method__c
                FROM WEX_Buy_Order__c WHERE Id = :orderId LIMIT 1
            ];
            if (o.Status__c != 'Open') throw new AuraHandledException('Only Open orders can be edited.');
            if (newPrice == null || newPrice <= 0) throw new AuraHandledException('Price must be greater than zero.');
            if (newQuantity == null || newQuantity <= 0) throw new AuraHandledException('Quantity must be greater than zero.');
            if (newQuantity > 1000) throw new AuraHandledException('Buy bid quantity cannot exceed 1,000 ML.');
            OrderManagementService.cancelBuyOrder(o.Name);
            WEX_Buy_Order__c newOrder = new WEX_Buy_Order__c(
                Allocation_Account__c = o.Allocation_Account__c,
                Water_Type__c = o.Water_Type__c,
                Quantity_ML__c = newQuantity,
                Price_per_ML__c = newPrice,
                Payment_Method__c = o.Payment_Method__c,
                Status__c = 'Open',
                Listed_Date__c = System.today()
            );
            insert newOrder;
            return newOrder.Name;
        } catch (AuraHandledException e) {
            throw e;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Encumbered Balance (sum of active sell order remaining qty) ────────────

    @AuraEnabled(cacheable=true)
    public static Decimal getEncumberedBalance(String allocationAccountId) {
        AggregateResult[] agg = [
            SELECT SUM(Remaining_Quantity_ML__c) total
            FROM WEX_Sell_Order__c
            WHERE Allocation_Account__c = :allocationAccountId
            AND Status__c IN ('Open', 'Part_Filled')
        ];
        if (agg.isEmpty() || agg[0].get('total') == null) return 0;
        return (Decimal) agg[0].get('total');
    }

    // ── Internal Transfer ──────────────────────────────────────────────────────

    @AuraEnabled
    public static String executeInternalTransfer(
        String fromAllocationAccountId,
        String toAllocationAccountId,
        Decimal quantity,
        String waterType
    ) {
        try {
            WEX_Transfer__c result = TransferService.executeTransfer(
                fromAllocationAccountId,
                toAllocationAccountId,
                quantity,
                waterType
            );
            return result.Id;
        } catch (WEXExceptions.ValidationException ve) {
            throw new AuraHandledException(ve.getMessage());
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }

    // ── Sync Status Dashboard ──────────────────────────────────────────────────

    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getSyncStatus() {
        Integer pendingWorkday = [
            SELECT COUNT() FROM WEX_Transaction__c
            WHERE Buyer_Workday_Doc_ID__c = null
            AND Status__c = 'Settled'
        ];
        Integer pendingDms = [
            SELECT COUNT() FROM WEX_Transaction__c
            WHERE DMS_Transfer_Id__c = null
            AND Status__c = 'Settled'
        ];
        Integer pendingGovNotify = [
            SELECT COUNT() FROM WEX_Transaction__c
            WHERE Government_Notification_Status__c = 'Pending'
        ];
        Integer apiErrors = [
            SELECT COUNT() FROM WEX_API_Log__c
            WHERE Status_Code__c >= 400
            AND CreatedDate = LAST_N_DAYS:1
        ];
        return new Map<String, Object>{
            'pendingWorkdayDocs' => pendingWorkday,
            'pendingDmsTransfers' => pendingDms,
            'pendingGovNotifications' => pendingGovNotify,
            'recentApiErrors' => apiErrors
        };
    }
}
