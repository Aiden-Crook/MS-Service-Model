import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import communityBasePath from '@salesforce/community/basePath';
import getWaterAccountDetail from '@salesforce/apex/WEXAccountsController.getWaterAccountDetail';
import isCustomerAccountOwner from '@salesforce/apex/WEXAccountAccessController.isCustomerAccountOwner';

export default class MilWexWaterAccountDetail extends LightningElement {

    @wire(CurrentPageReference) pageRef;

    @track _isOwner = false;

    get _accountId() {
        return this.pageRef?.state?.id || undefined;
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl() {
        return `${this._base}/my-accounts`;
    }

    get manageAccessUrl() {
        return `${this._base}/user-access-list?id=${this._accountId}`;
    }

    get showManageAccessButton() {
        return this._isOwner;
    }

    @wire(getWaterAccountDetail, { accountId: '$_accountId' })
    wiredDetail;

    @wire(isCustomerAccountOwner, { landOrWaterAccountId: '$_accountId' })
    wiredOwner({ data }) {
        this._isOwner = !!data;
    }

    get detail()      { return this.wiredDetail?.data; }
    get isLoading()   { return this._accountId && !this.wiredDetail?.data && !this.wiredDetail?.error; }
    get hasError()    { return !!this.wiredDetail?.error; }
    get error()       { return this.wiredDetail?.error?.body?.message ?? 'Unable to load account details.'; }
    get noId()        { return !this._accountId; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get detailStats() {
        const d = this.detail || {};
        return [
            { label: 'Available Water Balance (ML)', value: this.fmtNum(d.availableWaterAllocation), note: 'Last synced from DMS' },
            { label: 'Water Entitlements (ML)',       value: this.fmtNum(d.waterEntitlements),        note: '' },
            { label: 'Delivery Entitlements (ML)',    value: this.fmtNum(d.deliveryEntitlements),     note: '' },
            { label: 'Shares',                        value: this.fmtNum(d.shares),                   note: '' },
            { label: 'Area',                          value: d.area != null ? this.fmtNum(d.area) + ' ha' : '—', note: '' },
        ];
    }
}
