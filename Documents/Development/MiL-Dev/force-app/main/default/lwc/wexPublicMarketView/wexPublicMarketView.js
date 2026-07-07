import { LightningElement, wire, track } from 'lwc';
import getPublicMarketSummary from '@salesforce/apex/WEXLwcController.getPublicMarketSummary';

export default class WexPublicMarketView extends LightningElement {
    @track isLoading = true;
    @track prices = [];
    @track openBuyCount = 0;
    @track openSellCount = 0;
    @track error;

    @wire(getPublicMarketSummary)
    wiredSummary({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.prices = data.prices || [];
            this.openBuyCount = data.openBuyCount || 0;
            this.openSellCount = data.openSellCount || 0;
            this.error = undefined;
        } else if (error) {
            this.error = error.body?.message || 'Failed to load market data.';
        }
    }

    get hasPrices() {
        return this.prices && this.prices.length > 0;
    }
}
