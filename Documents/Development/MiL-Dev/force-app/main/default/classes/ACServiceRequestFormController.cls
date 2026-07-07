public with sharing class ACServiceRequestFormController {

    @AuraEnabled(cacheable=true)
    public static List<Service_Request_Form__mdt> getActiveForms() {
        return [
            SELECT Id, DeveloperName, Form_Number__c, Title__c, Description__c,
                   Icon_Name__c, Url__c, Sort_Order__c, Active__c
            FROM Service_Request_Form__mdt
            WHERE Active__c = true
            ORDER BY Sort_Order__c ASC NULLS LAST
        ];
    }
}
