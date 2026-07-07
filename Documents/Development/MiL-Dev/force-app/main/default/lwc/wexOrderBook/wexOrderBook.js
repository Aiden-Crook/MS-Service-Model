import { LightningElement, track } from 'lwc';
import getOrderBook from '@salesforce/apex/WEXLwcController.getOrderBook';

const WATER_TYPE_OPTIONS = [
    { label: 'General Security', value: 'General Security' },
    { label: 'High Security', value: 'High Security' },
    { label: 'Conveyance', value: 'Conveyance' }
];

export default class WexOrderBook extends LightningElement {
    @track isLoading = false;
    @track error;
    @track buyOrders = [];
    @track sellOrders = [];
    @track selectedWaterType = 'General Security';

    waterTypeOptions = WATER_TYPE_OPTIONS;

    connectedCallback() {
        this.loadOrderBook();
    }

    handleWaterTypeChange(event) {
        this.selectedWaterType = event.detail.value;
        this.loadOrderBook();
    }

    loadOrderBook() {
        this.isLoading = true;
        getOrderBook({ waterType: this.selectedWaterType })
            .then(result => {
                this.buyOrders = result.buyOrders || [];
                this.sellOrders = result.sellOrders || [];
                this.error = undefined;
            })
            .catch(err => {
                this.error = err.body?.message || 'Failed to load order book.';
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    get hasBuyOrders() {
        return this.buyOrders && this.buyOrders.length > 0;
    }

    get hasSellOrders() {
        return this.sellOrders && this.sellOrders.length > 0;
    }
}
