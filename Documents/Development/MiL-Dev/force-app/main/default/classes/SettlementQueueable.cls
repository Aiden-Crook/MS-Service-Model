/**
 * Settlement state machine:
 *   Pending            — transaction created, waiting for first settlement attempt
 *   Settling           — this queueable is actively processing it (DMS + Workday)
 *   Settled            — DMS transfer confirmed + Workday invoices submitted
 *   Pending_Settlement — settlement failed, retry job queued
 *   Failed             — max retries exceeded, manual intervention required
 *   Reversed           — settlement reversed post-settlement
 */
public with sharing class SettlementQueueable implements Queueable, Database.AllowsCallouts {
    private List<Id> transactionIds;
    private Integer retryCount;

    public SettlementQueueable(List<Id> transactionIds, Integer retryCount) {
        this.transactionIds = transactionIds;
        this.retryCount = retryCount == null ? 0 : retryCount;
    }

    public void execute(QueueableContext ctx) {
        if (transactionIds == null || transactionIds.isEmpty()) return;

        Id txnId = transactionIds[0];
        List<Id> remaining = new List<Id>();
        for (Integer i = 1; i < transactionIds.size(); i++) remaining.add(transactionIds[i]);

        WEX_Transaction__c txn = [
            SELECT Id, Status__c, Buy_Order__c, Sell_Order__c, Quantity_ML__c,
                   Unit_Price__c, Total_Amount__c, Water_Type__c,
                   Buy_Order__r.Account__c, Buy_Order__r.RecordType.DeveloperName,
                   Buy_Order__r.Allocation_Account__r.Allocation_Account_Code__c,
                   Sell_Order__r.Account__c, Sell_Order__r.RecordType.DeveloperName,
                   Sell_Order__r.Allocation_Account__r.Allocation_Account_Code__c
            FROM WEX_Transaction__c WHERE Id = :txnId LIMIT 1
        ];

        // Mark in-flight so retries and monitoring can see this is actively being processed
        txn.Status__c = 'Settling';
        update txn;

        try {
            DMSService.TransferResult tr = DMSService.executeTransfer(
                txn.Sell_Order__r.Allocation_Account__r.Allocation_Account_Code__c,
                txn.Buy_Order__r.Allocation_Account__r.Allocation_Account_Code__c,
                txn.Quantity_ML__c,
                String.valueOf(txn.Water_Type__c),
                'TX-' + txnId
            );
            if (tr == null || tr.success != true) {
                throw new WEXExceptions.SettlementException(tr == null ? 'DMS transfer null' : tr.error);
            }
            txn.DMS_Transfer_Id__c = tr.dmsTransferId;

            String buyMarketType = txn.Buy_Order__r.RecordType.DeveloperName == 'Market_Price' ? 'Market' : 'Standard';
            String sellMarketType = txn.Sell_Order__r.RecordType.DeveloperName == 'Market_Price' ? 'Market' : 'Standard';
            Decimal buyFee = BREService.calculateFee('Buy', buyMarketType, txn.Total_Amount__c);
            Decimal sellFee = BREService.calculateFee('Sell', sellMarketType, txn.Total_Amount__c);
            txn.Buy_Fee__c = buyFee;
            txn.Sell_Fee__c = sellFee;

            txn.Status__c = 'Settled';
            txn.Settlement_Error__c = null;
            update txn;

            // Single enqueue — WorkdayInvoiceQueueable chains buyer → seller internally
            List<WorkdayInvoiceQueueable.InvoiceTask> invoiceTasks = new List<WorkdayInvoiceQueueable.InvoiceTask>{
                new WorkdayInvoiceQueueable.InvoiceTask(txn.Id, 'Buyer', buyFee, txn.Buy_Order__r.Account__c),
                new WorkdayInvoiceQueueable.InvoiceTask(txn.Id, 'Seller', txn.Total_Amount__c - sellFee, txn.Sell_Order__r.Account__c)
            };
            System.enqueueJob(new WorkdayInvoiceQueueable(invoiceTasks));

            EventBus.publish(new OrderSettled__e(
                Transaction_ID__c = txn.Id,
                Buyer_Account_ID__c = txn.Buy_Order__r.Account__c,
                Seller_Account_ID__c = txn.Sell_Order__r.Account__c,
                Total_Amount__c = txn.Total_Amount__c
            ));

        } catch (Exception e) {
            handleFailure(txn, e);
        }

        if (!remaining.isEmpty()) {
            System.enqueueJob(new SettlementQueueable(remaining, 0));
        }
    }

    private void handleFailure(WEX_Transaction__c txn, Exception e) {
        Integer maxRetries = SystemSettings.getInt('settlement_retry_count', 3);
        if (retryCount < maxRetries) {
            txn.Status__c = 'Pending_Settlement';
            txn.Settlement_Error__c = (e.getMessage() == null ? 'Settlement failure' : e.getMessage()).left(255);
            update txn;
            System.scheduleBatch(
                new SettlementRetryBatch(new List<Id>{ txn.Id }, retryCount + 1),
                'Settlement Retry ' + txn.Id + ' attempt ' + (retryCount + 1),
                10
            );
        } else {
            txn.Status__c = 'Failed';
            txn.Settlement_Error__c = ('Max retries exceeded. Last: ' + e.getMessage()).left(255);
            update txn;
            System.debug(LoggingLevel.ERROR, 'Settlement permanently failed after ' + maxRetries + ' retries: ' + txn.Id);
        }
    }
}
