import { LightningElement, wire, track } from 'lwc';
import communityBasePath from '@salesforce/community/basePath';
import getAccountSummary       from '@salesforce/apex/WEXAccountsController.getAccountSummary';
import getAccessibleAccountsList from '@salesforce/apex/WEXAccountsController.getAccessibleAccountsList';
import getRecentActivity       from '@salesforce/apex/WEXAccountsController.getRecentActivity';

const ACTIVE_ACCOUNT_KEY = 'wex_activeAccountId';

export default class MilWexMyAccounts extends LightningElement {

    @track _activeAccountId = null;
    @track _localStorageId = null;
    @track wiredAccounts;
    _onAccountSwitch = null;

    get _base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    connectedCallback() {
        this._localStorageId = localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
        this._activeAccountId = this._localStorageId;
        this._onAccountSwitch = (evt) => {
            this._activeAccountId = evt.detail.accountId;
            this._localStorageId = evt.detail.accountId;
            localStorage.setItem(ACTIVE_ACCOUNT_KEY, evt.detail.accountId);
        };
        window.addEventListener('accountswitch', this._onAccountSwitch);
    }

    disconnectedCallback() {
        if (this._onAccountSwitch) {
            window.removeEventListener('accountswitch', this._onAccountSwitch);
        }
    }

    // ── Zone 1: Account Summary ───────────────────────────────
    @wire(getAccountSummary, { accountId: '$_activeAccountId' })
    wiredSummary;

    get summary()        { return this.wiredSummary?.data; }
    get summaryLoading() { return this._activeAccountId && !this.wiredSummary?.data && !this.wiredSummary?.error; }
    get summaryError()   { return this.wiredSummary?.error?.body?.message ?? null; }
    get noAccountSelected() { return !this._activeAccountId; }

    fmtNum(val) {
        if (val == null) return '—';
        return Number(val).toLocaleString('en-AU', { maximumFractionDigits: 2 });
    }

    get summaryStats() {
        const s = this.summary || {};
        return [
            { label: 'Available Balance (ML)', value: this.fmtNum(s.availableWaterAllocation), note: 'Last synced from DMS' },
            { label: 'Water Entitlements (ML)', value: this.fmtNum(s.waterEntitlements), note: '' },
            { label: 'Delivery Entitlements (ML)', value: this.fmtNum(s.deliveryEntitlements), note: '' },
            { label: 'Shares', value: this.fmtNum(s.shares), note: '' },
        ];
    }

    // ── Zone 2: Accounts List ─────────────────────────────────
    @wire(getAccessibleAccountsList)
    wiredAccountsHandler(result) {
        this.wiredAccounts = result;
        if (!this._activeAccountId && result.data && result.data.length > 0) {
            this._activeAccountId = result.data[0].id;
        }
    }

    get accounts()        { return this.wiredAccounts?.data ?? []; }
    get accountsLoading() { return !this.wiredAccounts?.data && !this.wiredAccounts?.error; }
    get accountsError()   { return this.wiredAccounts?.error?.body?.message ?? null; }

    get accountRows() {
        return this.accounts.map(a => ({
            ...a,
            isActive: a.id === this._activeAccountId,
            rowClass: `acct-table__row${a.id === this._activeAccountId ? ' acct-table__row--active' : ''}`,
            areaFmt: a.area != null ? this.fmtNum(a.area) + ' ha' : '—',
            entFmt:  a.waterEntitlements != null ? this.fmtNum(a.waterEntitlements) + ' ML' : '—',
            sharesFmt: a.shares != null ? this.fmtNum(a.shares) : '—',
        }));
    }

    navigateToDetail(evt) {
        const accountId = evt.currentTarget.dataset.id;
        window.location.href = `${this._base}/water-account-detail?id=${accountId}`;
    }

    // ── Zone 3A: Recent Activity ──────────────────────────────
    @wire(getRecentActivity, { accountId: '$_activeAccountId' })
    wiredActivity;

    get activity()        { return this.wiredActivity?.data; }
    get activityLoading() { return this._activeAccountId && !this.wiredActivity?.data && !this.wiredActivity?.error; }

    get recentCases()  { return this.activity?.cases  ?? []; }
    get recentOrders() { return this.activity?.orders ?? []; }
    get recentTrades() { return this.activity?.trades ?? []; }

    get hasCases()  { return this.recentCases.length  > 0; }
    get hasOrders() { return this.recentOrders.length > 0; }
    get hasTrades() { return this.recentTrades.length > 0; }

    // ── Zone 4: Actions ───────────────────────────────────────
    get actionButtons() {
        const b = this._base;
        return [
            { label: 'My Service Requests', href: `${b}/my-service-requests` },
            { label: 'Water Orders',         href: `${b}/water-orders` },
            { label: 'Water Trades',         href: `${b}/available-trades` },
            { label: 'Invoices & Payments',  href: `${b}/invoices` },
            { label: 'Internal Transfers',   href: `${b}/internal-transfers` },
        ];
    }
}
