/**
 * Workday API wrapper. All callouts route through MuleSoft (`callout:MuleSoft_Workday`).
 * MuleSoft handles Workday SOAP envelope construction; this class stays in JSON.
 * Read ops: Get_Customers, Get_Suppliers — verified on murrayirrigation2 tenant.
 * Write ops: Submit_Customer_Invoice, Submit_Supplier_Invoice — verify on murrayirrigation2 before UAT.
 */
public with sharing class WorkdayService {

    private static final String NAMED_CRED = 'callout:MuleSoft_Workday';

    public class WorkdayResult {
        public Boolean success;
        public String docId;
        public String error;
    }

    public static WorkdayResult submitCustomerInvoice(Id transactionId, Id accountId, Decimal amount, String memo) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/wex/workday/customer-invoice');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(20000);
        req.setBody(JSON.serialize(new Map<String, Object>{
            'transactionId' => transactionId,
            'accountId' => accountId,
            'amount' => amount,
            'memo' => memo,
            'currency' => 'AUD',
            'revenueCategory' => 'WEX_FEES'
        }));
        HttpResponse res = new Http().send(req);

        WorkdayResult wr = new WorkdayResult();
        wr.success = res.getStatusCode() == 200;
        if (wr.success) {
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
            wr.docId = (String) body.get('docId');
        } else {
            wr.error = 'Workday customer invoice failed: ' + res.getStatusCode() + ' ' + res.getBody();
        }
        recordDoc(transactionId, accountId, 'Customer_Invoice', amount, wr, res.getBody());
        return wr;
    }

    public static WorkdayResult submitSupplierInvoice(Id transactionId, Id accountId, Decimal amount, String memo) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/wex/workday/supplier-invoice');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(20000);
        req.setBody(JSON.serialize(new Map<String, Object>{
            'transactionId' => transactionId,
            'accountId' => accountId,
            'amount' => amount,
            'memo' => memo,
            'currency' => 'AUD',
            'spendCategory' => 'WEX_PROCEEDS'
        }));
        HttpResponse res = new Http().send(req);

        WorkdayResult wr = new WorkdayResult();
        wr.success = res.getStatusCode() == 200;
        if (wr.success) {
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
            wr.docId = (String) body.get('docId');
        } else {
            wr.error = 'Workday supplier invoice failed: ' + res.getStatusCode() + ' ' + res.getBody();
        }
        recordDoc(transactionId, accountId, 'Supplier_Invoice', amount, wr, res.getBody());
        return wr;
    }

    public static Map<String, Object> getCustomer(String customerId) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/wex/workday/customer/' + customerId);
        req.setMethod('GET');
        req.setTimeout(10000);
        HttpResponse res = new Http().send(req);
        if (res.getStatusCode() != 200) {
            throw new WEXExceptions.WorkdayException('Workday Get_Customers failed: ' + res.getStatusCode());
        }
        return (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
    }

    public static Map<String, Object> getSupplierBankDetails(String supplierId) {
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/wex/workday/supplier/' + supplierId);
        req.setMethod('GET');
        req.setTimeout(10000);
        HttpResponse res = new Http().send(req);
        if (res.getStatusCode() != 200) {
            throw new WEXExceptions.WorkdayException('Workday Get_Suppliers failed: ' + res.getStatusCode());
        }
        return (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
    }

    private static void recordDoc(Id txnId, Id accountId, String docType, Decimal amount,
                                   WorkdayResult wr, String rawResp) {
        try {
            WEX_Workday_Document__c doc = new WEX_Workday_Document__c(
                Workday_Doc_ID__c = wr.docId,
                Document_Type__c = docType,
                Related_Transaction__c = txnId,
                Account__c = accountId,
                Amount__c = amount,
                Status__c = wr.success ? 'Submitted' : 'Failed',
                Submitted_Date__c = System.now(),
                Workday_Response__c = rawResp == null ? null : rawResp.left(32000),
                Error_Message__c = wr.error == null ? null : wr.error.left(1000)
            );
            insert doc;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'Workday doc record failed: ' + e.getMessage());
        }
    }
}
