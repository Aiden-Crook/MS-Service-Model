import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getMyAllocationAccounts from '@salesforce/apex/WEXLwcController.getMyAllocationAccounts';
import executeInternalTransfer from '@salesforce/apex/WEXLwcController.executeInternalTransfer';

const WATER_TYPE_OPTIONS = [
    { label: 'General Security', value: 'General Security' },
    { label: 'High Security', value: 'High Security' },
    { label: 'Conveyance', value: 'Conveyance' }
];

export default class WexInternalTransfer extends LightningElement {
    @track isLoading = true;
    @track loadError;
    @track accounts = [];
    @track fromAccountId;
    @track toAccountId;
    @track waterType = 'General Security';
    @track quantity;
    @track transferError;
    @track successMessage;
    @track isSubmitting = false;

    waterTypeOptions = WATER_TYPE_OPTIONS;

    connectedCallback() {
        this.loadAccounts();
    }

    loadAccounts() {
        this.isLoading = true;
        getMyAllocationAccounts()
            .then(result => {
                this.accounts = result || [];
                if (this.accounts.length > 0) {
                    this.fromAccountId = this.accounts[0].Id;
                }
                this.loadError = undefined;
            })
            .catch(err => {
                this.loadError = err.body?.message || 'Failed to load accounts.';
            })
            .finally(() => { this.isLoading = false; });
    }

    get accountOptions() {
        return this.accounts.map(a => ({
            label: `${a.Name} (${a.Allocation_Account_Code__c || ''}) — ${a.Available_Balance_ML__c ?? 0} ML available`,
            value: a.Id
        }));
    }

    get toAccountOptions() {
        return this.accounts
            .filter(a => a.Id !== this.fromAccountId)
            .map(a => ({
                label: `${a.Name} (${a.Allocation_Account_Code__c || ''})`,
                value: a.Id
            }));
    }

    handleFromChange(e) {
        this.fromAccountId = e.detail.value;
        if (this.toAccountId === this.fromAccountId) {
            this.toAccountId = undefined;
        }
        this.clearMessages();
    }

    handleToChange(e) {
        this.toAccountId = e.detail.value;
        this.clearMessages();
    }

    handleWaterTypeChange(e) { this.waterType = e.detail.value; }

    handleQuantityChange(e) { this.quantity = parseFloat(e.detail.value); }

    clearMessages() {
        this.transferError = undefined;
        this.successMessage = undefined;
    }

    get isSubmitDisabled() {
        return this.isSubmitting || !this.fromAccountId || !this.toAccountId || !this.quantity;
    }

    async handleSubmit() {
        this.clearMessages();
        if (!this.fromAccountId || !this.toAccountId) {
            this.transferError = 'Please select both From and To accounts.';
            return;
        }
        if (this.fromAccountId === this.toAccountId) {
            this.transferError = 'From and To accounts must be different.';
            return;
        }
        if (!this.quantity || this.quantity <= 0) {
            this.transferError = 'Please enter a valid quantity.';
            return;
        }
        this.isSubmitting = true;
        try {
            await executeInternalTransfer({
                fromAllocationAccountId: this.fromAccountId,
                toAllocationAccountId: this.toAccountId,
                quantity: this.quantity,
                waterType: this.waterType
            });
            const fromName = this.accounts.find(a => a.Id === this.fromAccountId)?.Name || '';
            const toName = this.accounts.find(a => a.Id === this.toAccountId)?.Name || '';
            this.successMessage = `Transfer of ${this.quantity} ML submitted from ${fromName} to ${toName}. Processing may take 1–2 business days.`;
            this.quantity = undefined;
            this.dispatchEvent(new ShowToastEvent({
                title: 'Transfer Submitted',
                message: 'Your internal transfer has been submitted for processing.',
                variant: 'success'
            }));
        } catch (err) {
            this.transferError = err.body?.message || 'Failed to submit transfer.';
        } finally {
            this.isSubmitting = false;
        }
    }
}
