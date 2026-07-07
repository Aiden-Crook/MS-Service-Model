import { LightningElement, wire, track } from 'lwc';
import { CurrentPageReference } from 'lightning/navigation';
import { refreshApex } from '@salesforce/apex';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import isCustomerAccountOwner from '@salesforce/apex/WEXAccountAccessController.isCustomerAccountOwner';
import getCompanyAccessList   from '@salesforce/apex/WEXAccountAccessController.getCompanyAccessList';
import getCompanyAccounts     from '@salesforce/apex/WEXAccountAccessController.getCompanyAccounts';
import findPersonByEmail      from '@salesforce/apex/WEXAccountAccessController.findPersonByEmail';
import grantAccess            from '@salesforce/apex/WEXAccountAccessController.grantAccess';
import updateAccessFlags      from '@salesforce/apex/WEXAccountAccessController.updateAccessFlags';
import revokeAccess           from '@salesforce/apex/WEXAccountAccessController.revokeAccess';

const FLAG_FIELDS = [
    { key: 'View_Cases__c',          label: 'View Service Requests' },
    { key: 'Create_Cases__c',        label: 'Create Service Requests' },
    { key: 'View_Water_Orders__c',   label: 'View Water Orders' },
    { key: 'Create_Water_Orders__c', label: 'Create Water Orders' },
    { key: 'View_Trades__c',         label: 'View Trades' },
    { key: 'Create_Trades__c',       label: 'Create Trades' },
    { key: 'Create_Transfers__c',    label: 'Create Transfers' },
    { key: 'View_Invoices__c',       label: 'View Invoices' },
    { key: 'Receive_Invoices__c',    label: 'Receive Invoices' }
];

export default class MilWexAccessManagement extends LightningElement {
    @wire(CurrentPageReference) pageRef;

    @track isOwner = false;
    @track ownerChecked = false;
    @track loadError = false;
    @track records = [];
    @track companyAccounts = [];
    @track isLoading = true;

    @track showAddForm = false;
    @track addEmail = '';
    @track foundPerson = null;
    @track emailSearched = false;
    @track newAccessAccountId = '';
    @track newAccessExpiry = null;
    @track newAccessFlags = {};

    _wiredList;

    get accountId() {
        return this.pageRef?.state?.id;
    }

    get flagFields() {
        return FLAG_FIELDS;
    }

    get noAccountId() {
        return !this.accountId;
    }

    get showDenied() {
        return this.ownerChecked && !this.isOwner && !this.noAccountId && !this.loadError;
    }

    get showTable() {
        return this.ownerChecked && this.isOwner && !this.loadError;
    }

    get showLoadError() {
        return this.loadError;
    }

    get hasRecords() {
        return this.records.length > 0;
    }

    get personNotFound() {
        return this.emailSearched && !this.foundPerson;
    }

    get accountOptions() {
        return this.companyAccounts.map((a) => ({ label: a.name, value: a.id }));
    }

    get disableGrant() {
        return !(this.foundPerson && this.newAccessAccountId);
    }

    @wire(isCustomerAccountOwner, { landOrWaterAccountId: '$accountId' })
    wiredOwner({ data, error }) {
        this.ownerChecked = true;
        if (error) {
            this.loadError = true;
            this.isLoading = false;
            return;
        }
        this.isOwner = !!data;
        if (!this.isOwner) this.isLoading = false;
    }

    @wire(getCompanyAccessList, { landOrWaterAccountId: '$accountId' })
    wiredList(result) {
        this._wiredList = result;
        if (result.data) {
            this.records = result.data.map((r) => this._enrich(r));
            this.isLoading = false;
        } else if (result.error) {
            this.loadError = true;
            this.isLoading = false;
        }
    }

    @wire(getCompanyAccounts, { landOrWaterAccountId: '$accountId' })
    wiredAccounts({ data }) {
        if (data) this.companyAccounts = data;
    }

    _enrich(r) {
        const appliesTo = r.Land_Account__r ? r.Land_Account__r.Name : (r.Water_Account__r ? r.Water_Account__r.Name : '—');
        const expiryLabel = r.Access_Expiry__c
            ? new Intl.DateTimeFormat('en-AU').format(new Date(r.Access_Expiry__c))
            : '—';
        return {
            ...r,
            appliesTo,
            expiryLabel,
            isOwnerRow: !!r.Customer_Account_Owner__c,
            confirmingDelete: false,
            flagValues: FLAG_FIELDS.map((f) => ({ key: f.key, label: f.label, value: !!r[f.key] }))
        };
    }

    handleToggle(event) {
        const id = event.target.dataset.id;
        const field = event.target.dataset.field;
        const value = event.target.checked;
        // Preserve the row's existing expiry — updateAccessFlags always writes Access_Expiry__c,
        // so passing null here would silently convert a time-boxed grant into a permanent one.
        const current = this.records.find((r) => r.Id === id);
        const currentExpiry = current ? current.Access_Expiry__c : null;

        this.records = this.records.map((r) =>
            r.Id === id
                ? { ...r, [field]: value, flagValues: r.flagValues.map((fv) => (fv.key === field ? { ...fv, value } : fv)) }
                : r
        );

        updateAccessFlags({
            landOrWaterAccountId: this.accountId,
            recordId: id,
            flags: { [field]: value },
            accessExpiry: currentExpiry
        }).catch((err) => {
            this.records = this.records.map((r) =>
                r.Id === id
                    ? { ...r, [field]: !value, flagValues: r.flagValues.map((fv) => (fv.key === field ? { ...fv, value: !value } : fv)) }
                    : r
            );
            this._toast('Save failed', err.body?.message ?? 'Could not update permission.', 'error');
        });
    }

    handleDeleteClick(event) {
        const id = event.currentTarget.dataset.id;
        this.records = this.records.map((r) => ({ ...r, confirmingDelete: r.Id === id }));
    }

    handleCancelDelete(event) {
        const id = event.currentTarget.dataset.id;
        this.records = this.records.map((r) => (r.Id === id ? { ...r, confirmingDelete: false } : r));
    }

    handleConfirmDelete(event) {
        const id = event.currentTarget.dataset.id;
        revokeAccess({ landOrWaterAccountId: this.accountId, recordId: id })
            .then(() => {
                this.records = this.records.filter((r) => r.Id !== id);
                this._toast('Access removed', 'That person no longer has access.', 'success');
            })
            .catch((err) => {
                this._toast('Could not remove access', err.body?.message ?? 'Please try again.', 'error');
                this.records = this.records.map((r) => (r.Id === id ? { ...r, confirmingDelete: false } : r));
            });
    }

    handleShowAddForm() {
        this.showAddForm = true;
        this.addEmail = '';
        this.foundPerson = null;
        this.emailSearched = false;
        this.newAccessAccountId = '';
        this.newAccessExpiry = null;
        this.newAccessFlags = {};
    }

    handleCancelAdd() {
        this.showAddForm = false;
    }

    handleEmailChange(event) {
        this.addEmail = event.target.value;
    }

    handleFindPerson() {
        findPersonByEmail({ landOrWaterAccountId: this.accountId, email: this.addEmail })
            .then((result) => {
                this.foundPerson = result;
                this.emailSearched = true;
            })
            .catch((err) => {
                this._toast('Lookup failed', err.body?.message ?? 'Please try again.', 'error');
            });
    }

    handleNewAccessAccountChange(event) {
        this.newAccessAccountId = event.detail.value;
    }

    handleNewAccessExpiryChange(event) {
        this.newAccessExpiry = event.target.value;
    }

    handleNewAccessFlagChange(event) {
        const field = event.target.dataset.field;
        this.newAccessFlags = { ...this.newAccessFlags, [field]: event.target.checked };
    }

    handleGrantAccess() {
        // Pass the chosen account, not this.accountId — grantAccess re-verifies ownership
        // against whichever account is passed, and ownership is company-wide, so this is
        // correct even when the chosen account differs from the one the page loaded with.
        grantAccess({
            landOrWaterAccountId: this.newAccessAccountId,
            targetPersonAccountId: this.foundPerson.id,
            flags: this.newAccessFlags,
            accessExpiry: this.newAccessExpiry
        })
            .then(() => {
                this.showAddForm = false;
                this._toast('Access granted', `${this.foundPerson.name} can now access this account.`, 'success');
                this.isLoading = true;
                return refreshApex(this._wiredList).finally(() => { this.isLoading = false; });
            })
            .catch((err) => {
                this._toast('Could not grant access', err.body?.message ?? 'Please try again.', 'error');
            });
    }

    _toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}
