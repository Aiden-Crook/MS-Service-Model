import { LightningElement, track, wire } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getLatestMarketPrices from '@salesforce/apex/WEXLwcController.getLatestMarketPrices';

export default class WexMarketTicker extends LightningElement {
    @track isLoading = false;
    @track error;
    @track prices = [];
    wiredResult;

    @wire(getLatestMarketPrices)
    wiredPrices(result) {
        this.wiredResult = result;
        this.isLoading = false;
        if (result.data) {
            this.prices = result.data;
            this.error = undefined;
        } else if (result.error) {
            this.error = result.error.body?.message || 'Failed to load market data.';
            this.prices = [];
        }
    }

    get hasData() {
        return this.prices && this.prices.length > 0;
    }

    handleRefresh() {
        this.isLoading = true;
        refreshApex(this.wiredResult);
    }
}
