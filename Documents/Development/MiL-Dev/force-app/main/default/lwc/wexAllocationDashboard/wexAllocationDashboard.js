import { LightningElement, api, wire, track } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import getEncumberedBalance from '@salesforce/apex/WEXLwcController.getEncumberedBalance';
import AVAILABLE_BALANCE from '@salesforce/schema/WEX_Allocation_Account__c.Available_Balance_ML__c';
import CURRENT_ALLOCATION from '@salesforce/schema/WEX_Allocation_Account__c.Current_Allocation_ML__c';
import IS_SUSPENDED from '@salesforce/schema/WEX_Allocation_Account__c.Is_Suspended__c';
import ACCOUNT_TYPE from '@salesforce/schema/WEX_Allocation_Account__c.Account_Type__c';

const FIELDS = [AVAILABLE_BALANCE, CURRENT_ALLOCATION, IS_SUSPENDED, ACCOUNT_TYPE];

export default class WexAllocationDashboard extends LightningElement {
    @api recordId;
    @track isLoading = true;
    @track error;
    @track encumberedBalance = 0;
    account;

    @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
    wiredAccount({ error, data }) {
        this.isLoading = false;
        if (data) {
            this.account = {
                Available_Balance_ML__c: getFieldValue(data, AVAILABLE_BALANCE),
                Current_Allocation_ML__c: getFieldValue(data, CURRENT_ALLOCATION),
                Is_Suspended__c: getFieldValue(data, IS_SUSPENDED),
                Account_Type__c: getFieldValue(data, ACCOUNT_TYPE)
            };
            this.error = undefined;
        } else if (error) {
            this.error = error.body?.message || 'Failed to load account data.';
            this.account = undefined;
        }
    }

    @wire(getEncumberedBalance, { allocationAccountId: '$recordId' })
    wiredEncumbered({ data, error }) {
        if (data !== undefined) this.encumberedBalance = data;
        if (error) this.encumberedBalance = 0;
    }

    get isSuspended() {
        return this.account?.Is_Suspended__c === true;
    }
}
