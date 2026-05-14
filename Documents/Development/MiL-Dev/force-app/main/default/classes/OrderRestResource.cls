/**
 * REST endpoints for order CRUD.
 *   GET    /services/apexrest/wex/v1/order/buy/{serial}
 *   GET    /services/apexrest/wex/v1/order/sell/{serial}
 *   DELETE /services/apexrest/wex/v1/order/buy/{serial}
 *   DELETE /services/apexrest/wex/v1/order/sell/{serial}
 */
@RestResource(urlMapping='/wex/v1/order/*')
global with sharing class OrderRestResource {

    @HttpGet
    global static void doGet() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            List<String> parts = uri.split('/');
            String type = parts[parts.size() - 2];  // buy or sell
            String serial = parts[parts.size() - 1];
            Object order = type.equalsIgnoreCase('buy')
                ? (Object) OrderManagementService.getBuyOrder(serial)
                : (Object) OrderManagementService.getSellOrder(serial);
            res.statusCode = order == null ? 404 : 200;
            res.responseBody = Blob.valueOf(JSON.serialize(order));
            APILogger.log(uri, 'GET', res.statusCode, System.currentTimeMillis() - start, null, null);
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
        }
    }

    @HttpDelete
    global static void doDelete() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            List<String> parts = uri.split('/');
            String type = parts[parts.size() - 2];
            String serial = parts[parts.size() - 1];
            if (type.equalsIgnoreCase('buy')) OrderManagementService.cancelBuyOrder(serial);
            else OrderManagementService.cancelSellOrder(serial);
            res.statusCode = 200;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, Boolean>{ 'success' => true }));
            APILogger.log(uri, 'DELETE', 200, System.currentTimeMillis() - start, null, null);
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
        }
    }
}
