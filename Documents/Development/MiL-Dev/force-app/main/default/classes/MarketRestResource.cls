/**
 * REST endpoints for market data.
 *   GET /services/apexrest/wex/v1/market/prices?type=WT
 *   GET /services/apexrest/wex/v1/market/history?type=WT&scale=Day&periods=30
 *   GET /services/apexrest/wex/v1/market/orderbook?type=WT&rows=20
 */
@RestResource(urlMapping='/wex/v1/market/*')
global with sharing class MarketRestResource {

    @HttpGet
    global static void doGet() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            String resource = uri.substringAfterLast('/');
            String waterType = RestContext.request.params.get('type');
            Object body;
            if (resource == 'prices') {
                body = MarketDataService.getCurrentPrices(waterType);
            } else if (resource == 'orderbook') {
                String rows = RestContext.request.params.get('rows');
                Integer rowsI = String.isBlank(rows) ? 20 : Integer.valueOf(rows);
                body = MarketDataService.getOrderBook(waterType, rowsI);
            } else if (resource == 'history') {
                String scale = RestContext.request.params.get('scale');
                String periodsParam = RestContext.request.params.get('periods');
                Integer periods = String.isBlank(periodsParam) ? 30 : Integer.valueOf(periodsParam);
                body = MarketDataService.getHistory(waterType, scale, periods);
            } else {
                res.statusCode = 404;
                res.responseBody = Blob.valueOf('{"error":"Unknown market resource"}');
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
