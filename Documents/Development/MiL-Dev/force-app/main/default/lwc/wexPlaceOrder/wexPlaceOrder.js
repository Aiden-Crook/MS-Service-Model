import { LightningElement, api, wire, track } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import IS_SUSPENDED from '@salesforce/schema/WEX_Allocation_Account__c.Is_Suspended__c';
import placeBuyOrder from '@salesforce/apex/WEXLwcController.placeBuyOrder';
import placeSellOrder from '@salesforce/apex/WEXLwcController.placeSellOrder';

const ORDER_TYPE_OPTIONS = [
    { label: 'Buy Bid', value: 'Buy' },
    { label: 'Sell Offer', value: 'Sell' }
];

const WATER_TYPE_OPTIONS = [
    { label: 'General Security', value: 'General Security' },
    { label: 'High Security', value: 'High Security' },
    { label: 'Conveyance', value: 'Conveyance' }
];

const PAYMENT_OPTIONS = [
    { label: 'Direct Debit', value: 'Direct Debit' },
    { label: 'EFT', value: 'EFT' },
    { label: 'Account Credit', value: 'Account Credit' }
];

const BUY_BID_MAX_ML = 1000;

export default class WexPlaceOrder extends LightningElement {
    @api recordId;
    @track orderType = 'Buy';
    @track waterType = 'General Security';
    @track quantity;
    @track pricePerMl;
    @track paymentMethod = 'Direct Debit';
    @track isSubmitting = false;
    @track orderError;
    @track successMessage;
    @track successOrderRef;
    @track escrowAcknowledged = false;
    @track invoiceDate;
    @track paymentDueDate;
    isSuspended = false;

    orderTypeOptions = ORDER_TYPE_OPTIONS;
    waterTypeOptions = WATER_TYPE_OPTIONS;
    paymentMethodOptions = PAYMENT_OPTIONS;

    @wire(getRecord, { recordId: '$recordId', fields: [IS_SUSPENDED] })
    wiredAccount({ data }) {
        if (data) {
            this.isSuspended = getFieldValue(data, IS_SUSPENDED) === true;
        }
    }

    get isBuy() { return this.orderType === 'Buy'; }
    get isSell() { return this.orderType === 'Sell'; }
    get quantityMax() { return this.isBuy ? BUY_BID_MAX_ML : undefined; }
    get priceLabel() { return this.isBuy ? 'Maximum Price per ML ($)' : 'Minimum Price per ML ($)'; }
    get submitLabel() { return this.orderType === 'Buy' ? 'Place Buy Bid' : 'List Sell Offer'; }
    get submitVariant() { return this.orderType === 'Buy' ? 'brand' : 'destructive'; }
    get isSubmitDisabled() {
        if (this.isSubmitting) return true;
        if (this.isSell && !this.escrowAcknowledged) return true;
        return false;
    }

    handleOrderTypeChange(e) {
        this.orderType = e.detail.value;
        this.clearMessages();
        this.escrowAcknowledged = false;
    }
    handleWaterTypeChange(e) { this.waterType = e.detail.value; }
    handleQuantityChange(e) { this.quantity = parseFloat(e.detail.value); }
    handlePriceChange(e) { this.pricePerMl = parseFloat(e.detail.value); }
    handlePaymentMethodChange(e) { this.paymentMethod = e.detail.value; }
    handleEscrowAckChange(e) { this.escrowAcknowledged = e.detail.checked; }

    clearMessages() {
        this.orderError = undefined;
        this.successMessage = undefined;
        this.successOrderRef = undefined;
        this.invoiceDate = undefined;
        this.paymentDueDate = undefined;
    }

    async handleSubmit() {
        this.clearMessages();
        if (!this.quantity || this.quantity <= 0) {
            this.orderError = 'Please enter a valid quantity.';
            return;
        }
        if (!this.pricePerMl || this.pricePerMl <= 0) {
            this.orderError = 'Please enter a valid price per ML.';
            return;
        }
        if (this.isBuy && this.quantity > BUY_BID_MAX_ML) {
            this.orderError = `Buy bid quantity cannot exceed ${BUY_BID_MAX_ML} ML.`;
            return;
        }
        if (this.isSell && !this.escrowAcknowledged) {
            this.orderError = 'Please acknowledge the escrow requirement before listing.';
            return;
        }
        this.isSubmitting = true;
        try {
            let orderRef;
            if (this.orderType === 'Buy') {
                orderRef = await placeBuyOrder({
                    allocationAccountId: this.recordId,
                    waterType: this.waterType,
                    quantity: this.quantity,
                    pricePerMl: this.pricePerMl,
                    paymentMethod: this.paymentMethod
                });
            } else {
                orderRef = await placeSellOrder({
                    allocationAccountId: this.recordId,
                    waterType: this.waterType,
                    quantity: this.quantity,
                    pricePerMl: this.pricePerMl
                });
            }
            this.successOrderRef = orderRef;
            this.successMessage = `Your ${this.orderType === 'Buy' ? 'buy bid' : 'sell offer'} has been listed on the exchange.`;
            if (this.isBuy) {
                const { invoice, due } = this.calculatePaymentDates();
                this.invoiceDate = invoice;
                this.paymentDueDate = due;
            }
            this.escrowAcknowledged = false;
            this.dispatchEvent(new CustomEvent('ordercreated', {
                detail: { orderId: orderRef },
                bubbles: true
            }));
            this.dispatchEvent(new ShowToastEvent({
                title: 'Order Listed',
                message: `${this.orderType === 'Buy' ? 'Buy bid' : 'Sell offer'} ${orderRef} listed successfully.`,
                variant: 'success'
            }));
        } catch (err) {
            this.orderError = err.body?.message || 'Failed to place order.';
        } finally {
            this.isSubmitting = false;
        }
    }

    calculatePaymentDates() {
        const today = new Date();
        const invoiceDate = this.formatDate(today);
        // Payment due: 5 business days from today
        const due = new Date(today);
        let added = 0;
        while (added < 5) {
            due.setDate(due.getDate() + 1);
            const day = due.getDay();
            if (day !== 0 && day !== 6) added++;
        }
        return { invoice: invoiceDate, due: this.formatDate(due) };
    }

    formatDate(d) {
        return d.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
    }
}
