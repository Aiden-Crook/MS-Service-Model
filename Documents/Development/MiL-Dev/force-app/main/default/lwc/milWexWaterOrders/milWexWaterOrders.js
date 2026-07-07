import { LightningElement, wire, track } from 'lwc';
import communityBasePath from '@salesforce/community/basePath';
import getWaterOrdersList from '@salesforce/apex/WEXWaterOrdersController.getWaterOrdersList';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';
const STATUS_VALUES = [
    'Draft', 'Submitted to DMS', 'In Progress', 'Partially Delivered',
    'Completed', 'Cancelled', 'Failed'
];

export default class MilWexWaterOrders extends LightningElement {

    @track _activeAccountId = null;
    @track _statusFilter = [];
    @track _dateFrom = null;
    @track _dateTo = null;
    _onAccountSwitch = null;

    statusOptions = STATUS_VALUES.map(s => ({ label: s, value: s }));

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    connectedCallback() {
        this._activeAccountId = localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
        this._onAccountSwitch = (evt) => {
            this._activeAccountId = evt.detail.accountId;
        };
        window.addEventListener('accountswitch', this._onAccountSwitch);
    }

    disconnectedCallback() {
        if (this._onAccountSwitch) {
            window.removeEventListener('accountswitch', this._onAccountSwitch);
        }
    }

    get _filters() {
        return {
            status: this._statusFilter.length ? this._statusFilter : null,
            dateFrom: this._dateFrom,
            dateTo: this._dateTo
        };
    }

    @wire(getWaterOrdersList, { accountId: '$_activeAccountId', filters: '$_filters' })
    wiredOrders;

    get orders()            { return this.wiredOrders?.data ?? []; }
    get isLoading()         { return this._activeAccountId && !this.wiredOrders?.data && !this.wiredOrders?.error; }
    get hasError()          { return !!this.wiredOrders?.error; }
    get error()             { return this.wiredOrders?.error?.body?.message ?? 'Unable to load water orders.'; }
    get noAccountSelected() { return !this._activeAccountId; }
    get hasOrders()         { return this.orders.length > 0; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get orderRows() {
        return this.orders.map(o => ({
            ...o,
            volumeFmt: this.fmtNum(o.volumeRequested),
            statusClass: `wo-badge wo-badge--${(o.status || '').toLowerCase().replace(/\s+/g, '-')}`
        }));
    }

    onStatusChange(evt) {
        this._statusFilter = evt.detail.value;
    }

    onDateFromChange(evt) {
        this._dateFrom = evt.detail.value || null;
    }

    onDateToChange(evt) {
        this._dateTo = evt.detail.value || null;
    }

    navigateToDetail(evt) {
        const orderId = evt.currentTarget.dataset.id;
        window.location.href = `${this._base}/order-detail?id=${orderId}`;
    }

    handleKeyDown(evt) {
        if (evt.key === 'Enter' || evt.key === ' ') {
            evt.preventDefault();
            this.navigateToDetail(evt);
        }
    }

    navigateToCreateStandard() {
        window.location.href = `${this._base}/create-water-order`;
    }

    navigateToCreateMultiflow() {
        window.location.href = `${this._base}/create-multiflow-water-order`;
    }
}
