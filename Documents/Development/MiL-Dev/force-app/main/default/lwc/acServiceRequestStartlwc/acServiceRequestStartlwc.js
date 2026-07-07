import { LightningElement, wire, track } from 'lwc';
import getActiveForms from '@salesforce/apex/ACServiceRequestFormController.getActiveForms';
import communityBasePath from '@salesforce/community/basePath';

export default class AcServiceRequestStartlwc extends LightningElement {
    @track isLoading = true;
    @track forms = [];
    @track error = null;
    @track searchTerm = '';
    @track viewMode = 'card';

    get base() {
        return (communityBasePath || '/s').replace(/\/s$/, '');
    }

    @wire(getActiveForms)
    wiredForms({ data, error }) {
        if (data === undefined && error === undefined) return;
        this.isLoading = false;
        if (data) {
            this.forms = data.map(f => ({
                Id: f.Id,
                formNumber: f.Form_Number__c || '',
                title: f.Title__c || '',
                description: f.Description__c || '',
                iconName: f.Icon_Name__c || 'utility:description',
                url: f.Url__c || ''
            }));
            this.error = null;
        } else if (error) {
            this.error = error.body?.message ?? 'Unable to load service request forms.';
            this.forms = [];
        }
    }

    get filteredForms() {
        const term = this.searchTerm.trim().toLowerCase();
        if (!term) return this.forms;
        return this.forms.filter(f =>
            f.title.toLowerCase().includes(term) ||
            f.description.toLowerCase().includes(term) ||
            f.formNumber.toLowerCase().includes(term)
        );
    }

    get hasForms() { return this.filteredForms.length > 0; }
    get hasError() { return !!this.error; }
    get isCardView() { return this.viewMode === 'card'; }
    get isListView() { return this.viewMode === 'list'; }

    get cardBtnClass() {
        return `sr-start-toggle__btn${this.isCardView ? ' sr-start-toggle__btn--active' : ''}`;
    }

    get listBtnClass() {
        return `sr-start-toggle__btn${this.isListView ? ' sr-start-toggle__btn--active' : ''}`;
    }

    handleSearch(evt) {
        this.searchTerm = evt.target.value;
    }

    setCardView() { this.viewMode = 'card'; }
    setListView() { this.viewMode = 'list'; }

    handleSelect(evt) {
        const url = evt.currentTarget.dataset.url;
        if (url) window.location.href = `${this.base}${url}`;
    }

    handleKeyDown(evt) {
        if (evt.key === 'Enter' || evt.key === ' ') {
            evt.preventDefault();
            this.handleSelect(evt);
        }
    }
}
