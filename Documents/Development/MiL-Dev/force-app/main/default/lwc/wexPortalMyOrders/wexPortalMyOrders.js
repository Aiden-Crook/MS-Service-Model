import { LightningElement, wire, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getAllMyOrders from '@salesforce/apex/WEXLwcController.getAllMyOrders';
import cancelBuyOrder from '@salesforce/apex/WEXLwcController.cancelBuyOrder';
import cancelSellOrder from '@salesforce/apex/WEXLwcController.cancelSellOrder';
import updateBuyBid from '@salesforce/apex/WEXLwcController.updateBuyBid';
import updateSellOrderPrice from '@salesforce/apex/WEXLwcController.updateSellOrderPrice';

export default class WexPortalMyOrders extends LightningElement {
    @track isLoading = true;
    @track loadError;
    @track buyOrders = [];
    @track sellOrders = [];

    @track isEditModalOpen = false;
    @track isEditBuy = false;
    @track editOrderId;
    @track editPrice;
    @track editQuantity;
    @track editError;
    @track isEditSaving = false;

    wiredOrdersResult;

    @wire(getAllMyOrders)
    wiredOrders(result) {
        this.wiredOrdersResult = result;
        this.isLoading = false;
        if (result.data) {
            const data = result.data;
            this.buyOrders = (data.buyOrders || []).map(o => ({
                ...o,
                isOpen: o.Status__c === 'Open',
                accountName: o.Allocation_Account__r?.Name || ''
            }));
            this.sellOrders = (data.sellOrders || []).map(o => ({
                ...o,
                isOpen: o.Status__c === 'Open',
                accountName: o.Allocation_Account__r?.Name || ''
            }));
            this.loadError = undefined;
        } else if (result.error) {
            this.loadError = result.error.body?.message || 'Failed to load orders.';
        }
    }

    async handleCancel(event) {
        const orderId = event.currentTarget.dataset.id;
        const orderType = event.currentTarget.dataset.type;
        try {
            if (orderType === 'buy') {
                await cancelBuyOrder({ orderId });
            } else {
                await cancelSellOrder({ orderId });
            }
            this.dispatchEvent(new ShowToastEvent({ title: 'Order Cancelled', message: 'Cancelled successfully.', variant: 'success' }));
            this.refreshOrders();
        } catch (err) {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: err.body?.message, variant: 'error' }));
        }
    }

    handleEditOpen(event) {
        this.editOrderId = event.currentTarget.dataset.id;
        this.isEditBuy = event.currentTarget.dataset.type === 'buy';
        this.editPrice = parseFloat(event.currentTarget.dataset.price) || null;
        this.editQuantity = parseFloat(event.currentTarget.dataset.quantity) || null;
        this.editError = undefined;
        this.isEditModalOpen = true;
    }

    handleEditCancel() { this.isEditModalOpen = false; this.editError = undefined; }
    handleEditPriceChange(e) { this.editPrice = parseFloat(e.detail.value); }
    handleEditQuantityChange(e) { this.editQuantity = parseFloat(e.detail.value); }

    async handleEditSave() {
        this.editError = undefined;
        if (!this.editPrice || this.editPrice <= 0) { this.editError = 'Please enter a valid price.'; return; }
        if (this.isEditBuy && (!this.editQuantity || this.editQuantity <= 0)) { this.editError = 'Please enter a valid quantity.'; return; }
        if (this.isEditBuy && this.editQuantity > 1000) { this.editError = 'Buy bid quantity cannot exceed 1,000 ML.'; return; }
        this.isEditSaving = true;
        try {
            if (this.isEditBuy) {
                const serial = await updateBuyBid({ orderId: this.editOrderId, newPrice: this.editPrice, newQuantity: this.editQuantity });
                this.dispatchEvent(new ShowToastEvent({ title: 'Buy Bid Updated', message: `New bid: ${serial}`, variant: 'success' }));
            } else {
                await updateSellOrderPrice({ orderId: this.editOrderId, newPrice: this.editPrice });
                this.dispatchEvent(new ShowToastEvent({ title: 'Sell Offer Updated', message: 'Price updated.', variant: 'success' }));
            }
            this.isEditModalOpen = false;
            this.refreshOrders();
        } catch (err) {
            this.editError = err.body?.message || 'Failed to update order.';
        } finally {
            this.isEditSaving = false;
        }
    }

    refreshOrders() {
        this.isLoading = true;
        getAllMyOrders({ cacheBuster: Date.now() })
            .then(data => {
                this.buyOrders = (data.buyOrders || []).map(o => ({ ...o, isOpen: o.Status__c === 'Open', accountName: o.Allocation_Account__r?.Name || '' }));
                this.sellOrders = (data.sellOrders || []).map(o => ({ ...o, isOpen: o.Status__c === 'Open', accountName: o.Allocation_Account__r?.Name || '' }));
            })
            .catch(err => { this.loadError = err.body?.message; })
            .finally(() => { this.isLoading = false; });
    }

    get hasBuyOrders() { return this.buyOrders && this.buyOrders.length > 0; }
    get hasSellOrders() { return this.sellOrders && this.sellOrders.length > 0; }
    get editModalTitle() { return this.isEditBuy ? 'Edit Buy Bid' : 'Edit Sell Offer Price'; }
}
