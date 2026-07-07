# Portal Profile Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fully functional Profile page for the MiL WEX portal — personal details (view/edit), password change (modal), and price alerts management.

**Architecture:** New `milWexProfile` LWC replaces the existing `wexPortalProfile` stub. New `WEXProfileController` Apex class handles Contact reads/writes and password changes (standalone, no custom-object dependencies). Price alerts wire to existing `WEXPortalController` methods. The portal `Profile` view is updated to embed `milWexProfile`, and `milWexHeader` gets a user avatar link to `/profile`.

**Tech Stack:** Salesforce LWC (API v62), Apex with sharing, Experience Cloud LWR portal, `@salesforce/community/basePath`, `lightning/navigation` `CurrentPageReference`.

## Global Constraints

- LWC API v62: use `if:true`/`if:false` directives, NOT `lwc:if`
- Use `for:each`/`for:item`, NOT `lwc:for`
- Component naming: `milWex*` convention (not `wex*`)
- Apex: `with sharing`, `AuraHandledException` for user-facing errors
- No `lightning-datatable` — use hand-rolled HTML tables/lists matching existing `milWex*` card/table CSS patterns
- CSS: scoped per-component, no global SLDS classes in templates — follow `.rd-*` / `.sr-*` naming pattern (use `.prof-*` prefix for this component)
- Navigation: `window.location.href` for page transitions; `CurrentPageReference` wire for reactive active-tab tracking
- Deploy target: MiL-Dev sandbox via `sf project deploy start --source-dir force-app/... --ignore-conflicts --target-org MiL-Dev`
- Never deploy directly to MiL-Dev during active development — this constraint is waived only for the final deploy step in each task

---

## Data Model

### Contact fields for Personal Details
Loaded via `UserInfo.getUserId()` → `User.ContactId` → `Contact`:
- `FirstName` (String)
- `LastName` (String)
- `Email` (String)
- `Phone` (String)
- `MobilePhone` (String)

### Password change
`Site.changePassword(String newPassword, String confirmPassword, String oldPassword)` — 3-param overload that verifies the current password. Throws on mismatch or policy violation.

### Price Alert fields (existing `Price_Alert__c` object)
From `WEXPortalController.getMyPriceAlerts()`:
- `Id`, `Resource__c`, `Direction__c`, `Threshold_Price__c`, `Notification_Method__c`, `Contact_Detail__c`, `Status__c`, `Last_Triggered__c`

Existing methods (already deployed):
- `WEXPortalController.getMyPriceAlerts()` → `List<Price_Alert__c>` (cacheable)
- `WEXPortalController.createPriceAlert(String resource, String direction, Decimal thresholdPrice, String method, String contactDetail)` → `Id`
- `WEXPortalController.cancelPriceAlert(Id alertId)` → `void`

---

## Files

**Create:**
- `force-app/main/default/classes/WEXProfileController.cls`
- `force-app/main/default/classes/WEXProfileController.cls-meta.xml`
- `force-app/main/default/classes/WEXProfileControllerTest.cls`
- `force-app/main/default/classes/WEXProfileControllerTest.cls-meta.xml`
- `force-app/main/default/lwc/milWexProfile/milWexProfile.js`
- `force-app/main/default/lwc/milWexProfile/milWexProfile.html`
- `force-app/main/default/lwc/milWexProfile/milWexProfile.css`
- `force-app/main/default/lwc/milWexProfile/milWexProfile.js-meta.xml`

**Modify:**
- `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/Profile/content.json` — embed `milWexProfile`
- `force-app/main/default/lwc/milWexHeader/milWexHeader.html` — add user avatar link to `/profile`
- `force-app/main/default/lwc/milWexHeader/milWexHeader.css` — style avatar link
- `force-app/main/default/lwc/milWexHeader/milWexHeader.js` — add `profileUrl` getter

---

## Task 1: WEXProfileController Apex Class

**Files:**
- Create: `force-app/main/default/classes/WEXProfileController.cls`
- Create: `force-app/main/default/classes/WEXProfileController.cls-meta.xml`
- Test: `force-app/main/default/classes/WEXProfileControllerTest.cls`
- Test: `force-app/main/default/classes/WEXProfileControllerTest.cls-meta.xml`

**Interfaces:**
- Produces:
  - `WEXProfileController.getMyProfile()` → `Map<String, String>` with keys: `firstName`, `lastName`, `email`, `phone`, `mobilePhone`
  - `WEXProfileController.updateMyProfile(String firstName, String lastName, String email, String phone, String mobilePhone)` → `void`
  - `WEXProfileController.changePassword(String currentPassword, String newPassword, String confirmPassword)` → `void`

- [ ] **Step 1: Write failing tests**

```apex
// WEXProfileControllerTest.cls
@IsTest
private class WEXProfileControllerTest {

    @TestSetup
    static void setup() {
        Account acc = new Account(Name = 'Profile Test Account', ABN__c = '50110219460', ACN__c = '110219460');
        insert acc;
        Contact con = new Contact(FirstName = 'Jane', LastName = 'Doe',
                                  Email = 'jane@example.com', Phone = '0299999999',
                                  MobilePhone = '0411111111', AccountId = acc.Id);
        insert con;
    }

    @IsTest
    static void testGetMyProfile_returnsMap() {
        Test.startTest();
        Map<String, String> profile = WEXProfileController.getMyProfile();
        Test.stopTest();
        System.assertNotEquals(null, profile, 'Expected non-null profile map');
        // Running as guest/admin user in test — map exists even if contact is null
    }

    @IsTest
    static void testUpdateMyProfile_noContactThrows() {
        // Running as internal user with no ContactId — should throw gracefully
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.updateMyProfile('A', 'B', 'a@b.com', '0200000000', '0400000000');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException when no contact');
    }

    @IsTest
    static void testChangePassword_mismatchThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.changePassword('OldPass1!', 'NewPass1!', 'Different1!');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException for password mismatch');
    }

    @IsTest
    static void testChangePassword_shortPasswordThrows() {
        Test.startTest();
        Boolean threw = false;
        try {
            WEXProfileController.changePassword('OldPass1!', 'short', 'short');
        } catch (AuraHandledException e) {
            threw = true;
        }
        Test.stopTest();
        System.assertEquals(true, threw, 'Expected AuraHandledException for short password');
    }
}
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
sf apex run test --class-names WEXProfileControllerTest --target-org MiL-Dev --synchronous
```
Expected: compile error (class doesn't exist yet).

- [ ] **Step 3: Write WEXProfileController**

```apex
// WEXProfileController.cls
public with sharing class WEXProfileController {

    @AuraEnabled(cacheable=true)
    public static Map<String, String> getMyProfile() {
        try {
            User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
            if (u.ContactId == null) {
                return new Map<String, String>{
                    'firstName'   => UserInfo.getFirstName(),
                    'lastName'    => UserInfo.getLastName(),
                    'email'       => UserInfo.getUserEmail(),
                    'phone'       => '',
                    'mobilePhone' => ''
                };
            }
            Contact c = [
                SELECT FirstName, LastName, Email, Phone, MobilePhone
                FROM Contact WHERE Id = :u.ContactId LIMIT 1
            ];
            return new Map<String, String>{
                'firstName'   => c.FirstName   ?? '',
                'lastName'    => c.LastName     ?? '',
                'email'       => c.Email        ?? '',
                'phone'       => c.Phone        ?? '',
                'mobilePhone' => c.MobilePhone  ?? ''
            };
        } catch (Exception e) {
            throw new AuraHandledException('Unable to load profile: ' + e.getMessage());
        }
    }

    @AuraEnabled
    public static void updateMyProfile(
        String firstName, String lastName,
        String email, String phone, String mobilePhone
    ) {
        User u = [SELECT ContactId FROM User WHERE Id = :UserInfo.getUserId() LIMIT 1];
        if (u.ContactId == null) {
            throw new AuraHandledException('No contact record found for your user.');
        }
        try {
            Contact c = new Contact(
                Id          = u.ContactId,
                FirstName   = firstName,
                LastName    = lastName,
                Email       = email,
                Phone       = phone,
                MobilePhone = mobilePhone
            );
            update c;
        } catch (Exception e) {
            throw new AuraHandledException('Unable to save profile: ' + e.getMessage());
        }
    }

    @AuraEnabled
    public static void changePassword(
        String currentPassword, String newPassword, String confirmPassword
    ) {
        if (String.isBlank(newPassword) || String.isBlank(confirmPassword)) {
            throw new AuraHandledException('Please enter and confirm your new password.');
        }
        if (newPassword != confirmPassword) {
            throw new AuraHandledException('New passwords do not match.');
        }
        if (newPassword.length() < 8) {
            throw new AuraHandledException('Password must be at least 8 characters.');
        }
        try {
            Site.changePassword(newPassword, confirmPassword, currentPassword);
        } catch (Exception e) {
            throw new AuraHandledException('Unable to change password. Please check your current password and try again.');
        }
    }
}
```

- [ ] **Step 4: Write cls-meta.xml files**

```xml
<!-- WEXProfileController.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

```xml
<!-- WEXProfileControllerTest.cls-meta.xml -->
<?xml version="1.0" encoding="UTF-8"?>
<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <status>Active</status>
</ApexClass>
```

- [ ] **Step 5: Deploy and run tests**

```bash
sf project deploy start \
  --source-dir force-app/main/default/classes/WEXProfileController.cls \
  --source-dir force-app/main/default/classes/WEXProfileController.cls-meta.xml \
  --source-dir force-app/main/default/classes/WEXProfileControllerTest.cls \
  --source-dir force-app/main/default/classes/WEXProfileControllerTest.cls-meta.xml \
  --ignore-conflicts --target-org MiL-Dev
sf apex run test --class-names WEXProfileControllerTest --target-org MiL-Dev --synchronous
```
Expected: 4 tests pass.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/classes/WEXProfileController.cls \
        force-app/main/default/classes/WEXProfileController.cls-meta.xml \
        force-app/main/default/classes/WEXProfileControllerTest.cls \
        force-app/main/default/classes/WEXProfileControllerTest.cls-meta.xml
git commit -m "feat(profile): add WEXProfileController — getMyProfile, updateMyProfile, changePassword"
```

---

## Task 2: milWexProfile LWC

**Files:**
- Create: `force-app/main/default/lwc/milWexProfile/milWexProfile.js`
- Create: `force-app/main/default/lwc/milWexProfile/milWexProfile.html`
- Create: `force-app/main/default/lwc/milWexProfile/milWexProfile.css`
- Create: `force-app/main/default/lwc/milWexProfile/milWexProfile.js-meta.xml`

**Interfaces:**
- Consumes: `WEXProfileController.getMyProfile`, `WEXProfileController.updateMyProfile`, `WEXProfileController.changePassword`
- Consumes: `WEXPortalController.getMyPriceAlerts`, `WEXPortalController.createPriceAlert`, `WEXPortalController.cancelPriceAlert`
- Produces: standalone page component, no outputs to parent

- [ ] **Step 1: Write milWexProfile.js**

```javascript
import { LightningElement, wire, track } from 'lwc';
import { refreshApex } from '@salesforce/apex';
import getMyProfile     from '@salesforce/apex/WEXProfileController.getMyProfile';
import updateMyProfile  from '@salesforce/apex/WEXProfileController.updateMyProfile';
import changePassword   from '@salesforce/apex/WEXProfileController.changePassword';
import getMyPriceAlerts from '@salesforce/apex/WEXPortalController.getMyPriceAlerts';
import createPriceAlert from '@salesforce/apex/WEXPortalController.createPriceAlert';
import cancelPriceAlert from '@salesforce/apex/WEXPortalController.cancelPriceAlert';

const RESOURCE_OPTIONS = [
    { label: 'Water Allocation',     value: 'Water Allocation' },
    { label: 'Delivery Entitlement', value: 'Delivery Entitlement' },
];
const DIRECTION_OPTIONS = [
    { label: 'Below', value: 'Below' },
    { label: 'Above', value: 'Above' },
];
const METHOD_OPTIONS = [
    { label: 'Email', value: 'Email' },
    { label: 'SMS',   value: 'SMS' },
];

export default class MilWexProfile extends LightningElement {

    // ── Profile ─────────────────────────────────────────────
    @wire(getMyProfile) wiredProfile;

    @track _editing = false;
    @track _draft   = {};
    @track _saveError = null;
    @track _saveSuccess = false;
    @track _isSaving = false;

    get profile()     { return this.wiredProfile?.data; }
    get profileLoading() { return !this.wiredProfile?.data && !this.wiredProfile?.error; }
    get profileError()   { return this.wiredProfile?.error?.body?.message ?? null; }
    get isEditing()   { return this._editing; }
    get isViewing()   { return !this._editing; }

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

    cancelEdit() { this._editing = false; this._saveError = null; }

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

    // ── Password modal ──────────────────────────────────────
    @track _pwdOpen    = false;
    @track _pwd        = { current: '', newPwd: '', confirm: '' };
    @track _pwdError   = null;
    @track _pwdSuccess = false;
    @track _pwdSaving  = false;

    openPasswordModal()  { this._pwdOpen = true;  this._pwdError = null; this._pwd = { current: '', newPwd: '', confirm: '' }; }
    closePasswordModal() { this._pwdOpen = false; this._pwdError = null; this._pwdSuccess = false; }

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

    // ── Price alerts ────────────────────────────────────────
    _wiredAlerts;
    @wire(getMyPriceAlerts)
    wiredAlerts(result) { this._wiredAlerts = result; }

    @track _alertOpen  = false;
    @track _alertError = null;
    @track _alertSaving = false;
    @track _newAlert   = { resource: '', direction: 'Below', threshold: '', method: 'Email', contact: '' };

    get alerts()      { return this._wiredAlerts?.data ?? []; }
    get hasAlerts()   { return this.alerts.length > 0; }
    get alertsLoading() { return !this._wiredAlerts?.data && !this._wiredAlerts?.error; }

    resourceOptions  = RESOURCE_OPTIONS;
    directionOptions = DIRECTION_OPTIONS;
    methodOptions    = METHOD_OPTIONS;

    openAlertModal()  { this._alertOpen = true;  this._alertError = null; this._newAlert = { resource: '', direction: 'Below', threshold: '', method: 'Email', contact: '' }; }
    closeAlertModal() { this._alertOpen = false; this._alertError = null; }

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
            // surface inline if needed — for now silently ignore
        }
    }

    fmtDate(val) {
        if (!val) return '—';
        return new Date(val).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    get alertRows() {
        return this.alerts.map(a => ({
            id:        a.Id,
            resource:  a.Resource__c   || '—',
            direction: a.Direction__c  || '—',
            threshold: a.Threshold_Price__c != null ? `$${a.Threshold_Price__c.toFixed(2)}/ML` : '—',
            method:    a.Notification_Method__c || '—',
            contact:   a.Contact_Detail__c || '—',
            status:    a.Status__c     || '—',
            lastTriggered: this.fmtDate(a.Last_Triggered__c),
        }));
    }
}
```

- [ ] **Step 2: Write milWexProfile.html**

```html
<template>
    <div class="prof-page">

        <!-- ── Personal Details ───────────────────────────── -->
        <div class="prof-card">
            <div class="prof-card__header">
                <h2 class="prof-card__title">Personal Details</h2>
                <template if:true={isViewing}>
                    <button class="prof-btn prof-btn--ghost" onclick={startEdit}>Edit</button>
                </template>
            </div>

            <template if:true={profileLoading}>
                <div class="prof-loading">
                    <lightning-spinner alternative-text="Loading" size="small"></lightning-spinner>
                </div>
            </template>

            <template if:true={profileError}>
                <p class="prof-error">{profileError}</p>
            </template>

            <template if:true={_saveSuccess}>
                <p class="prof-success">Profile saved successfully.</p>
            </template>

            <template if:true={isViewing}>
                <template if:true={profile}>
                    <dl class="prof-fields">
                        <div class="prof-field">
                            <dt>First Name</dt>
                            <dd>{profile.firstName}</dd>
                        </div>
                        <div class="prof-field">
                            <dt>Last Name</dt>
                            <dd>{profile.lastName}</dd>
                        </div>
                        <div class="prof-field">
                            <dt>Email</dt>
                            <dd>{profile.email}</dd>
                        </div>
                        <div class="prof-field">
                            <dt>Phone</dt>
                            <dd>{profile.phone}</dd>
                        </div>
                        <div class="prof-field">
                            <dt>Mobile</dt>
                            <dd>{profile.mobilePhone}</dd>
                        </div>
                    </dl>
                </template>
            </template>

            <template if:true={isEditing}>
                <div class="prof-form">
                    <div class="prof-form__row">
                        <div class="prof-form__group">
                            <label class="prof-form__label" for="firstName">First Name</label>
                            <input id="firstName" type="text" class="prof-form__input"
                                   value={_draft.firstName} data-field="firstName"
                                   onchange={handleDraftChange}/>
                        </div>
                        <div class="prof-form__group">
                            <label class="prof-form__label" for="lastName">Last Name</label>
                            <input id="lastName" type="text" class="prof-form__input"
                                   value={_draft.lastName} data-field="lastName"
                                   onchange={handleDraftChange}/>
                        </div>
                    </div>
                    <div class="prof-form__group">
                        <label class="prof-form__label" for="email">Email</label>
                        <input id="email" type="email" class="prof-form__input"
                               value={_draft.email} data-field="email"
                               onchange={handleDraftChange}/>
                    </div>
                    <div class="prof-form__row">
                        <div class="prof-form__group">
                            <label class="prof-form__label" for="phone">Phone</label>
                            <input id="phone" type="tel" class="prof-form__input"
                                   value={_draft.phone} data-field="phone"
                                   onchange={handleDraftChange}/>
                        </div>
                        <div class="prof-form__group">
                            <label class="prof-form__label" for="mobilePhone">Mobile</label>
                            <input id="mobilePhone" type="tel" class="prof-form__input"
                                   value={_draft.mobilePhone} data-field="mobilePhone"
                                   onchange={handleDraftChange}/>
                        </div>
                    </div>
                    <template if:true={_saveError}>
                        <p class="prof-error">{_saveError}</p>
                    </template>
                    <div class="prof-form__actions">
                        <button class="prof-btn prof-btn--ghost" onclick={cancelEdit}>Cancel</button>
                        <button class="prof-btn prof-btn--primary" onclick={saveProfile}
                                disabled={_isSaving}>
                            <template if:true={_isSaving}>Saving…</template>
                            <template if:false={_isSaving}>Save Changes</template>
                        </button>
                    </div>
                </div>
            </template>
        </div>

        <!-- ── Security ──────────────────────────────────── -->
        <div class="prof-card">
            <div class="prof-card__header">
                <h2 class="prof-card__title">Security</h2>
            </div>
            <div class="prof-security">
                <div class="prof-security__row">
                    <div>
                        <p class="prof-security__label">Password</p>
                        <p class="prof-security__hint">Change your portal login password.</p>
                    </div>
                    <button class="prof-btn prof-btn--ghost" onclick={openPasswordModal}>
                        Change Password
                    </button>
                </div>
            </div>
        </div>

        <!-- ── Price Alerts ───────────────────────────────── -->
        <div class="prof-card">
            <div class="prof-card__header">
                <h2 class="prof-card__title">Price Alerts</h2>
                <button class="prof-btn prof-btn--primary" onclick={openAlertModal}>
                    New Alert
                </button>
            </div>

            <template if:true={alertsLoading}>
                <div class="prof-loading">
                    <lightning-spinner alternative-text="Loading alerts" size="small"></lightning-spinner>
                </div>
            </template>

            <template if:true={hasAlerts}>
                <div class="prof-table-wrap">
                    <table class="prof-table">
                        <thead>
                            <tr>
                                <th scope="col">Resource</th>
                                <th scope="col">Direction</th>
                                <th scope="col">Threshold</th>
                                <th scope="col">Method</th>
                                <th scope="col">Contact</th>
                                <th scope="col">Status</th>
                                <th scope="col">Last Triggered</th>
                                <th scope="col"><span class="prof-sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            <template for:each={alertRows} for:item="row">
                                <tr key={row.id}>
                                    <td>{row.resource}</td>
                                    <td>{row.direction}</td>
                                    <td>{row.threshold}</td>
                                    <td>{row.method}</td>
                                    <td>{row.contact}</td>
                                    <td>{row.status}</td>
                                    <td>{row.lastTriggered}</td>
                                    <td>
                                        <button class="prof-btn prof-btn--danger-ghost"
                                                data-id={row.id} onclick={cancelAlert}>
                                            Cancel
                                        </button>
                                    </td>
                                </tr>
                            </template>
                        </tbody>
                    </table>
                </div>
            </template>

            <template if:false={hasAlerts}>
                <template if:false={alertsLoading}>
                    <p class="prof-empty">No active price alerts. Create one above.</p>
                </template>
            </template>
        </div>

    </div>

    <!-- ── Change Password Modal ─────────────────────────── -->
    <template if:true={_pwdOpen}>
        <div class="prof-modal-backdrop" onclick={closePasswordModal}></div>
        <div class="prof-modal" role="dialog" aria-modal="true" aria-labelledby="pwdModalTitle">
            <div class="prof-modal__header">
                <h2 id="pwdModalTitle" class="prof-modal__title">Change Password</h2>
                <button class="prof-modal__close" onclick={closePasswordModal} aria-label="Close">&#x2715;</button>
            </div>
            <div class="prof-modal__body">
                <template if:true={_pwdSuccess}>
                    <p class="prof-success">Password changed successfully.</p>
                </template>
                <template if:false={_pwdSuccess}>
                    <div class="prof-form__group">
                        <label class="prof-form__label" for="pwdCurrent">Current Password</label>
                        <input id="pwdCurrent" type="password" class="prof-form__input"
                               value={_pwd.current} data-field="current"
                               onchange={handlePwdChange}/>
                    </div>
                    <div class="prof-form__group">
                        <label class="prof-form__label" for="pwdNew">New Password</label>
                        <input id="pwdNew" type="password" class="prof-form__input"
                               value={_pwd.newPwd} data-field="newPwd"
                               onchange={handlePwdChange}/>
                    </div>
                    <div class="prof-form__group">
                        <label class="prof-form__label" for="pwdConfirm">Confirm New Password</label>
                        <input id="pwdConfirm" type="password" class="prof-form__input"
                               value={_pwd.confirm} data-field="confirm"
                               onchange={handlePwdChange}/>
                    </div>
                    <template if:true={_pwdError}>
                        <p class="prof-error">{_pwdError}</p>
                    </template>
                </template>
            </div>
            <template if:false={_pwdSuccess}>
                <div class="prof-modal__footer">
                    <button class="prof-btn prof-btn--ghost" onclick={closePasswordModal}>Cancel</button>
                    <button class="prof-btn prof-btn--primary" onclick={savePassword}
                            disabled={_pwdSaving}>
                        <template if:true={_pwdSaving}>Saving…</template>
                        <template if:false={_pwdSaving}>Change Password</template>
                    </button>
                </div>
            </template>
        </div>
    </template>

    <!-- ── New Alert Modal ───────────────────────────────── -->
    <template if:true={_alertOpen}>
        <div class="prof-modal-backdrop" onclick={closeAlertModal}></div>
        <div class="prof-modal" role="dialog" aria-modal="true" aria-labelledby="alertModalTitle">
            <div class="prof-modal__header">
                <h2 id="alertModalTitle" class="prof-modal__title">New Price Alert</h2>
                <button class="prof-modal__close" onclick={closeAlertModal} aria-label="Close">&#x2715;</button>
            </div>
            <div class="prof-modal__body">
                <div class="prof-form__group">
                    <label class="prof-form__label" for="alertResource">Resource</label>
                    <select id="alertResource" class="prof-form__select"
                            data-field="resource" onchange={handleAlertChange}>
                        <option value="">Select…</option>
                        <template for:each={resourceOptions} for:item="opt">
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        </template>
                    </select>
                </div>
                <div class="prof-form__group">
                    <label class="prof-form__label" for="alertDirection">Trigger When Price Is</label>
                    <select id="alertDirection" class="prof-form__select"
                            data-field="direction" onchange={handleAlertChange}>
                        <template for:each={directionOptions} for:item="opt">
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        </template>
                    </select>
                </div>
                <div class="prof-form__group">
                    <label class="prof-form__label" for="alertThreshold">Threshold ($/ML)</label>
                    <input id="alertThreshold" type="number" class="prof-form__input"
                           min="0" step="0.01" value={_newAlert.threshold}
                           data-field="threshold" onchange={handleAlertChange}/>
                </div>
                <div class="prof-form__group">
                    <label class="prof-form__label" for="alertMethod">Notification Method</label>
                    <select id="alertMethod" class="prof-form__select"
                            data-field="method" onchange={handleAlertChange}>
                        <template for:each={methodOptions} for:item="opt">
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        </template>
                    </select>
                </div>
                <div class="prof-form__group">
                    <label class="prof-form__label" for="alertContact">Contact Detail</label>
                    <input id="alertContact" type="text" class="prof-form__input"
                           value={_newAlert.contact} data-field="contact"
                           placeholder="Email address or mobile number"
                           onchange={handleAlertChange}/>
                </div>
                <template if:true={_alertError}>
                    <p class="prof-error">{_alertError}</p>
                </template>
            </div>
            <div class="prof-modal__footer">
                <button class="prof-btn prof-btn--ghost" onclick={closeAlertModal}>Cancel</button>
                <button class="prof-btn prof-btn--primary" onclick={saveAlert}
                        disabled={_alertSaving}>
                    <template if:true={_alertSaving}>Saving…</template>
                    <template if:false={_alertSaving}>Save Alert</template>
                </button>
            </div>
        </div>
    </template>

</template>
```

- [ ] **Step 3: Write milWexProfile.css**

```css
.prof-page {
    max-width: 860px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.prof-card {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 1.5rem;
}

.prof-card__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.25rem;
}

.prof-card__title {
    font-size: 1.05rem;
    font-weight: 700;
    color: #1a1a1a;
    margin: 0;
}

/* Buttons */
.prof-btn {
    display: inline-flex;
    align-items: center;
    padding: 7px 16px;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: background 120ms, border-color 120ms, color 120ms;
}
.prof-btn--primary {
    background: #0065a4;
    color: #ffffff;
    border-color: #0065a4;
}
.prof-btn--primary:hover { background: #004f84; border-color: #004f84; }
.prof-btn--primary:disabled { opacity: 0.6; cursor: not-allowed; }
.prof-btn--ghost {
    background: #ffffff;
    color: #374151;
    border-color: #d1d5db;
}
.prof-btn--ghost:hover { border-color: #0065a4; color: #0065a4; }
.prof-btn--danger-ghost {
    background: none;
    color: #c23934;
    border-color: #fecaca;
    padding: 4px 10px;
    font-size: 0.8rem;
}
.prof-btn--danger-ghost:hover { background: #fef2f2; }

/* Fields (view mode) */
.prof-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem 2rem;
    margin: 0;
}
.prof-field dt {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    margin-bottom: 3px;
}
.prof-field dd {
    font-size: 0.95rem;
    color: #1a1a1a;
    margin: 0;
}

/* Form (edit mode) */
.prof-form { display: flex; flex-direction: column; gap: 1rem; }
.prof-form__row { display: flex; gap: 1rem; }
.prof-form__row .prof-form__group { flex: 1; }
.prof-form__group { display: flex; flex-direction: column; gap: 4px; }
.prof-form__label {
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
}
.prof-form__input,
.prof-form__select {
    padding: 7px 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 0.9rem;
    color: #1a1a1a;
    background: #ffffff;
    width: 100%;
    box-sizing: border-box;
}
.prof-form__input:focus,
.prof-form__select:focus {
    outline: none;
    border-color: #0065a4;
    box-shadow: 0 0 0 3px rgba(0, 101, 164, 0.12);
}
.prof-form__actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    margin-top: 0.5rem;
}

/* Security section */
.prof-security__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}
.prof-security__label {
    font-size: 0.9rem;
    font-weight: 600;
    color: #1a1a1a;
    margin: 0 0 2px;
}
.prof-security__hint { font-size: 0.825rem; color: #6b7280; margin: 0; }

/* Alerts table */
.prof-table-wrap {
    overflow-x: auto;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
}
.prof-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
}
.prof-table thead th {
    background: #f8f9fa;
    padding: 9px 12px;
    text-align: left;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #6b7280;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
}
.prof-table tbody tr { border-bottom: 1px solid #f0f0f0; }
.prof-table tbody tr:last-child { border-bottom: none; }
.prof-table td { padding: 10px 12px; vertical-align: middle; color: #1a1a1a; }

/* Modals */
.prof-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 1000;
}
.prof-modal {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 1001;
    background: #ffffff;
    border-radius: 10px;
    width: 100%;
    max-width: 480px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.2);
    display: flex;
    flex-direction: column;
}
.prof-modal__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.25rem 1.5rem 1rem;
    border-bottom: 1px solid #e5e7eb;
}
.prof-modal__title { font-size: 1rem; font-weight: 700; color: #1a1a1a; margin: 0; }
.prof-modal__close {
    background: none;
    border: none;
    color: #6b7280;
    font-size: 1rem;
    cursor: pointer;
    padding: 4px;
    line-height: 1;
}
.prof-modal__close:hover { color: #1a1a1a; }
.prof-modal__body { padding: 1.25rem 1.5rem; display: flex; flex-direction: column; gap: 1rem; }
.prof-modal__footer {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding: 1rem 1.5rem;
    border-top: 1px solid #e5e7eb;
}

/* States */
.prof-loading { display: flex; justify-content: center; padding: 1.5rem 0; }
.prof-error   { color: #c23934; font-size: 0.875rem; margin: 0; }
.prof-success { color: #166534; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 12px; font-size: 0.875rem; margin: 0; }
.prof-empty   { color: #6b7280; font-size: 0.9rem; margin: 0; padding: 0.5rem 0; }
.prof-sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }

@media (max-width: 640px) {
    .prof-page   { padding: 1.25rem 1rem; }
    .prof-fields { grid-template-columns: 1fr; }
    .prof-form__row { flex-direction: column; }
    .prof-modal  { max-width: calc(100vw - 2rem); }
}
```

- [ ] **Step 4: Write milWexProfile.js-meta.xml**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<LightningComponentBundle xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>62.0</apiVersion>
    <isExposed>true</isExposed>
    <targets>
        <target>lightningCommunity__Page</target>
        <target>lightningCommunity__Default</target>
    </targets>
</LightningComponentBundle>
```

- [ ] **Step 5: Deploy LWC and verify no compile errors**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexProfile \
  --ignore-conflicts --target-org MiL-Dev
```
Expected: Succeeded, 4 files deployed.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/lwc/milWexProfile
git commit -m "feat(profile): add milWexProfile LWC — personal details, password modal, price alerts"
```

---

## Task 3: Wire Profile view and add header avatar link

**Files:**
- Modify: `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/Profile/content.json`
- Modify: `force-app/main/default/lwc/milWexHeader/milWexHeader.html`
- Modify: `force-app/main/default/lwc/milWexHeader/milWexHeader.css`
- Modify: `force-app/main/default/lwc/milWexHeader/milWexHeader.js`

**Interfaces:**
- Consumes: `milWexProfile` (component reference in view JSON), `WEXAuthController.getAccessibleAccounts` (already wired in header for account display)
- Produces: `/profile` page renders the component; header shows user avatar link

- [ ] **Step 1: Update Profile view to embed milWexProfile**

Replace the `content.json` for the Profile view. The `themeLayoutType` value must be preserved from the existing file (`gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA`).

Write `force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/Profile/content.json`:

```json
{
  "type": "sfdc_cms__view",
  "title": "Profile",
  "contentBody": {
    "component": {
      "children": [
        {
          "children": [
            {
              "attributes": {
                "backgroundImageConfig": "",
                "backgroundImageOverlay": "rgba(0,0,0,0)",
                "componentSpacerSize": "",
                "dxpStyle": {},
                "layoutDirectionDesktop": "row",
                "layoutDirectionMobile": "column",
                "layoutDirectionTablet": "column",
                "maxContentWidth": "",
                "sectionColumnGutterWidth": "",
                "sectionConfig": "{\"UUID\": \"a1b2c3d4-0001-4001-b001-000000000001\", \"columns\": [{\"UUID\": \"a1b2c3d4-0001-4001-b001-000000000002\", \"columnName\": \"Column 1\", \"columnKey\": \"col1\", \"columnWidth\": \"12\", \"seedComponents\": null}]}",
                "sectionMinHeight": "",
                "sectionVerticalAlign": "flex-start"
              },
              "children": [
                {
                  "children": [],
                  "id": "a1b2c3d4-0001-4001-b001-000000000003",
                  "name": "col1",
                  "title": "Column 1",
                  "type": "region",
                  "attributes": {},
                  "component": {
                    "attributes": {},
                    "children": [],
                    "definition": "c:milWexProfile",
                    "id": "a1b2c3d4-0001-4001-b001-000000000004",
                    "type": "component"
                  }
                }
              ],
              "definition": "community_layout:section",
              "id": "a1b2c3d4-0001-4001-b001-000000000005",
              "type": "component"
            }
          ],
          "id": "a1b2c3d4-0001-4001-b001-000000000006",
          "name": "content",
          "title": "Content",
          "type": "region"
        },
        {
          "children": [
            {
              "attributes": {
                "customHeadTags": "",
                "description": "",
                "dxpStyle": {},
                "pageTitle": "My Profile",
                "recordId": "{!recordId}"
              },
              "definition": "community_builder:seoAssistant",
              "id": "a1b2c3d4-0001-4001-b001-000000000007",
              "type": "component"
            }
          ],
          "id": "a1b2c3d4-0001-4001-b001-000000000008",
          "name": "sfdcHiddenRegion",
          "title": "sfdcHiddenRegion",
          "type": "region"
        }
      ],
      "definition": "community_layout:sldsFlexibleLayout",
      "id": "a1b2c3d4-0001-4001-b001-000000000009",
      "type": "component"
    },
    "dataProviders": [],
    "themeLayoutType": "gfhzEKEEBRbjAhS0N6FAtsHIKGFrIA",
    "viewType": "custom-profile"
  },
  "urlName": "profile"
}
```

**Note:** The view JSON structure for embedding an LWC should follow the pattern used in `My_Service_Requests` and `Request_Detail` views. Read those files before writing this one to confirm the exact `definition` key format and nesting used in this org (it may differ from the above skeleton). Use the exact same structure — do not guess.

- [ ] **Step 2: Add profileUrl getter to milWexHeader.js**

In `milWexHeader.js`, add after the `_base` getter:

```javascript
get profileUrl() {
    return `${this._base}/profile`;
}
```

- [ ] **Step 3: Add avatar link to milWexHeader.html**

In the desktop section of the header, after the `<!-- Account switcher (desktop only) -->` block and before `<!-- Hamburger (mobile) -->`, add:

```html
<!-- Profile avatar link (desktop) -->
<a href={profileUrl} class="mil-avatar-link" aria-label="My Profile">
    <span class="mil-avatar" aria-hidden="true">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
             viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="8" r="4"/>
            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
        </svg>
    </span>
</a>
```

Also add inside the mobile drawer nav (`mil-nav-mobile`), at the bottom before the closing `</nav>`:

```html
<a href={profileUrl} class="mil-nav-mobile__link" onclick={closeMenu}>
    My Profile
</a>
```

- [ ] **Step 4: Add avatar styles to milWexHeader.css**

Append to `milWexHeader.css`:

```css
.mil-avatar-link {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #e8f0f7;
    color: #0065a4;
    text-decoration: none;
    transition: background 150ms;
    flex-shrink: 0;
}
.mil-avatar-link:hover { background: #cce0f0; }
```

- [ ] **Step 5: Deploy everything and publish**

```bash
sf project deploy start \
  --source-dir force-app/main/default/lwc/milWexHeader \
  --source-dir force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/Profile \
  --ignore-conflicts --target-org MiL-Dev

sf community publish --name "Portal" --target-org MiL-Dev
```

Expected: Succeeded. Navigate to `/profile` in the portal — milWexProfile renders with all three sections.

- [ ] **Step 6: Commit**

```bash
git add force-app/main/default/digitalExperiences/site/Portal1/sfdc_cms__view/Profile \
        force-app/main/default/lwc/milWexHeader
git commit -m "feat(profile): wire Profile view to milWexProfile, add avatar link to header"
```
