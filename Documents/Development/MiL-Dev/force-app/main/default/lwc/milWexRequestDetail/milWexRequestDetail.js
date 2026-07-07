import { LightningElement, wire, track } from 'lwc';
import getServiceRequestDetail from '@salesforce/apex/WEXServiceRequestController.getServiceRequestDetail';
import getCaseHistory from '@salesforce/apex/WEXServiceRequestController.getCaseHistory';
import communityBasePath from '@salesforce/community/basePath';

const fmt = (dateStr) => dateStr
    ? new Date(dateStr).toLocaleDateString('en-AU', {
          day: '2-digit', month: 'short', year: 'numeric'
      })
    : '—';

const fmtDateTime = (dateStr) => dateStr
    ? new Date(dateStr).toLocaleDateString('en-AU', {
          day: '2-digit', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
      })
    : '—';

const FIELD_LABELS = {
    'created':            'Case created',
    'External_Status__c': 'Status updated',
    'Status':             'Status updated',
    'OwnerId':            'Case assigned',
    'Subject':            'Subject updated',
    'Description':        'Description updated',
};

export default class MilWexRequestDetail extends LightningElement {
    @track caseRecord = null;
    @track isLoading = true;
    @track error = null;
    @track _history = [];

    caseId = new URLSearchParams(window.location.search).get('caseId') ?? undefined;

    connectedCallback() {
        if (!this.caseId) {
            this.isLoading = false;
            this.error = 'No request ID provided. Please return to My Service Requests and try again.';
        }
    }

    @wire(getServiceRequestDetail, { caseId: '$caseId' })
    wiredCase({ data, error }) {
        if (data === undefined && error === undefined) return;
        if (!this.caseId) return;
        this.isLoading = false;
        if (data) {
            this.caseRecord = data;
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load this request.';
        }
    }

    @wire(getCaseHistory, { caseId: '$caseId' })
    wiredHistory({ data }) {
        if (data) this._history = data;
    }

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl()  { return `${this.base}/my-service-requests`; }
    get hasError() { return !!this.error; }

    get hasCustomerInfo() {
        return !!(
            this.caseRecord?.Customer_Name__c ||
            this.caseRecord?.Customer_Email__c ||
            this.caseRecord?.Customer_Contact_Phone__c
        );
    }

    get hasHistory() { return this._history.length > 0; }

    get historyEntries() {
        return this._history.map(h => ({
            id: h.Id,
            label: this._historyLabel(h),
            date: fmtDateTime(h.CreatedDate),
            actor: h.CreatedBy?.Name ?? '',
        }));
    }

    _historyLabel(h) {
        const base = FIELD_LABELS[h.Field] ?? `${h.Field} updated`;
        if (h.NewValue && h.Field !== 'created' && h.Field !== 'OwnerId') {
            return `${base} to "${h.NewValue}"`;
        }
        return base;
    }

    get formattedCreatedDate()        { return fmt(this.caseRecord?.CreatedDate); }
    get formattedLastModified()       { return fmt(this.caseRecord?.LastModifiedDate); }
    get formattedExpectedSettlement() { return fmt(this.caseRecord?.Expected_Settlement__c); }
    get formattedCompletionDate()     { return fmt(this.caseRecord?.Completion_Date__c); }

    get emailHref() { return `mailto:${this.caseRecord?.Customer_Email__c}`; }
    get phoneHref() { return `tel:${this.caseRecord?.Customer_Contact_Phone__c}`; }
}
