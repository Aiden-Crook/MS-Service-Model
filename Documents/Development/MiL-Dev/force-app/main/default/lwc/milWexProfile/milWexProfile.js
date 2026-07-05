import { LightningElement, wire, track } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getMyProfile     from '@salesforce/apex/WEXProfileController.getMyProfile';
import updateMyProfile  from '@salesforce/apex/WEXProfileController.updateMyProfile';
import changePassword   from '@salesforce/apex/WEXProfileController.changePassword';
import getMyPriceAlerts from '@salesforce/apex/WEXPortalController.getMyPriceAlerts';
import createPriceAlert from '@salesforce/apex/WEXPortalController.createPriceAlert';
import cancelPriceAlert from '@salesforce/apex/WEXPortalController.cancelPriceAlert';

const RESOURCE_OPTIONS  = [
    { label: 'Water Allocation',     value: 'Water Allocation' },
    { label: 'Delivery Entitlement', value: 'Delivery Entitlement' },
];
const DIRECTION_OPTIONS = [
    { label: 'Below', value: 'Below' },
    { label: 'Above', value: 'Above' },
];
const METHOD_OPTIONS = [
    { label: 'Email', value: 'Email' },
    { label: 'SMS',   value: 'SMS'   },
];

export default class MilWexProfile extends LightningElement {

    // ── Personal details ─────────────────────────────────────
    @wire(getMyProfile) wiredProfile;

    @track _editing     = false;
    @track _draft       = {};
    @track _saveError   = null;
    @track _saveSuccess = false;
    @track _isSaving    = false;

    get profile()        { return this.wiredProfile?.data; }
    get profileLoading() { return !this.wiredProfile?.data && !this.wiredProfile?.error; }
    get profileError()   { return this.wiredProfile?.error?.body?.message ?? null; }
    get isEditing()      { return this._editing; }
    get isViewing()      { return !this._editing; }

    startEdit() {
        const p = this.profile || {};
        this._draft = {
            firstName:   p.firstName   || '',
            lastName:    p.lastName    || '',
            email:       p.email       || '',
            phone:       p.phone       || '',
            mobilePhone: p.mobilePhone || '',
        };
        this._saveError   = null;
        this._saveSuccess = false;
        this._editing     = true;
    }

    cancelEdit() {
        this._editing   = false;
        this._saveError = null;
    }

    handleDraftChange(evt) {
        const field = evt.currentTarget.dataset.field;
        this._draft = { ...this._draft, [field]: evt.target.value };
    }

    async saveProfile() {
        this._isSaving  = true;
        this._saveError = null;
        try {
            await updateMyProfile({
                firstName:   this._draft.firstName,
                lastName:    this._draft.lastName,
                email:       this._draft.email,
                phone:       this._draft.phone,
                mobilePhone: this._draft.mobilePhone,
            });
            await refreshApex(this.wiredProfile);
            this._editing     = false;
            this._saveSuccess = true;
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => { this._saveSuccess = false; }, 4000);
        } catch (err) {
            this._saveError = err.body?.message ?? 'Unable to save profile.';
        } finally {
            this._isSaving = false;
        }
    }

    // ── Password modal ───────────────────────────────────────
    @track _pwdOpen    = false;
    @track _pwd        = { current: '', newPwd: '', confirm: '' };
    @track _pwdError   = null;
    @track _pwdSuccess = false;
    @track _pwdSaving  = false;

    openPasswordModal() {
        this._pwdOpen   = true;
        this._pwdError  = null;
        this._pwd       = { current: '', newPwd: '', confirm: '' };
    }

    closePasswordModal() {
        this._pwdOpen   = false;
        this._pwdError  = null;
        this._pwdSuccess = false;
    }

    handlePwdChange(evt) {
        const field = evt.currentTarget.dataset.field;
        this._pwd = { ...this._pwd, [field]: evt.target.value };
    }

    async savePassword() {
        this._pwdSaving = true;
        this._pwdError  = null;
        try {
            await changePassword({
                currentPassword: this._pwd.current,
                newPassword:     this._pwd.newPwd,
                confirmPassword: this._pwd.confirm,
            });
            this._pwdSuccess = true;
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => { this.closePasswordModal(); }, 2000);
        } catch (err) {
            this._pwdError = err.body?.message ?? 'Unable to change password.';
        } finally {
            this._pwdSaving = false;
        }
    }

    // ── Price alerts ─────────────────────────────────────────
    _wiredAlerts;
    @wire(getMyPriceAlerts)
    wiredAlerts(result) { this._wiredAlerts = result; }

    @track _alertOpen   = false;
    @track _alertError  = null;
    @track _alertSaving = false;
    @track _newAlert    = { resource: '', direction: 'Below', threshold: '', method: 'Email', contact: '' };

    get alerts()       { return this._wiredAlerts?.data ?? []; }
    get hasAlerts()    { return this.alerts.length > 0; }
    get alertsLoading(){ return !this._wiredAlerts?.data && !this._wiredAlerts?.error; }

    resourceOptions  = RESOURCE_OPTIONS;
    directionOptions = DIRECTION_OPTIONS;
    methodOptions    = METHOD_OPTIONS;

    openAlertModal() {
        this._alertOpen  = true;
        this._alertError = null;
        this._newAlert   = { resource: '', direction: 'Below', threshold: '', method: 'Email', contact: '' };
    }

    closeAlertModal() {
        this._alertOpen  = false;
        this._alertError = null;
    }

    handleAlertChange(evt) {
        const field = evt.currentTarget.dataset.field;
        this._newAlert = { ...this._newAlert, [field]: evt.target.value };
    }

    async saveAlert() {
        const { resource, threshold, contact } = this._newAlert;
        if (!resource || !threshold || !contact) {
            this._alertError = 'Please fill in all required fields.';
            return;
        }
        this._alertSaving = true;
        this._alertError  = null;
        try {
            await createPriceAlert({
                resource,
                direction:      this._newAlert.direction,
                thresholdPrice: parseFloat(threshold),
                method:         this._newAlert.method,
                contactDetail:  contact,
            });
            this._alertOpen = false;
            await refreshApex(this._wiredAlerts);
        } catch (err) {
            this._alertError = err.body?.message ?? 'Failed to create alert.';
        } finally {
            this._alertSaving = false;
        }
    }

    async cancelAlert(evt) {
        const alertId = evt.currentTarget.dataset.id;
        try {
            await cancelPriceAlert({ alertId });
            await refreshApex(this._wiredAlerts);
        } catch (err) {
            // row action failure — silently swallow; table stays consistent on next refresh
        }
    }

    fmtDate(val) {
        if (!val) return '—';
        return new Date(val).toLocaleDateString('en-AU', {
            day: '2-digit', month: 'short', year: 'numeric'
        });
    }

    get alertRows() {
        return this.alerts.map(a => ({
            id:           a.Id,
            resource:     a.Resource__c            || '—',
            direction:    a.Direction__c           || '—',
            threshold:    a.Threshold_Price__c != null
                              ? `$${a.Threshold_Price__c.toFixed(2)}/ML`
                              : '—',
            method:       a.Notification_Method__c || '—',
            contact:      a.Contact_Detail__c      || '—',
            status:       a.Status__c              || '—',
            lastTriggered: this.fmtDate(a.Last_Triggered__c),
        }));
    }
}
