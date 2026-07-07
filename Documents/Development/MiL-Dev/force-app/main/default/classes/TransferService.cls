/**
 * Direct allocation transfer between two allocation accounts.
 * Skips matching/settlement; goes straight to DMS.
 */
public with sharing class TransferService {

    @AuraEnabled
    public static WEX_Transfer__c executeTransfer(Id fromAllocId, Id toAllocId,
                                                    Decimal quantity, String waterType) {
        if (fromAllocId == toAllocId) {
            throw new WEXExceptions.ValidationException('From and to allocation accounts must differ');
        }
        if (quantity == null || quantity <= 0) {
            throw new WEXExceptions.ValidationException('Quantity must be positive');
        }

        WEX_Allocation_Account__c fromAlloc = AllocationAccountService.getById(fromAllocId);
        WEX_Allocation_Account__c toAlloc = AllocationAccountService.getById(toAllocId);

        if (fromAlloc.Is_Suspended__c || toAlloc.Is_Suspended__c) {
            throw new WEXExceptions.ValidationException('Cannot transfer to or from a suspended allocation');
        }
        if (fromAlloc.Available_Balance_ML__c != null && fromAlloc.Available_Balance_ML__c < quantity) {
            throw new WEXExceptions.ValidationException('Insufficient balance on source allocation');
        }

        WEX_Transfer__c transferRecord = new WEX_Transfer__c(
            From_Allocation_Account__c = fromAllocId,
            To_Allocation_Account__c = toAllocId,
            Quantity_ML__c = quantity,
            Water_Type__c = waterType,
            Transfer_Date__c = System.now(),
            Status__c = 'Pending',
            Initiated_By__c = UserInfo.getUserId()
        );
        insert transferRecord;
        DMSTransferAsync.executeTransfer(transferRecord.Id);
        return transferRecord;
    }
}
