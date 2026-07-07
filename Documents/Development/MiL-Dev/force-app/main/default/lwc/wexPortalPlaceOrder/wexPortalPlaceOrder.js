import { LightningElement, api, track, wire } from 'lwc';
import { NavigationMixin, CurrentPageReference } from 'lightning/navigation';
import getMyAllocationAccounts from '@salesforce/apex/WEXLwcController.getMyAllocationAccounts';

export default class WexPortalPlaceOrder extends NavigationMixin(LightningElement) {
    @api allocationAccountId;
    @track _resolvedAccountId;
    @track accounts = [];
    @track isLoadingAccounts = false;
    @track quoteData = null;

    @wire(CurrentPageReference)
    pageRef(pageRef) {
        if (pageRef && pageRef.state && pageRef.state.allocationAccountId) {
            this._resolvedAccountId = pageRef.state.allocationAccountId;
        } else if (this.allocationAccountId) {
            this._resolvedAccountId = this.allocationAccountId;
        }
    }

    connectedCallback() {
        if (!this._resolvedAccountId) {
            this.isLoadingAccounts = true;
            getMyAllocationAccounts()
                .then(result => {
                    this.accounts = result || [];
                    if (this.accounts.length === 1) {
                        this._resolvedAccountId = this.accounts[0].Id;
                    }
                })
                .finally(() => { this.isLoadingAccounts = false; });
        }
    }

    get hasAccountId() { return !!this._resolvedAccountId; }
    get needsAccountSelector() { return !this._resolvedAccountId && !this.isLoadingAccounts; }

    get accountOptions() {
        return (this.accounts || []).map(a => ({
            label: `${a.Name} (${a.Allocation_Account_Code__c || ''}) — ${a.Available_Balance_ML__c ?? 0} ML`,
            value: a.Id
        }));
    }

    handleAccountSelect(event) {
        this._resolvedAccountId = event.detail.value;
    }

    handleQuoteReady(event) {
        this.quoteData = event.detail;
    }

    handleOrderCreated() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: { name: 'my-orders' }
        });
    }

    handleBack() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: { name: 'my-accounts' }
        });
    }
}
