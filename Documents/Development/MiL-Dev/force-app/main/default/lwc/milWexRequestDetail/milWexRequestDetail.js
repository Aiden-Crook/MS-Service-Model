import { LightningElement, wire, track } from 'lwc';
import getServiceRequestDetail from '@salesforce/apex/WEXServiceRequestController.getServiceRequestDetail';
import communityBasePath from '@salesforce/community/basePath';

const fmt = (dateStr) => dateStr
    ? new Date(dateStr).toLocaleDateString('en-AU', {
          day: '2-digit', month: 'short', year: 'numeric'
      })
    : '—';

export default class MilWexRequestDetail extends LightningElement {
    @track caseRecord = null;
    @track isLoading = true;
    @track error = null;
    @track sections = { overview: true, details: true, dates: false };

    caseId = new URLSearchParams(window.location.search).get('caseId');

    connectedCallback() {
        if (!this.caseId) {
            this.isLoading = false;
            this.error = 'No request ID provided. Please return to My Service Requests and try again.';
        }
    }

    @wire(getServiceRequestDetail, { caseId: '$caseId' })
    wiredCase({ data, error }) {
        this.isLoading = false;
        if (data) {
            this.caseRecord = data;
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load this request.';
        }
    }

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    get backUrl()  { return `${this.base}/my-service-requests`; }
    get hasError() { return !!this.error; }

    get formattedCreatedDate()        { return fmt(this.caseRecord?.CreatedDate); }
    get formattedLastModified()       { return fmt(this.caseRecord?.LastModifiedDate); }
    get formattedExpectedSettlement() { return fmt(this.caseRecord?.Expected_Settlement__c); }
    get formattedCompletionDate()     { return fmt(this.caseRecord?.Completion_Date__c); }

    get emailHref() { return `mailto:${this.caseRecord?.Customer_Email__c}`; }
    get phoneHref() { return `tel:${this.caseRecord?.Customer_Contact_Phone__c}`; }

    get overviewChevronClass() {
        return `rd-section__chevron${this.sections.overview ? ' rd-section__chevron--open' : ''}`;
    }
    get detailsChevronClass() {
        return `rd-section__chevron${this.sections.details ? ' rd-section__chevron--open' : ''}`;
    }
    get datesChevronClass() {
        return `rd-section__chevron${this.sections.dates ? ' rd-section__chevron--open' : ''}`;
    }

    toggleSection(evt) {
        const s = evt.currentTarget.dataset.section;
        this.sections = { ...this.sections, [s]: !this.sections[s] };
    }
}
