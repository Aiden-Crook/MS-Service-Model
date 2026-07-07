/**
 * Async DMS transfer execution. Updates WEX_Transfer__c status on completion.
 */
public with sharing class DMSTransferAsync {

    @future(callout=true)
    public static void executeTransfer(Id transferId) {
        WEX_Transfer__c t = [
            SELECT Id, From_Allocation_Account__r.Allocation_Account_Code__c,
                   To_Allocation_Account__r.Allocation_Account_Code__c,
                   Quantity_ML__c, Water_Type__c
            FROM WEX_Transfer__c WHERE Id = :transferId LIMIT 1
        ];
        try {
            DMSService.TransferResult tr = DMSService.executeTransfer(
                t.From_Allocation_Account__r.Allocation_Account_Code__c,
                t.To_Allocation_Account__r.Allocation_Account_Code__c,
                t.Quantity_ML__c,
                String.valueOf(t.Water_Type__c),
                'TF-' + transferId
            );
            t.Status__c = tr.success ? 'Completed' : 'Failed';
            update t;
            if (tr.success) {
                EventBus.publish(new DMSTransferComplete__e(
                    DMS_Reference__c = tr.dmsTransferId,
                    Transaction_ID__c = transferId,
                    Quantity_ML__c = t.Quantity_ML__c
                ));
            }
        } catch (Exception e) {
            t.Status__c = 'Failed';
            update t;
        }
    }
}
