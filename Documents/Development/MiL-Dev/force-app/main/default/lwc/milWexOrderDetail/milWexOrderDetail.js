import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import communityBasePath from '@salesforce/community/basePath';
import getOrderDetail from '@salesforce/apex/WEXWaterOrdersController.getOrderDetail';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';

export default class MilWexOrderDetail extends LightningElement {

    @track _activeAccountId = null;

    @wire(CurrentPageReference) pageRef;

    get _orderId() {
        return this.pageRef?.state?.id || undefined;
    }

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl() {
        return `${this._base}/water-orders`;
    }

    connectedCallback() {
        this._activeAccountId = localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
    }

    @wire(getOrderDetail, { accountId: '$_activeAccountId', orderId: '$_orderId' })
    wiredDetail;

    get detail()    { return this.wiredDetail?.data; }
    get isLoading() { return this._orderId && this._activeAccountId && !this.wiredDetail?.data && !this.wiredDetail?.error; }
    get hasError()  { return !!this.wiredDetail?.error; }
    get error()     { return this.wiredDetail?.error?.body?.message ?? 'Unable to load order detail.'; }
    get noId()      { return !this._orderId; }

    get isDraft()          { return this.detail?.status === 'Draft'; }
    get isCancelled()      { return this.detail?.status === 'Cancelled'; }
    get hasCancelReason()  { return this.isCancelled && !!this.detail?.cancellationReason; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get detailStats() {
        const d = this.detail || {};
        return [
            { label: 'Total Volume Requested (ML)', value: this.fmtNum(d.totalVolumeRequested) },
            { label: 'Total Volume Delivered (ML)', value: this.fmtNum(d.totalVolumeDelivered) },
            { label: 'DMS Order ID', value: d.dmsId || '—' }
        ];
    }

    get flowRequestRows() {
        const frs = this.detail?.flowRequests ?? [];
        return frs.map(fr => ({
            ...fr,
            flowRateFmt: this.fmtNum(fr.flowRate),
            durationFmt: this.fmtNum(fr.duration),
            volumeFmt: this.fmtNum(fr.volume)
        }));
    }

    get hasFlowRequests() { return this.flowRequestRows.length > 0; }

    navigateToCancel() {
        window.location.href = `${this._base}/cancel-water-order?id=${this._orderId}`;
    }
}
