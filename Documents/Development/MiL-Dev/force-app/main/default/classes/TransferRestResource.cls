/**
 * REST endpoint for direct allocation transfers.
 *   POST /services/apexrest/wex/v1/transfer
 */
@RestResource(urlMapping='/wex/v1/transfer')
global with sharing class TransferRestResource {

    @HttpPost
    global static void doPost() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(
                RestContext.request.requestBody.toString()
            );
            WEX_Transfer__c t = TransferService.executeTransfer(
                (Id) body.get('fromAllocationId'),
                (Id) body.get('toAllocationId'),
                (Decimal) body.get('quantity'),
                (String) body.get('waterType')
            );
            res.statusCode = 200;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
                'transferId' => t.Id,
                'status' => t.Status__c
            }));
            APILogger.log(uri, 'POST', 200, System.currentTimeMillis() - start, RestContext.request.requestBody.toString(), null);
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
        }
    }
}
