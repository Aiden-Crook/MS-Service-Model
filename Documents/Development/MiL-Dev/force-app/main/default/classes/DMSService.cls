/**
 * DMS API wrapper. All callouts go to MuleSoft via named credential `MuleSoft_DMS`.
 *
 * TODO (Phase 4 spike): confirm DMS API endpoint shapes with the DMS owner.
 * Assumed REST contract per SALESFORCE_WEX_BUILD_SPEC §19.
 */
public with sharing class DMSService {

    private static final String NAMED_CRED = 'callout:MuleSoft_DMS';
    private static final Integer TIMEOUT_MS = 2000;

    public class BalanceResult {
        public String accountCode;
        public Map<String, Decimal> balances;
        public DateTime asOf;
    }

    public class ReserveResult {
        public Boolean success;
        public String reservationId;
        public Decimal availableAfter;
        public String error;
    }

    public class TransferResult {
        public Boolean success;
        public String dmsTransferId;
        public DateTime completedAt;
        public String error;
    }

    public static BalanceResult getBalance(String accountCode) {
        String cacheKey = 'balance_' + accountCode;
        Object cached = CacheManager.getBalance(cacheKey);
        if (cached != null) return (BalanceResult) cached;

        Long startMs = System.currentTimeMillis();
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/allocation/' + accountCode + '/balance');
        req.setMethod('GET');
        req.setTimeout(TIMEOUT_MS);
        HttpResponse res = new Http().send(req);

        Long duration = System.currentTimeMillis() - startMs;
        logSync('Balance_Read', accountCode, null, res.getStatusCode() == 200 ? 'Success' : 'Failed',
                null, null, res.getBody(), duration, res.getStatusCode() == 200 ? null : res.getBody());

        if (res.getStatusCode() != 200) {
            throw new WEXExceptions.DMSException('DMS balance read failed: ' + res.getStatusCode());
        }
        BalanceResult br = (BalanceResult) JSON.deserialize(res.getBody(), BalanceResult.class);
        Integer ttl = SystemSettings.getInt('cache_ttl_balance_seconds', 300);
        CacheManager.putBalance(cacheKey, br, ttl);
        return br;
    }

    public static ReserveResult reserve(String accountCode, String waterClass, Decimal quantity, String reservationRef) {
        Long startMs = System.currentTimeMillis();
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/allocation/' + accountCode + '/reserve');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(TIMEOUT_MS);
        req.setBody(JSON.serialize(new Map<String, Object>{
            'class' => waterClass,
            'quantity' => quantity,
            'reservationRef' => reservationRef
        }));
        HttpResponse res = new Http().send(req);
        Long duration = System.currentTimeMillis() - startMs;

        ReserveResult rr = res.getStatusCode() == 200
            ? (ReserveResult) JSON.deserialize(res.getBody(), ReserveResult.class)
            : new ReserveResult();
        if (res.getStatusCode() != 200) {
            rr.success = false;
            rr.error = 'DMS reserve failed: ' + res.getStatusCode();
        }

        logSync('Reserve', accountCode, quantity, rr.success == true ? 'Success' : 'Failed',
                req.getBody(), null, res.getBody(), duration, rr.error);
        return rr;
    }

    public static void release(String accountCode, String reservationId) {
        Long startMs = System.currentTimeMillis();
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/allocation/' + accountCode + '/release');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(TIMEOUT_MS);
        req.setBody(JSON.serialize(new Map<String, Object>{ 'reservationId' => reservationId }));
        HttpResponse res = new Http().send(req);
        Long duration = System.currentTimeMillis() - startMs;

        logSync('Release', accountCode, null, res.getStatusCode() == 200 ? 'Success' : 'Failed',
                req.getBody(), null, res.getBody(), duration,
                res.getStatusCode() == 200 ? null : 'DMS release failed: ' + res.getStatusCode());
    }

    public static TransferResult executeTransfer(String fromAccountCode, String toAccountCode,
                                                  Decimal quantity, String waterClass, String transactionRef) {
        Long startMs = System.currentTimeMillis();
        HttpRequest req = new HttpRequest();
        req.setEndpoint(NAMED_CRED + '/transfer');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(5000);
        req.setBody(JSON.serialize(new Map<String, Object>{
            'fromAccount' => fromAccountCode,
            'toAccount' => toAccountCode,
            'class' => waterClass,
            'quantity' => quantity,
            'transactionRef' => transactionRef
        }));
        HttpResponse res = new Http().send(req);
        Long duration = System.currentTimeMillis() - startMs;

        TransferResult tr = res.getStatusCode() == 200
            ? (TransferResult) JSON.deserialize(res.getBody(), TransferResult.class)
            : new TransferResult();
        if (res.getStatusCode() != 200) {
            tr.success = false;
            tr.error = 'DMS transfer failed: ' + res.getStatusCode();
        }

        logSync('Transfer', fromAccountCode, quantity, tr.success == true ? 'Success' : 'Failed',
                req.getBody(), tr.dmsTransferId, res.getBody(), duration, tr.error);
        return tr;
    }

    private static void logSync(String op, String accountCode, Decimal qty, String status,
                                 String reqBody, String dmsRef, String respBody, Long durationMs, String errorMsg) {
        try {
            WEX_DMS_Sync__c sync = new WEX_DMS_Sync__c(
                Operation_Type__c = op,
                Status__c = status,
                Quantity_ML__c = qty,
                DMS_Reference__c = dmsRef,
                Request_Payload__c = reqBody == null ? null : reqBody.left(32000),
                Response_Payload__c = respBody == null ? null : respBody.left(32000),
                Duration_Ms__c = durationMs,
                Error_Message__c = errorMsg
            );
            if (String.isNotBlank(accountCode)) {
                for (WEX_Allocation_Account__c a : [
                    SELECT Id FROM WEX_Allocation_Account__c
                    WHERE Allocation_Account_Code__c = :accountCode LIMIT 1
                ]) {
                    sync.Allocation_Account__c = a.Id;
                }
            }
            insert sync;
        } catch (Exception e) {
            System.debug(LoggingLevel.WARN, 'DMS log failed: ' + e.getMessage());
        }
    }
}
