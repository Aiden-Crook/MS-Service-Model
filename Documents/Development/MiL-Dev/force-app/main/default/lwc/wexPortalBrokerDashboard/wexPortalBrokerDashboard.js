import { LightningElement, track } from 'lwc';
import getBrokerAgreements from '@salesforce/apex/WEXLwcController.getBrokerAgreements';
import getClientAllocationAccounts from '@salesforce/apex/WEXLwcController.getClientAllocationAccounts';

export default class WexPortalBrokerDashboard extends LightningElement {
    @track brokerAgreements = [];
    @track isLoadingAgreements = true;
    @track agreementsError = null;

    @track selectedClientId = null;
    @track selectedClientName = null;
    @track clientAccounts = [];
    @track isLoadingClientAccounts = false;

    connectedCallback() {
        this.loadBrokerAgreements();
    }

    async loadBrokerAgreements() {
        this.isLoadingAgreements = true;
        this.agreementsError = null;
        try {
            const result = await getBrokerAgreements();
            this.brokerAgreements = result || [];
        } catch (error) {
            this.agreementsError = error.body ? error.body.message : 'Unable to load broker agreements.';
            this.brokerAgreements = [];
        } finally {
            this.isLoadingAgreements = false;
        }
    }

    handleClientSelected(event) {
        this.selectedClientId = event.detail && event.detail.clientId;
        this.selectedClientName = event.detail && event.detail.clientName;
        if (this.selectedClientId) {
            this.loadClientAccounts(this.selectedClientId);
        } else {
            this.clientAccounts = [];
        }
    }

    async loadClientAccounts(clientId) {
        this.isLoadingClientAccounts = true;
        try {
            const result = await getClientAllocationAccounts({ clientId });
            this.clientAccounts = result || [];
        } catch (error) {
            this.clientAccounts = [];
        } finally {
            this.isLoadingClientAccounts = false;
        }
    }

    get hasAgreements() {
        return this.brokerAgreements && this.brokerAgreements.length > 0;
    }

    get hasClientAccounts() {
        return this.clientAccounts && this.clientAccounts.length > 0;
    }

    get processedBrokerAgreements() {
        return (this.brokerAgreements || []).map(a => ({
            ...a,
            clientName: a.Client_Account__r ? a.Client_Account__r.Name : ''
        }));
    }

    get processedClientAccounts() {
        return (this.clientAccounts || []).map(a => ({
            ...a,
            statusDisplay: a.Is_Suspended__c ? 'Suspended' : 'Active'
        }));
    }
}
