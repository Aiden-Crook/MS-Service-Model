/**
 * Test data factory for WEX Apex unit tests.
 */
@isTest
public class TestDataFactory {

    public static Account createAccount(String name) {
        Account a = new Account(
            Name = name,
            TitlesRegister_Customer_ID__c = Integer.valueOf((Math.random() * 1000000).round()),
            Account_Status__c = 'Active'
        );
        insert a;
        return a;
    }

    public static WEX_Allocation_Account__c createAllocation(Account account, String code, String type) {
        WEX_Allocation_Account__c alloc = new WEX_Allocation_Account__c(
            Name = code,
            Allocation_Account_Code__c = code,
            Account__c = account.Id,
            Account_Type__c = type,
            Owner_Customer_ID__c = type == 'Primary' ? account.TitlesRegister_Customer_ID__c : null,
            Trading_Enabled__c = true
        );
        insert alloc;
        return alloc;
    }

    public static WEX_Entitlement__c createEntitlement(WEX_Allocation_Account__c alloc, String entClass, Decimal quantity) {
        WEX_Entitlement__c e = new WEX_Entitlement__c(
            Entitlement_ID__c = 'ENT-' + Math.round(Math.random() * 1000000),
            Allocation_Account__c = alloc.Id,
            Entitlement_Class__c = entClass,
            Quantity_ML__c = quantity,
            Status__c = 'Active',
            Start_Date__c = Date.today()
        );
        insert e;
        return e;
    }

    public static WEX_Buy_Order__c createBuyOrder(Account account, WEX_Allocation_Account__c alloc,
                                                   Decimal qty, Decimal price, String waterType) {
        WEX_Buy_Order__c o = new WEX_Buy_Order__c(
            Account__c = account.Id,
            Allocation_Account__c = alloc.Id,
            Quantity_ML__c = qty,
            Price_per_ML__c = price,
            Water_Type__c = waterType,
            Payment_Method__c = 'Account',
            Status__c = 'Active',
            Listed_Date__c = System.now()
        );
        insert o;
        return o;
    }

    public static WEX_Sell_Order__c createSellOrder(Account account, WEX_Allocation_Account__c alloc,
                                                     Decimal qty, Decimal price, String waterType) {
        WEX_Sell_Order__c o = new WEX_Sell_Order__c(
            Account__c = account.Id,
            Allocation_Account__c = alloc.Id,
            Quantity_ML__c = qty,
            Price_per_ML__c = price,
            Water_Type__c = waterType,
            Status__c = 'Active',
            Listed_Date__c = System.now()
        );
        insert o;
        return o;
    }
}
