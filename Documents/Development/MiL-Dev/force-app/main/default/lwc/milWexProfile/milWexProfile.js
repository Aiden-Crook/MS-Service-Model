import { LightningElement, wire, track } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getMyProfile     from '@salesforce/apex/WEXProfileController.getMyProfile';
import updateMyProfile  from '@salesforce/apex/WEXProfileController.updateMyProfile';
import changePassword   from '@salesforce/apex/WEXProfileController.changePassword';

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

    get hasMailingAddress() {
        const p = this.profile;
        return p && (p.mailingStreet || p.mailingCity || p.mailingState || p.mailingPostalCode);
    }

    get mailingAddressFormatted() {
        const p = this.profile || {};
        return [p.mailingStreet, p.mailingCity, p.mailingState, p.mailingPostalCode, p.mailingCountry]
            .filter(Boolean).join(', ');
    }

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
}
