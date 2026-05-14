import { LightningElement, wire, track } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getSyncStatus from '@salesforce/apex/WEXLwcController.getSyncStatus';

const BASE_CLASS = 'slds-box slds-text-align_center slds-m-bottom_small';

export default class WexSyncStatusDashboard extends LightningElement {
    @track isLoading = true;
    @track status = {};
    wiredResult;

    @wire(getSyncStatus)
    wiredStatus(result) {
        this.wiredResult = result;
        this.isLoading = false;
        if (result.data) {
            this.status = result.data;
        }
    }

    get workdayClass() { return BASE_CLASS + (this.status.pendingWorkdayDocs > 0 ? ' slds-theme_warning' : ' slds-theme_success'); }
    get dmsClass() { return BASE_CLASS + (this.status.pendingDmsTransfers > 0 ? ' slds-theme_warning' : ' slds-theme_success'); }
    get govClass() { return BASE_CLASS + (this.status.pendingGovNotifications > 0 ? ' slds-theme_warning' : ' slds-theme_success'); }
    get apiErrorClass() { return BASE_CLASS + (this.status.recentApiErrors > 0 ? ' slds-theme_error' : ' slds-theme_success'); }

    handleRefresh() {
        this.isLoading = true;
        refreshApex(this.wiredResult);
    }
}
