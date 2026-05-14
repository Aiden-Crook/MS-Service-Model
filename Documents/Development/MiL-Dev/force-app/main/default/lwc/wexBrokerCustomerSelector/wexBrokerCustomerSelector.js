import { LightningElement, wire, track } from 'lwc';
import getBrokerAgreements from '@salesforce/apex/WEXLwcController.getBrokerAgreements';

export default class WexBrokerCustomerSelector extends LightningElement {
    @track isLoading = true;
    @track clients = [];
    @track selectedClientId;
    @track selectedClientName;

    @wire(getBrokerAgreements)
    wiredAgreements({ data, error }) {
        this.isLoading = false;
        if (data) {
            const seen = new Set();
            this.clients = data
                .filter(a => a.Client_Account__r && !seen.has(a.Client_Account__r.Id) && seen.add(a.Client_Account__r.Id))
                .map(a => ({ id: a.Client_Account__r.Id, name: a.Client_Account__r.Name }));
        }
    }

    get hasClients() { return this.clients && this.clients.length > 0; }

    get clientOptions() {
        return this.clients.map(c => ({ label: c.name, value: c.id }));
    }

    handleClientSelect(event) {
        this.selectedClientId = event.detail.value;
        const found = this.clients.find(c => c.id === this.selectedClientId);
        this.selectedClientName = found ? found.name : '';
        this.dispatchEvent(new CustomEvent('clientselected', {
            detail: { clientId: this.selectedClientId, clientName: this.selectedClientName },
            bubbles: true
        }));
    }
}
