/**
 * Async Workday invoice submission. Processes tasks sequentially — processes the first
 * task in the list, then self-chains for the remainder to avoid the one-enqueueJob-per-
 * execute governor limit.
 */
public with sharing class WorkdayInvoiceQueueable implements Queueable, Database.AllowsCallouts {

    public class InvoiceTask {
        public Id transactionId;
        public String side; // 'Buyer' or 'Seller'
        public Decimal amount;
        public Id accountId;

        public InvoiceTask(Id txnId, String side, Decimal amount, Id accountId) {
            this.transactionId = txnId;
            this.side = side;
            this.amount = amount;
            this.accountId = accountId;
        }
    }

    private List<InvoiceTask> tasks;

    public WorkdayInvoiceQueueable(List<InvoiceTask> tasks) {
        this.tasks = tasks;
    }

    public void execute(QueueableContext ctx) {
        if (tasks == null || tasks.isEmpty()) return;

        InvoiceTask task = tasks.remove(0);
        try {
            String memo = 'WEX Transaction ' + task.transactionId + ' ' + task.side.toLowerCase() + ' settlement';
            WorkdayService.WorkdayResult wr = (task.side == 'Buyer')
                ? WorkdayService.submitCustomerInvoice(task.transactionId, task.accountId, task.amount, memo)
                : WorkdayService.submitSupplierInvoice(task.transactionId, task.accountId, task.amount, memo);

            if (wr.success) {
                WEX_Transaction__c upd = new WEX_Transaction__c(Id = task.transactionId);
                if (task.side == 'Buyer') upd.Buyer_Workday_Doc_ID__c = wr.docId;
                else upd.Seller_Workday_Doc_ID__c = wr.docId;
                update upd;
            } else {
                System.debug(LoggingLevel.ERROR, 'Workday invoice failed (' + task.side + '): ' + wr.error);
            }
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, 'Workday invoice exception (' + task.side + '): ' + e.getMessage());
        }

        // Chain next task — one enqueueJob per execute, compliant with governor limits
        if (!tasks.isEmpty()) {
            System.enqueueJob(new WorkdayInvoiceQueueable(tasks));
        }
    }
}
