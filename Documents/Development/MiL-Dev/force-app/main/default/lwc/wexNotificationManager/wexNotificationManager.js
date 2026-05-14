import { LightningElement, api, wire, track } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getNotifications from '@salesforce/apex/WEXLwcController.getNotifications';
import toggleNotification from '@salesforce/apex/WEXLwcController.toggleNotification';
import deleteNotification from '@salesforce/apex/WEXLwcController.deleteNotification';
import createNotification from '@salesforce/apex/WEXLwcController.createNotification';

const WATER_TYPE_OPTIONS = [
    { label: 'General Security', value: 'General Security' },
    { label: 'High Security', value: 'High Security' },
    { label: 'Conveyance', value: 'Conveyance' }
];
const DIRECTION_OPTIONS = [
    { label: 'Buy (alert when buy price reaches target)', value: 'Buy' },
    { label: 'Sell (alert when sell price reaches target)', value: 'Sell' }
];
const DELIVERY_OPTIONS = [
    { label: 'Email', value: 'Email' }
];

export default class WexNotificationManager extends LightningElement {
    @api recordId;
    @track isLoading = true;
    @track notifications = [];
    @track newWaterType = 'General Security';
    @track newDirection = 'Buy';
    @track newTargetPrice;
    @track newDeliveryMethod = 'Email';
    @track newContactInfo;
    @track createError;
    @track isCreating = false;
    wiredResult;

    waterTypeOptions = WATER_TYPE_OPTIONS;
    directionOptions = DIRECTION_OPTIONS;
    deliveryMethodOptions = DELIVERY_OPTIONS;

    @wire(getNotifications, { allocationAccountId: '$recordId' })
    wiredNotifications(result) {
        this.wiredResult = result;
        this.isLoading = false;
        if (result.data) this.notifications = result.data;
    }

    get hasNotifications() { return this.notifications && this.notifications.length > 0; }

    handleNewWaterTypeChange(e) { this.newWaterType = e.detail.value; }
    handleNewDirectionChange(e) { this.newDirection = e.detail.value; }
    handleNewTargetPriceChange(e) { this.newTargetPrice = parseFloat(e.detail.value); }
    handleNewDeliveryMethodChange(e) { this.newDeliveryMethod = e.detail.value; }
    handleNewContactInfoChange(e) { this.newContactInfo = e.detail.value; }

    async handleCreateAlert() {
        this.createError = undefined;
        if (!this.newTargetPrice || this.newTargetPrice <= 0) {
            this.createError = 'Please enter a valid target price.';
            return;
        }
        this.isCreating = true;
        try {
            await createNotification({
                allocationAccountId: this.recordId,
                type: 'Price Alert',
                waterType: this.newWaterType,
                direction: this.newDirection,
                targetPrice: this.newTargetPrice,
                deliveryMethod: this.newDeliveryMethod,
                contactInfo: this.newContactInfo || ''
            });
            this.newTargetPrice = undefined;
            this.newContactInfo = undefined;
            this.dispatchEvent(new ShowToastEvent({ title: 'Alert Created', message: 'Price alert created successfully.', variant: 'success' }));
            await refreshApex(this.wiredResult);
        } catch (err) {
            this.createError = err.body?.message || 'Failed to create alert.';
        } finally {
            this.isCreating = false;
        }
    }

    async handleToggle(event) {
        const id = event.currentTarget.dataset.id;
        const isActive = event.detail.checked;
        try {
            await toggleNotification({ notificationId: id, isActive });
            await refreshApex(this.wiredResult);
        } catch (err) {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: err.body?.message, variant: 'error' }));
        }
    }

    async handleDelete(event) {
        const id = event.currentTarget.dataset.id;
        try {
            await deleteNotification({ notificationId: id });
            await refreshApex(this.wiredResult);
            this.dispatchEvent(new ShowToastEvent({ title: 'Deleted', message: 'Alert removed.', variant: 'success' }));
        } catch (err) {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: err.body?.message, variant: 'error' }));
        }
    }
}
