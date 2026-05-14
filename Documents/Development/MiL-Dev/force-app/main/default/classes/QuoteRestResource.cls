/**
 * REST endpoints for WEX quote management.
 *   GET  /services/apexrest/wex/v1/quote/buy/calculate
 *   POST /services/apexrest/wex/v1/quote/buy/{uuid}/commit
 *   GET  /services/apexrest/wex/v1/quote/sell/calculate
 *   POST /services/apexrest/wex/v1/quote/sell/{uuid}/commit
 */
@RestResource(urlMapping='/wex/v1/quote/*')
global with sharing class QuoteRestResource {

    @HttpGet
    global static void doGet() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            // /wex/v1/quote/{type}/calculate
            List<String> parts = uri.split('/');
            String type = parts[parts.size() - 2]; // buy or sell
            QuoteCalculationService.QuoteRequest req = new QuoteCalculationService.QuoteRequest();
            req.allocationAccountId = RestContext.request.params.get('allocationAccountId');
            req.quantity = Decimal.valueOf(RestContext.request.params.get('quantity'));
            String priceParam = RestContext.request.params.get('price');
            req.price = String.isBlank(priceParam) ? null : Decimal.valueOf(priceParam);
            req.waterType = RestContext.request.params.get('waterType');
            req.direction = type.equalsIgnoreCase('buy') ? 'Buy' : 'Sell';

            QuoteCalculationService.QuoteResponse resp = type.equalsIgnoreCase('buy')
                ? QuoteCalculationService.calculateBuyQuote(req)
                : QuoteCalculationService.calculateSellQuote(req);
            res.statusCode = resp.denyReason == null ? 200 : 412;
            res.responseBody = Blob.valueOf(JSON.serialize(resp));
            APILogger.log(uri, 'GET', res.statusCode, System.currentTimeMillis() - start, null, resp == null ? null : JSON.serialize(resp));
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
            APILogger.log(uri, 'GET', 400, System.currentTimeMillis() - start, null, e.getMessage());
        }
    }

    @HttpPost
    global static void doPost() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            // /wex/v1/quote/{type}/{uuid}/commit
            List<String> parts = uri.split('/');
            String uuid = parts[parts.size() - 2];
            String partParam = RestContext.request.params.get('part');
            if (String.isBlank(partParam)) partParam = 'full';
            QuoteCommitmentService.CommitResult cr = QuoteCommitmentService.commitQuote(uuid, partParam);
            res.statusCode = cr.success ? 200 : 409;
            res.responseBody = Blob.valueOf(JSON.serialize(cr));
            APILogger.log(uri, 'POST', res.statusCode, System.currentTimeMillis() - start, null, JSON.serialize(cr));
        } catch (Exception e) {
            res.statusCode = 500;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
            APILogger.log(uri, 'POST', 500, System.currentTimeMillis() - start, null, e.getMessage());
        }
    }
}
