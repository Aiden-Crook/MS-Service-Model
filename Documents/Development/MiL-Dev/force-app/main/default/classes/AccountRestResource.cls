/**
 * REST endpoints for account/allocation info.
 *   GET /services/apexrest/wex/v1/account/{id}/allocations
 */
@RestResource(urlMapping='/wex/v1/account/*')
global with sharing class AccountRestResource {

    @HttpGet
    global static void doGet() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            List<String> parts = uri.split('/');
            String resource = parts[parts.size() - 1];
            String accountId = parts[parts.size() - 2];
            Object body;
            if (resource == 'allocations') {
                body = AllocationAccountService.getAllocationsForAccount((Id) accountId);
            } else {
                res.statusCode = 404;
                res.responseBody = Blob.valueOf('{"error":"Unknown account resource"}');
                return;
            }
            res.statusCode = 200;
            res.responseBody = Blob.valueOf(JSON.serialize(body));
            APILogger.log(uri, 'GET', 200, System.currentTimeMillis() - start, null, null);
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
        }
    }
}
