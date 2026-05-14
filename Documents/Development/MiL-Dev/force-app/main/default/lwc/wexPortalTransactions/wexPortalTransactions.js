import { LightningElement, wire, track } from 'lwc';
import getAllMyTransactions from '@salesforce/apex/WEXLwcController.getAllMyTransactions';

export default class WexPortalTransactions extends LightningElement {
    @track isLoading = true;
    @track loadError;
    @track transactions = [];

    @wire(getAllMyTransactions)
    wiredTx({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.transactions = data;
            this.loadError = undefined;
        } else if (error) {
            this.loadError = error.body?.message || 'Failed to load transactions.';
        }
    }

    get hasTransactions() { return this.transactions && this.transactions.length > 0; }
}
