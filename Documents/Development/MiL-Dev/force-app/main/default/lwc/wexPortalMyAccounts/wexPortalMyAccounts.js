import { LightningElement, wire, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getMyAllocationAccounts from '@salesforce/apex/WEXLwcController.getMyAllocationAccounts';

export default class WexPortalMyAccounts extends NavigationMixin(LightningElement) {
    @track accounts = [];
    @track isLoading = true;
    @track errorMessage = null;

    @wire(getMyAllocationAccounts)
    wiredAccounts({ error, data }) {
        this.isLoading = false;
        if (data) {
            this.accounts = data;
            this.errorMessage = null;
        } else if (error) {
            this.errorMessage = error.body ? error.body.message : 'An unexpected error occurred loading your accounts.';
            this.accounts = [];
        }
    }

    get hasAccounts() {
        return this.accounts && this.accounts.length > 0;
    }

    get processedAccounts() {
        return (this.accounts || []).map(a => ({
            ...a,
            statusDisplay: a.Is_Suspended__c ? 'Suspended' : (a.Trading_Enabled__c === false ? 'Inactive' : 'Active')
        }));
    }

    get hasError() {
        return !!this.errorMessage;
    }

    handleViewAccount(event) {
        const accountId = event.currentTarget.dataset.id;
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: {
                name: 'allocation'
            },
            state: {
                recordId: accountId
            }
        });
    }
}
