import { LightningElement, wire, track } from 'lwc';
import getMyServiceRequests from '@salesforce/apex/WEXServiceRequestController.getMyServiceRequests';
import communityBasePath from '@salesforce/community/basePath';

const STATUSES = [
    { value: 'Draft',       label: 'Draft' },
    { value: 'New',         label: 'New' },
    { value: 'Submitted',   label: 'Submitted' },
    { value: 'In_Progress', label: 'In Progress' },
    { value: 'Completed',   label: 'Completed' },
    { value: 'Cancelled',   label: 'Cancelled' },
    { value: 'On_Hold',     label: 'On Hold' },
];

const OPEN_OPTIONS = [
    { value: 'open',   label: 'Open' },
    { value: 'closed', label: 'Closed' },
    { value: '',       label: 'All' },
];

export default class MilWexMyServiceRequests extends LightningElement {
    @track isLoading = true;
    @track cases = [];
    @track error = null;
    @track filtersOpen = false;
    @track openFilter = 'open';
    @track statusFilter = null;
    @track typeFilter = null;
    @track fromDate = null;
    @track toDate = null;
    @track _typeOptions = [];
    @track showNewRequestModal = false;

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    @wire(getMyServiceRequests, {
        statusFilter: '$statusFilter',
        typeFilter: '$typeFilter',
        fromDate: '$fromDate',
        toDate: '$toDate',
        openFilter: '$openFilter'
    })
    wiredCases({ data, error }) {
        if (data === undefined && error === undefined) return;
        this.isLoading = false;
        if (data) {
            this.cases = data.map(c => ({
                Id: c.Id,
                CaseNumber: c.CaseNumber,
                CIRAS_Case_ID__c: c.CIRAS_Case_ID__c || '—',
                Subject: c.Subject || '(no subject)',
                Type: c.Type || '—',
                External_Status__c: c.External_Status__c,
                LandAccountName: c.Land_Account__r?.Name || '—',
                formattedDate: c.CreatedDate
                    ? new Date(c.CreatedDate).toLocaleDateString('en-AU', {
                          day: '2-digit', month: 'short', year: 'numeric'
                      })
                    : '—',
            }));
            if (this._typeOptions.length === 0) {
                this._typeOptions = [...new Set(data.map(c => c.Type).filter(Boolean))].sort();
            }
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load service requests.';
            this.cases = [];
        }
    }

    get openOptions() {
        return OPEN_OPTIONS.map(o => ({
            label: o.label, value: o.value,
            btnClass: `sr-filter-pill${(this.openFilter ?? '') === o.value ? ' sr-filter-pill--active' : ''}`
        }));
    }

    get statusOptions() {
        return [
            {
                label: 'All', value: '',
                btnClass: `sr-filter-pill${!this.statusFilter ? ' sr-filter-pill--active' : ''}`
            },
            ...STATUSES.map(s => ({
                label: s.label, value: s.value,
                btnClass: `sr-filter-pill${this.statusFilter === s.value ? ' sr-filter-pill--active' : ''}`
            }))
        ];
    }

    get typeSelectOptions() {
        const current = this.typeFilter ?? '';
        return [
            { value: '', label: 'All Types', selected: current === '' },
            ...this._typeOptions.map(o => ({ value: o, label: o, selected: o === current }))
        ];
    }

    get hasCases()      { return this.cases.length > 0; }
    get hasError()      { return !!this.error; }
    get fromDateValue() { return this.fromDate ?? ''; }
    get toDateValue()   { return this.toDate ?? ''; }

    get hasActiveFilters() {
        return !!(this.statusFilter || this.typeFilter || this.fromDate || this.toDate);
    }

    get resultLabel() {
        const n = this.cases.length;
        return `${n} request${n !== 1 ? 's' : ''}`;
    }

    toggleFilters() { this.filtersOpen = !this.filtersOpen; }

    openNewRequestModal()  { this.showNewRequestModal = true; }
    closeNewRequestModal() { this.showNewRequestModal = false; }

    handleOpenFilter(evt) {
        const val = evt.currentTarget.dataset.value;
        if (val === (this.openFilter ?? '')) return;
        this.isLoading = true;
        this.openFilter = val || null;
    }

    handleStatusFilter(evt) {
        const val = evt.currentTarget.dataset.value;
        if (val === (this.statusFilter ?? '')) return;
        this.isLoading = true;
        this.statusFilter = val || null;
    }

    handleTypeFilter(evt) {
        this.isLoading = true;
        this.typeFilter = evt.target.value || null;
    }

    handleFromDate(evt) {
        this.isLoading = true;
        this.fromDate = evt.target.value || null;
    }

    handleToDate(evt) {
        this.isLoading = true;
        this.toDate = evt.target.value || null;
    }

    clearFilters() {
        this.isLoading = true;
        this.statusFilter = null;
        this.typeFilter = null;
        this.fromDate = null;
        this.toDate = null;
    }

    handleRowClick(evt) {
        const id = evt.currentTarget.dataset.id;
        window.location.href = `${this.base}/request-detail?caseId=${id}`;
    }

    handleKeyDown(evt) {
        if (evt.key === 'Enter' || evt.key === ' ') {
            evt.preventDefault();
            this.handleRowClick(evt);
        }
    }
}
