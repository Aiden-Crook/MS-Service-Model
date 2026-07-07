import { LightningElement, api, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import calculateQuote from '@salesforce/apex/WEXLwcController.calculateQuote';
import commitQuote from '@salesforce/apex/WEXLwcController.commitQuote';

const QUOTE_TYPE_OPTIONS = [
    { label: 'Buy', value: 'Buy' },
    { label: 'Sell', value: 'Sell' }
];

const WATER_TYPE_OPTIONS = [
    { label: 'General Security', value: 'General Security' },
    { label: 'High Security', value: 'High Security' },
    { label: 'Conveyance', value: 'Conveyance' }
];

export default class WexQuoteCalculator extends LightningElement {
    @api recordId;
    @track quoteType = 'Buy';
    @track waterType = 'General Security';
    @track quantity;
    @track requestedPrice;
    @track isCalculating = false;
    @track isCommitting = false;
    @track quoteResult;
    @track quoteError;

    quoteTypeOptions = QUOTE_TYPE_OPTIONS;
    waterTypeOptions = WATER_TYPE_OPTIONS;

    handleQuoteTypeChange(e) { this.quoteType = e.detail.value; this.quoteResult = undefined; }
    handleWaterTypeChange(e) { this.waterType = e.detail.value; }
    handleQuantityChange(e) { this.quantity = parseFloat(e.detail.value); }
    handlePriceChange(e) { this.requestedPrice = parseFloat(e.detail.value); }

    async handleGetQuote() {
        this.quoteError = undefined;
        this.quoteResult = undefined;
        if (!this.quantity) {
            this.quoteError = 'Please enter a quantity.';
            return;
        }
        this.isCalculating = true;
        try {
            this.quoteResult = await calculateQuote({
                allocationAccountId: this.recordId,
                quoteType: this.quoteType,
                waterType: this.waterType,
                quantity: this.quantity,
                requestedPrice: this.requestedPrice || null
            });
        } catch (err) {
            this.quoteError = err.body?.message || 'Quote calculation failed.';
        } finally {
            this.isCalculating = false;
        }
    }

    async handleCommitQuote() {
        if (!this.quoteResult?.quoteId) return;
        this.isCommitting = true;
        try {
            const orderId = await commitQuote({ quoteId: this.quoteResult.quoteId });
            this.dispatchEvent(new ShowToastEvent({
                title: 'Order Created',
                message: `Order created: ${orderId}`,
                variant: 'success'
            }));
            this.quoteResult = undefined;
        } catch (err) {
            this.quoteError = err.body?.message || 'Failed to commit quote.';
        } finally {
            this.isCommitting = false;
        }
    }
}
