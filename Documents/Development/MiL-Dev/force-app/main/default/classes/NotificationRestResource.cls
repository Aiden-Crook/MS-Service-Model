/**
 * REST endpoints for notification CRUD.
 *   POST   /services/apexrest/wex/v1/notification
 *   DELETE /services/apexrest/wex/v1/notification/{id}
 */
@RestResource(urlMapping='/wex/v1/notification/*')
global with sharing class NotificationRestResource {

    @HttpPost
    global static void doPost() {
        Long start = System.currentTimeMillis();
        RestResponse res = RestContext.response;
        String uri = RestContext.request.requestURI;
        try {
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(
                RestContext.request.requestBody.toString()
            );
            WEX_Notification__c n = new WEX_Notification__c(
                Allocation_Account__c = (Id) body.get('allocationAccountId'),
                Type__c = (String) body.get('type'),
                Delivery_Method__c = (String) body.get('method'),
                Contact_Info__c = (String) body.get('contact'),
                Water_Type__c = (String) body.get('waterType'),
                Target_Price__c = (Decimal) body.get('targetPrice'),
                Direction__c = (String) body.get('direction'),
                Is_Active__c = true
            );
            n = NotificationService.createNotification(n);
            res.statusCode = 200;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, Object>{
                'notificationId' => n.Id,
                'status' => 'Active'
            }));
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
            String notifId = uri.substringAfterLast('/');
            NotificationService.softDelete((Id) notifId);
            res.statusCode = 200;
            res.responseBody = Blob.valueOf('{"success":true}');
        } catch (Exception e) {
            res.statusCode = 400;
            res.responseBody = Blob.valueOf(JSON.serialize(new Map<String, String>{ 'error' => e.getMessage() }));
        }
    }
}
