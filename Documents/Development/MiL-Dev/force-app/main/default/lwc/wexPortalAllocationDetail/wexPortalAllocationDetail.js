import { LightningElement, api, track, wire } from 'lwc';
import { NavigationMixin, CurrentPageReference } from 'lightning/navigation';

const TAB_OVERVIEW = 'overview';
const TAB_ORDERS = 'orders';
const TAB_TRANSFERS = 'transfers';
const TAB_NOTIFICATIONS = 'notifications';
const TAB_TRANSACTIONS = 'transactions';

export default class WexPortalAllocationDetail extends NavigationMixin(LightningElement) {
    @api recordId;
    @track activeTab = TAB_OVERVIEW;

    @wire(CurrentPageReference)
    pageRef(pageRef) {
        if (pageRef && pageRef.state && pageRef.state.recordId && !this.recordId) {
            this.recordId = pageRef.state.recordId;
        }
    }

    get overviewTabClass() {
        return `slds-tabs_default__item${this.activeTab === TAB_OVERVIEW ? ' slds-is-active' : ''}`;
    }

    get ordersTabClass() {
        return `slds-tabs_default__item${this.activeTab === TAB_ORDERS ? ' slds-is-active' : ''}`;
    }

    get transactionsTabClass() {
        return `slds-tabs_default__item${this.activeTab === TAB_TRANSACTIONS ? ' slds-is-active' : ''}`;
    }

    get overviewPanelClass() {
        return `slds-tabs_default__content${this.activeTab === TAB_OVERVIEW ? ' slds-show' : ' slds-hide'}`;
    }

    get ordersPanelClass() {
        return `slds-tabs_default__content${this.activeTab === TAB_ORDERS ? ' slds-show' : ' slds-hide'}`;
    }

    get transactionsPanelClass() {
        return `slds-tabs_default__content${this.activeTab === TAB_TRANSACTIONS ? ' slds-show' : ' slds-hide'}`;
    }

    get transfersTabClass() {
        return `slds-tabs_default__item${this.activeTab === TAB_TRANSFERS ? ' slds-is-active' : ''}`;
    }

    get transfersPanelClass() {
        return `slds-tabs_default__content${this.activeTab === TAB_TRANSFERS ? ' slds-show' : ' slds-hide'}`;
    }

    get notificationsTabClass() {
        return `slds-tabs_default__item${this.activeTab === TAB_NOTIFICATIONS ? ' slds-is-active' : ''}`;
    }

    get notificationsPanelClass() {
        return `slds-tabs_default__content${this.activeTab === TAB_NOTIFICATIONS ? ' slds-show' : ' slds-hide'}`;
    }

    handleOverviewTab() { this.activeTab = TAB_OVERVIEW; }
    handleOrdersTab() { this.activeTab = TAB_ORDERS; }
    handleTransactionsTab() { this.activeTab = TAB_TRANSACTIONS; }
    handleTransfersTab() { this.activeTab = TAB_TRANSFERS; }
    handleNotificationsTab() { this.activeTab = TAB_NOTIFICATIONS; }

    handleBack() {
        this[NavigationMixin.Navigate]({
            type: 'comm__namedPage',
            attributes: {
                name: 'my-accounts'
            }
        });
    }
}
