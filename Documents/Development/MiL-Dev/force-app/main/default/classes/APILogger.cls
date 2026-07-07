/**
 * Logs Apex REST request/response activity to WEX_API_Log__c.
 * Called from REST resource handlers.
 */
public with sharing class APILogger {

    public static void log(String endpoint, String method, Integer statusCode,
                           Long durationMs, String requestBody, String responseBody) {
        try {
            WEX_API_Log__c log = new WEX_API_Log__c(
                Endpoint__c = endpoint == null ? '' : endpoint.left(255),
                Method__c = method,
                Status_Code__c = statusCode,
                Response_Time_Ms__c = durationMs,
                User__c = UserInfo.getUserId(),
                Request_Body__c = requestBody == null ? null : requestBody.left(32000),
                Response_Body__c = responseBody == null ? null : responseBody.left(32000)
            );
            insert log;
        } catch (Exception e) {
            System.debug(LoggingLevel.ERROR, 'APILogger failed: ' + e.getMessage());
        }
    }
}
