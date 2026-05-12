// ============================================================
// WEX Scratch Org Seed Data
// Run with: sf apex run --file scripts/apex/seed-data.apex --target-org WEX-Test
// ============================================================
// All WEX custom object fields are set via put() to bypass the Apex
// compiler's stale schema cache (objects deployed in the same session
// are not visible to the anonymous Apex compiler until cache refreshes).

System.debug('=== WEX Seed Data: Starting ===');

// ── 1. ACCOUNTS ──────────────────────────────────────────────────────────────

List<Account> accounts = new List<Account>{
    new Account(
        Name = 'Murray River Farms Pty Ltd',
        BillingCity = 'Deniliquin',
        BillingState = 'NSW',
        Phone = '02 5881 1001',
        Type = 'Customer'
    ),
    new Account(
        Name = 'Irrigation Investments Ltd',
        BillingCity = 'Echuca',
        BillingState = 'VIC',
        Phone = '03 5480 2002',
        Type = 'Customer'
    ),
    new Account(
        Name = 'Riverland Agricultural Trust',
        BillingCity = 'Moama',
        BillingState = 'NSW',
        Phone = '02 5881 3003',
        Type = 'Customer'
    ),
    new Account(
        Name = 'Southern Water Holdings',
        BillingCity = 'Shepparton',
        BillingState = 'VIC',
        Phone = '03 5831 4004',
        Type = 'Customer'
    )
};
insert accounts;
System.debug('Inserted ' + accounts.size() + ' Accounts');

Account mrfAccount = accounts[0]; // Murray River Farms
Account iilAccount = accounts[1]; // Irrigation Investments
Account ratAccount = accounts[2]; // Riverland Agricultural Trust
Account swhAccount = accounts[3]; // Southern Water Holdings

// ── 2. ALLOCATION ACCOUNTS ────────────────────────────────────────────────────
// Insert as Delegated first (bypasses Primary_Has_Owner validation rule),
// then update to Primary with Owner_Customer_ID__c in a second pass.

List<WEX_Allocation_Account__c> allocAccounts = new List<WEX_Allocation_Account__c>();
WEX_Allocation_Account__c aa;

aa = new WEX_Allocation_Account__c();
aa.put('Account__c', mrfAccount.Id);
aa.put('Allocation_Account_Code__c', 'MRF-001');
aa.put('Account_Type__c', 'Delegated');
aa.put('Available_Balance_ML__c', 2000.0);
aa.put('Trading_Enabled__c', true);
allocAccounts.add(aa);

aa = new WEX_Allocation_Account__c();
aa.put('Account__c', iilAccount.Id);
aa.put('Allocation_Account_Code__c', 'IIL-001');
aa.put('Account_Type__c', 'Delegated');
aa.put('Available_Balance_ML__c', 1500.0);
aa.put('Trading_Enabled__c', true);
allocAccounts.add(aa);

aa = new WEX_Allocation_Account__c();
aa.put('Account__c', ratAccount.Id);
aa.put('Allocation_Account_Code__c', 'RAT-001');
aa.put('Account_Type__c', 'Delegated');
aa.put('Available_Balance_ML__c', 2800.0);
aa.put('Trading_Enabled__c', true);
allocAccounts.add(aa);

aa = new WEX_Allocation_Account__c();
aa.put('Account__c', swhAccount.Id);
aa.put('Allocation_Account_Code__c', 'SWH-001');
aa.put('Account_Type__c', 'Delegated');
aa.put('Available_Balance_ML__c', 800.0);
aa.put('Trading_Enabled__c', true);
allocAccounts.add(aa);

// MRF-002: suspended account (Is_Suspended__c is a formula auto-derived from Suspension_Date__c)
aa = new WEX_Allocation_Account__c();
aa.put('Account__c', mrfAccount.Id);
aa.put('Allocation_Account_Code__c', 'MRF-002');
aa.put('Account_Type__c', 'Delegated');
aa.put('Available_Balance_ML__c', 500.0);
aa.put('Suspension_Reason__c', 'Outstanding fees pending resolution');
aa.put('Suspension_Date__c', Date.today().addDays(-5));
aa.put('Trading_Enabled__c', false);
allocAccounts.add(aa);

insert allocAccounts;

// Upgrade to Primary + assign Owner_Customer_ID__c
List<Integer> customerIds = new List<Integer>{1001, 1002, 1003, 1004, 1005};
for (Integer i = 0; i < allocAccounts.size(); i++) {
    allocAccounts[i].put('Account_Type__c', 'Primary');
    allocAccounts[i].put('Owner_Customer_ID__c', customerIds[i]);
}
update allocAccounts;
System.debug('Inserted ' + allocAccounts.size() + ' Allocation Accounts');

WEX_Allocation_Account__c mrfAlloc = allocAccounts[0];
WEX_Allocation_Account__c iilAlloc = allocAccounts[1];
WEX_Allocation_Account__c ratAlloc = allocAccounts[2];
WEX_Allocation_Account__c swhAlloc = allocAccounts[3];

// ── 3. FEE STRUCTURES ─────────────────────────────────────────────────────────

WEX_Fee_Structure__c feeStructure = new WEX_Fee_Structure__c();
feeStructure.put('Name', 'Standard WEX Fee Schedule 2025-26');
feeStructure.put('Type__c', 'Buy_Standard');
feeStructure.put('Active__c', true);
feeStructure.put('Start_Date__c', Date.newInstance(2025, 7, 1));
feeStructure.put('End_Date__c', Date.newInstance(2026, 6, 30));
feeStructure.put('Percentage_Fee__c', 1.5);
feeStructure.put('Fixed_Fee__c', 0.0);
insert feeStructure;

WEX_Fee_Structure__c sellFeeStructure = new WEX_Fee_Structure__c();
sellFeeStructure.put('Name', 'Standard WEX Sell Fee Schedule 2025-26');
sellFeeStructure.put('Type__c', 'Sell_Standard');
sellFeeStructure.put('Active__c', true);
sellFeeStructure.put('Start_Date__c', Date.newInstance(2025, 7, 1));
sellFeeStructure.put('End_Date__c', Date.newInstance(2026, 6, 30));
sellFeeStructure.put('Percentage_Fee__c', 1.0);
sellFeeStructure.put('Fixed_Fee__c', 0.0);
insert sellFeeStructure;

List<WEX_Fee_Tier__c> feeTiers = new List<WEX_Fee_Tier__c>();
WEX_Fee_Tier__c ft;

ft = new WEX_Fee_Tier__c();
ft.put('Fee_Structure__c', feeStructure.Id);
ft.put('Min_Amount__c', 0.0);
ft.put('Max_Amount__c', 100.0);
ft.put('Percentage_Fee__c', 1.5);
ft.put('Fixed_Fee__c', 0.0);
feeTiers.add(ft);

ft = new WEX_Fee_Tier__c();
ft.put('Fee_Structure__c', feeStructure.Id);
ft.put('Min_Amount__c', 100.0);
ft.put('Max_Amount__c', 500.0);
ft.put('Percentage_Fee__c', 1.2);
ft.put('Fixed_Fee__c', 0.0);
feeTiers.add(ft);

ft = new WEX_Fee_Tier__c();
ft.put('Fee_Structure__c', feeStructure.Id);
ft.put('Min_Amount__c', 500.0);
ft.put('Max_Amount__c', 99999.0);
ft.put('Percentage_Fee__c', 1.0);
ft.put('Fixed_Fee__c', 0.0);
feeTiers.add(ft);

insert feeTiers;
System.debug('Inserted 2 Fee Structures + ' + feeTiers.size() + ' Tiers');

// ── 4. SEASON ─────────────────────────────────────────────────────────────────

WEX_Season__c currentSeason = new WEX_Season__c();
currentSeason.put('Name', '2025-26 Water Year');
currentSeason.put('Status__c', 'Open');
currentSeason.put('Start_Date__c', Date.newInstance(2025, 7, 1));
currentSeason.put('End_Date__c', Date.newInstance(2026, 6, 30));
insert currentSeason;
System.debug('Inserted Season: 2025-26 Water Year');

// ── 5. MARKET PRICES ─────────────────────────────────────────────────────────

List<WEX_Market_Price__c> marketPrices = new List<WEX_Market_Price__c>();
WEX_Market_Price__c mp;

mp = new WEX_Market_Price__c();
mp.put('Water_Type__c', 'WE');
mp.put('Weighted_Avg_Price__c', 185.50);
mp.put('Highest_Buy_Price__c', 192.00);
mp.put('Lowest_Sell_Price__c', 179.00);
mp.put('Total_Volume__c', 1250.0);
mp.put('Total_Value__c', 231875.0);
mp.put('Record_Date__c', DateTime.now().addDays(-3));
marketPrices.add(mp);

mp = new WEX_Market_Price__c();
mp.put('Water_Type__c', 'WE');
mp.put('Weighted_Avg_Price__c', 187.00);
mp.put('Highest_Buy_Price__c', 193.50);
mp.put('Lowest_Sell_Price__c', 181.00);
mp.put('Total_Volume__c', 980.0);
mp.put('Total_Value__c', 183260.0);
mp.put('Record_Date__c', DateTime.now().addDays(-2));
marketPrices.add(mp);

mp = new WEX_Market_Price__c();
mp.put('Water_Type__c', 'WE');
mp.put('Weighted_Avg_Price__c', 188.75);
mp.put('Highest_Buy_Price__c', 195.00);
mp.put('Lowest_Sell_Price__c', 182.00);
mp.put('Total_Volume__c', 1500.0);
mp.put('Total_Value__c', 283125.0);
mp.put('Record_Date__c', DateTime.now().addDays(-1));
marketPrices.add(mp);

mp = new WEX_Market_Price__c();
mp.put('Water_Type__c', 'WT');
mp.put('Weighted_Avg_Price__c', 320.00);
mp.put('Highest_Buy_Price__c', 328.00);
mp.put('Lowest_Sell_Price__c', 312.00);
mp.put('Total_Volume__c', 300.0);
mp.put('Total_Value__c', 96000.0);
mp.put('Record_Date__c', DateTime.now().addDays(-1));
marketPrices.add(mp);

mp = new WEX_Market_Price__c();
mp.put('Water_Type__c', 'DE');
mp.put('Weighted_Avg_Price__c', 95.00);
mp.put('Highest_Buy_Price__c', 98.00);
mp.put('Lowest_Sell_Price__c', 92.00);
mp.put('Total_Volume__c', 150.0);
mp.put('Total_Value__c', 14250.0);
mp.put('Record_Date__c', DateTime.now().addDays(-1));
marketPrices.add(mp);

insert marketPrices;
System.debug('Inserted ' + marketPrices.size() + ' Market Price records');

// ── 6. SELL ORDERS (open on the book) ────────────────────────────────────────

List<WEX_Sell_Order__c> sellOrders = new List<WEX_Sell_Order__c>();
WEX_Sell_Order__c so;

// MRF selling WE at $183 — priced to match IIL buy at $188
so = new WEX_Sell_Order__c();
so.put('Allocation_Account__c', mrfAlloc.Id);
so.put('Account__c', mrfAccount.Id);
so.put('Water_Type__c', 'WE');
so.put('Quantity_ML__c', 100.0);
so.put('Filled_Quantity_ML__c', 0.0);
so.put('Price_per_ML__c', 183.00);
so.put('Status__c', 'Listed');
so.put('Listed_Date__c', DateTime.now().addDays(-2));
sellOrders.add(so);

// MRF selling WE at $186
so = new WEX_Sell_Order__c();
so.put('Allocation_Account__c', mrfAlloc.Id);
so.put('Account__c', mrfAccount.Id);
so.put('Water_Type__c', 'WE');
so.put('Quantity_ML__c', 200.0);
so.put('Filled_Quantity_ML__c', 0.0);
so.put('Price_per_ML__c', 186.00);
so.put('Status__c', 'Listed');
so.put('Listed_Date__c', DateTime.now().addDays(-1));
sellOrders.add(so);

// RAT selling WT (Water Title)
so = new WEX_Sell_Order__c();
so.put('Allocation_Account__c', ratAlloc.Id);
so.put('Account__c', ratAccount.Id);
so.put('Water_Type__c', 'WT');
so.put('Quantity_ML__c', 80.0);
so.put('Filled_Quantity_ML__c', 0.0);
so.put('Price_per_ML__c', 315.00);
so.put('Status__c', 'Listed');
so.put('Listed_Date__c', DateTime.now().addDays(-3));
sellOrders.add(so);

// SWH selling DE (Domestic Entitlement)
so = new WEX_Sell_Order__c();
so.put('Allocation_Account__c', swhAlloc.Id);
so.put('Account__c', swhAccount.Id);
so.put('Water_Type__c', 'DE');
so.put('Quantity_ML__c', 50.0);
so.put('Filled_Quantity_ML__c', 0.0);
so.put('Price_per_ML__c', 93.00);
so.put('Status__c', 'Listed');
so.put('Listed_Date__c', DateTime.now());
sellOrders.add(so);

// RAT partially filled — sitting on the book
so = new WEX_Sell_Order__c();
so.put('Allocation_Account__c', ratAlloc.Id);
so.put('Account__c', ratAccount.Id);
so.put('Water_Type__c', 'WE');
so.put('Quantity_ML__c', 300.0);
so.put('Filled_Quantity_ML__c', 120.0);
so.put('Price_per_ML__c', 184.00);
so.put('Status__c', 'Part_Filled');
so.put('Listed_Date__c', DateTime.now().addDays(-4));
sellOrders.add(so);

insert sellOrders;
System.debug('Inserted ' + sellOrders.size() + ' Sell Orders');

// ── 7. BUY ORDERS (open on the book) ─────────────────────────────────────────

List<WEX_Buy_Order__c> buyOrders = new List<WEX_Buy_Order__c>();
WEX_Buy_Order__c bo;

// IIL buying WE at $188 — will match MRF's $183 sell above
bo = new WEX_Buy_Order__c();
bo.put('Allocation_Account__c', iilAlloc.Id);
bo.put('Account__c', iilAccount.Id);
bo.put('Water_Type__c', 'WE');
bo.put('Quantity_ML__c', 150.0);
bo.put('Filled_Quantity_ML__c', 0.0);
bo.put('Price_per_ML__c', 188.00);
bo.put('Status__c', 'Listed');
bo.put('Listed_Date__c', DateTime.now().addDays(-1));
bo.put('Payment_Method__c', 'Account');
buyOrders.add(bo);

// IIL buying WT
bo = new WEX_Buy_Order__c();
bo.put('Allocation_Account__c', iilAlloc.Id);
bo.put('Account__c', iilAccount.Id);
bo.put('Water_Type__c', 'WT');
bo.put('Quantity_ML__c', 50.0);
bo.put('Filled_Quantity_ML__c', 0.0);
bo.put('Price_per_ML__c', 318.00);
bo.put('Status__c', 'Listed');
bo.put('Listed_Date__c', DateTime.now().addDays(-2));
bo.put('Payment_Method__c', 'Account');
buyOrders.add(bo);

// RAT buying WE — lower bid, sitting on the book
bo = new WEX_Buy_Order__c();
bo.put('Allocation_Account__c', ratAlloc.Id);
bo.put('Account__c', ratAccount.Id);
bo.put('Water_Type__c', 'WE');
bo.put('Quantity_ML__c', 200.0);
bo.put('Filled_Quantity_ML__c', 0.0);
bo.put('Price_per_ML__c', 180.00);
bo.put('Status__c', 'Listed');
bo.put('Listed_Date__c', DateTime.now().addDays(-5));
bo.put('Payment_Method__c', 'Account');
buyOrders.add(bo);

// SWH buying DE
bo = new WEX_Buy_Order__c();
bo.put('Allocation_Account__c', swhAlloc.Id);
bo.put('Account__c', swhAccount.Id);
bo.put('Water_Type__c', 'DE');
bo.put('Quantity_ML__c', 30.0);
bo.put('Filled_Quantity_ML__c', 0.0);
bo.put('Price_per_ML__c', 96.00);
bo.put('Status__c', 'Listed');
bo.put('Listed_Date__c', DateTime.now());
bo.put('Payment_Method__c', 'Account');
buyOrders.add(bo);

insert buyOrders;
System.debug('Inserted ' + buyOrders.size() + ' Buy Orders');

// ── 8. HISTORICAL TRANSACTIONS (already settled) ──────────────────────────────

WEX_Sell_Order__c historicSell = new WEX_Sell_Order__c();
historicSell.put('Allocation_Account__c', mrfAlloc.Id);
historicSell.put('Account__c', mrfAccount.Id);
historicSell.put('Water_Type__c', 'WE');
historicSell.put('Quantity_ML__c', 250.0);
historicSell.put('Filled_Quantity_ML__c', 250.0);
historicSell.put('Price_per_ML__c', 182.00);
historicSell.put('Status__c', 'Filled');
historicSell.put('Listed_Date__c', DateTime.now().addDays(-14));
insert historicSell;

WEX_Buy_Order__c historicBuy = new WEX_Buy_Order__c();
historicBuy.put('Allocation_Account__c', iilAlloc.Id);
historicBuy.put('Account__c', iilAccount.Id);
historicBuy.put('Water_Type__c', 'WE');
historicBuy.put('Quantity_ML__c', 250.0);
historicBuy.put('Filled_Quantity_ML__c', 250.0);
historicBuy.put('Price_per_ML__c', 190.00);
historicBuy.put('Status__c', 'Filled');
historicBuy.put('Listed_Date__c', DateTime.now().addDays(-14));
historicBuy.put('Payment_Method__c', 'Account');
insert historicBuy;

WEX_Transaction__c settledTxn = new WEX_Transaction__c();
settledTxn.put('Buy_Order__c', historicBuy.Id);
settledTxn.put('Sell_Order__c', historicSell.Id);
settledTxn.put('Trade_Date__c', DateTime.now().addDays(-14));
settledTxn.put('Water_Type__c', 'WE');
settledTxn.put('Quantity_ML__c', 250.0);
settledTxn.put('Unit_Price__c', 182.00);
settledTxn.put('Status__c', 'Settled');
settledTxn.put('Government_Notification_Status__c', 'Sent');
settledTxn.put('Government_Notification_Date__c', DateTime.now().addDays(-13));
settledTxn.put('Reconciliation_Status__c', 'Matched');
settledTxn.put('Buy_Fee__c', 250 * 182.00 * 0.015);
settledTxn.put('Sell_Fee__c', 250 * 182.00 * 0.010);
insert settledTxn;
System.debug('Inserted 1 settled Transaction');

// ── 9. PENDING TRANSACTION (matched, not yet settled) ─────────────────────────

WEX_Sell_Order__c pendingSell = new WEX_Sell_Order__c();
pendingSell.put('Allocation_Account__c', ratAlloc.Id);
pendingSell.put('Account__c', ratAccount.Id);
pendingSell.put('Water_Type__c', 'WT');
pendingSell.put('Quantity_ML__c', 30.0);
pendingSell.put('Filled_Quantity_ML__c', 30.0);
pendingSell.put('Price_per_ML__c', 316.00);
pendingSell.put('Status__c', 'Filled');
pendingSell.put('Listed_Date__c', DateTime.now().addDays(-1));
insert pendingSell;

WEX_Buy_Order__c pendingBuy = new WEX_Buy_Order__c();
pendingBuy.put('Allocation_Account__c', swhAlloc.Id);
pendingBuy.put('Account__c', swhAccount.Id);
pendingBuy.put('Water_Type__c', 'WT');
pendingBuy.put('Quantity_ML__c', 30.0);
pendingBuy.put('Filled_Quantity_ML__c', 30.0);
pendingBuy.put('Price_per_ML__c', 322.00);
pendingBuy.put('Status__c', 'Filled');
pendingBuy.put('Listed_Date__c', DateTime.now().addDays(-1));
pendingBuy.put('Payment_Method__c', 'Account');
insert pendingBuy;

WEX_Transaction__c pendingTxn = new WEX_Transaction__c();
pendingTxn.put('Buy_Order__c', pendingBuy.Id);
pendingTxn.put('Sell_Order__c', pendingSell.Id);
pendingTxn.put('Trade_Date__c', DateTime.now().addHours(-2));
pendingTxn.put('Water_Type__c', 'WT');
pendingTxn.put('Quantity_ML__c', 30.0);
pendingTxn.put('Unit_Price__c', 316.00);
pendingTxn.put('Status__c', 'Pending');
pendingTxn.put('Government_Notification_Status__c', 'Pending');
pendingTxn.put('Buy_Fee__c', 30 * 316.00 * 0.015);
pendingTxn.put('Sell_Fee__c', 30 * 316.00 * 0.010);
insert pendingTxn;
System.debug('Inserted 1 Pending Transaction');

// ── 10. PRICE ALERT NOTIFICATIONS ─────────────────────────────────────────────

List<WEX_Notification__c> notifications = new List<WEX_Notification__c>();
WEX_Notification__c notif;

notif = new WEX_Notification__c();
notif.put('Allocation_Account__c', iilAlloc.Id);
notif.put('Type__c', 'Market_Price');
notif.put('Water_Type__c', 'WE');
notif.put('Direction__c', 'Below');
notif.put('Target_Price__c', 180.00);
notif.put('Delivery_Method__c', 'Email');
notif.put('Is_Active__c', true);
notif.put('Contact_Info__c', 'trader@irrigationinvestments.com.au');
notif.put('Soft_Delete__c', false);
notifications.add(notif);

notif = new WEX_Notification__c();
notif.put('Allocation_Account__c', mrfAlloc.Id);
notif.put('Type__c', 'Market_Price');
notif.put('Water_Type__c', 'WE');
notif.put('Direction__c', 'Above');
notif.put('Target_Price__c', 200.00);
notif.put('Delivery_Method__c', 'Email');
notif.put('Is_Active__c', true);
notif.put('Contact_Info__c', 'accounts@murrayriverfarms.com.au');
notif.put('Soft_Delete__c', false);
notifications.add(notif);

notif = new WEX_Notification__c();
notif.put('Allocation_Account__c', ratAlloc.Id);
notif.put('Type__c', 'Market_Price');
notif.put('Water_Type__c', 'WT');
notif.put('Direction__c', 'Above');
notif.put('Target_Price__c', 325.00);
notif.put('Delivery_Method__c', 'Email');
notif.put('Is_Active__c', false);
notif.put('Contact_Info__c', 'finance@riverlandtrust.com.au');
notif.put('Soft_Delete__c', false);
notifications.add(notif);

insert notifications;
System.debug('Inserted ' + notifications.size() + ' Notifications');

// ── 11. ENCUMBRANCE ───────────────────────────────────────────────────────────

WEX_Encumbrance__c encumbrance = new WEX_Encumbrance__c();
encumbrance.put('Allocation_Account__c', mrfAlloc.Id);
encumbrance.put('Encumbrance_Type__c', 'Mortgage');
encumbrance.put('Status__c', 'Active');
encumbrance.put('Encumbrance_ID__c', 'ENC-2025-0042');
encumbrance.put('Dealing_Date__c', Date.today().addDays(-90));
encumbrance.put('End_Date__c', Date.today().addYears(5));
encumbrance.put('Reason__c', 'ANZ Bank mortgage over WEX allocation MRF-001');
insert encumbrance;
System.debug('Inserted 1 Encumbrance');

// ── DONE ──────────────────────────────────────────────────────────────────────

System.debug('');
System.debug('=== WEX Seed Data Complete ===');
System.debug('Accounts:            4');
System.debug('Allocation Accounts: 5 (1 suspended)');
System.debug('Fee Structures:      2 (buy + sell)');
System.debug('Fee Tiers:           3');
System.debug('Season:              1 (Open)');
System.debug('Market Prices:       5 (3x WE, 1x WT, 1x DE)');
System.debug('Sell Orders:         5 (4 Listed, 1 Part_Filled) + 2 historical');
System.debug('Buy Orders:          4 (Listed) + 2 historical');
System.debug('Transactions:        2 (1 Settled, 1 Pending)');
System.debug('Notifications:       3 (2 active, 1 inactive)');
System.debug('Encumbrances:        1');
System.debug('');
System.debug('Ready-to-match pair: IIL buy WE @$188 vs MRF sell WE @$183');
System.debug('  -> Create a new buy order for WE >= $183 to see matching fire');
