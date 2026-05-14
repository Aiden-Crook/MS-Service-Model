import { LightningElement, api, wire, track } from 'lwc';
import getTransactionHistory from '@salesforce/apex/WEXLwcController.getTransactionHistory';

export default class WexTransactionHistory extends LightningElement {
    @api recordId;
    @track isLoading = true;
    @track transactions = [];
    @track error;

    @wire(getTransactionHistory, { allocationAccountId: '$recordId' })
    wiredTx({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.transactions = data;
            this.error = undefined;
        } else if (error) {
            this.error = error.body?.message || 'Failed to load transactions.';
        }
    }

    get hasTransactions() {
        return this.transactions && this.transactions.length > 0;
    }
}
