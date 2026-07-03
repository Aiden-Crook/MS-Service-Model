import { LightningElement, wire, track } from 'lwc';
import getMyServiceRequests from '@salesforce/apex/WEXServiceRequestController.getMyServiceRequests';
import communityBasePath from '@salesforce/community/basePath';

const STATUSES = ['Received', 'In Progress', 'Awaiting Information', 'Completed', 'Cancelled'];

export default class MilWexMyServiceRequests extends LightningElement {
    @track isLoading = true;
    @track cases = [];
    @track error = null;
    @track filtersOpen = false;
    @track statusFilter = null;
    @track typeFilter = null;
    @track fromDate = null;
    @track toDate = null;
    @track _typeOptions = [];

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    @wire(getMyServiceRequests, {
        statusFilter: '$statusFilter',
        typeFilter: '$typeFilter',
        fromDate: '$fromDate',
        toDate: '$toDate'
    })
    wiredCases({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.cases = data.map(c => ({
                Id: c.Id,
                CaseNumber: c.CaseNumber,
                CIRAS_Case_ID__c: c.CIRAS_Case_ID__c || '—',
                Subject: c.Subject || '(no subject)',
                Type: c.Type || '—',
                External_Status__c: c.External_Status__c,
                formattedDate: c.CreatedDate
                    ? new Date(c.CreatedDate).toLocaleDateString('en-AU', {
                          day: '2-digit', month: 'short', year: 'numeric'
                      })
                    : '—',
            }));
            if (this._typeOptions.length === 0 && !this.typeFilter) {
                this._typeOptions = [...new Set(data.map(c => c.Type).filter(Boolean))].sort();
            }
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load service requests.';
            this.cases = [];
        }
    }

    get statusOptions() {
        return [
            {
                label: 'All', value: '',
                btnClass: `sr-filter-pill${!this.statusFilter ? ' sr-filter-pill--active' : ''}`
            },
            ...STATUSES.map(s => ({
                label: s, value: s,
                btnClass: `sr-filter-pill${this.statusFilter === s ? ' sr-filter-pill--active' : ''}`
            }))
        ];
    }

    get typeOptions() { return this._typeOptions; }
    get hasCases()    { return this.cases.length > 0; }
    get hasError()    { return !!this.error; }

    get hasActiveFilters() {
        return !!(this.statusFilter || this.typeFilter || this.fromDate || this.toDate);
    }

    get resultLabel() {
        const n = this.cases.length;
        return `${n} request${n !== 1 ? 's' : ''}`;
    }

    toggleFilters() { this.filtersOpen = !this.filtersOpen; }

    handleStatusFilter(evt) {
        const val = evt.currentTarget.dataset.value;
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
}
