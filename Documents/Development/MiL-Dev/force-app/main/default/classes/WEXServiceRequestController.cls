public with sharing class WEXServiceRequestController {

    private static Id getCurrentAccountId() {
        return [SELECT AccountId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1].AccountId;
    }

    @AuraEnabled(cacheable=true)
    public static List<Case> getMyServiceRequests(
        String statusFilter, String typeFilter, String fromDate, String toDate, String openFilter
    ) {
        Id accountId = getCurrentAccountId();
        Date fd = String.isNotBlank(fromDate) ? Date.valueOf(fromDate) : null;
        Date td = String.isNotBlank(toDate)   ? Date.valueOf(toDate)   : null;

        String q = 'SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type, ' +
                   'External_Status__c, CreatedDate, LastModifiedDate, IsClosed, ' +
                   'Land_Account__c, Land_Account__r.Name ' +
                   'FROM Case ' +
                   'WHERE (AccountId = :accountId OR Actioning_Account__c = :accountId) ';
        if ('open'.equals(openFilter))         q += 'AND IsClosed = false ';
        else if ('closed'.equals(openFilter))  q += 'AND IsClosed = true ';
        if (String.isNotBlank(statusFilter))   q += 'AND External_Status__c = :statusFilter ';
        if (String.isNotBlank(typeFilter))     q += 'AND Type = :typeFilter ';
        if (fd != null)                        q += 'AND CreatedDate >= :fd ';
        if (td != null)                        q += 'AND CreatedDate <= :td ';
        q += 'ORDER BY CreatedDate DESC LIMIT 200';
        return Database.query(q);
    }

    @AuraEnabled(cacheable=true)
    public static Case getServiceRequestDetail(Id caseId) {
        if (caseId == null) throw new AuraHandledException('Case ID is required.');
        Id accountId = getCurrentAccountId();
        List<Case> cases = [
            SELECT Id, CaseNumber, CIRAS_Case_ID__c, Subject, Type,
                   External_Status__c, Description, CreatedDate, LastModifiedDate,
                   Completion_Date__c, Expected_Settlement__c,
                   Customer_Name__c, Customer_Email__c, Customer_Contact_Phone__c,
                   Land_Account__c, Land_Account__r.Name
            FROM Case
            WHERE Id = :caseId
            AND (AccountId = :accountId OR Actioning_Account__c = :accountId)
            LIMIT 1
        ];
        if (cases.isEmpty()) throw new AuraHandledException('Access denied.');
        return cases[0];
    }

    @AuraEnabled(cacheable=true)
    public static List<CaseHistory> getCaseHistory(Id caseId) {
        if (caseId == null) throw new AuraHandledException('Case ID is required.');
        Id accountId = getCurrentAccountId();
        List<Case> access = [
            SELECT Id FROM Case
            WHERE Id = :caseId
            AND (AccountId = :accountId OR Actioning_Account__c = :accountId)
            LIMIT 1
        ];
        if (access.isEmpty()) throw new AuraHandledException('Access denied.');
        return [
            SELECT Id, Field, OldValue, NewValue, CreatedDate, CreatedBy.Name
            FROM CaseHistory
            WHERE CaseId = :caseId
            AND Field IN ('External_Status__c', 'Status', 'Subject', 'Description', 'created')
            ORDER BY CreatedDate DESC
            LIMIT 50
        ];
    }
}
