# Portal Account Access Management (Owner-facing) — Design Spec

## Purpose
Customer Account Owners currently have no way to see or manage who has portal access to their company's accounts, or what those people can do (view/create cases, water orders, trades, invoices, etc). That control only exists today via `accountAccessManager`, an internal-only LWC on the Account record page (MiL staff only). This spec adds a portal-facing equivalent, scoped to existing registered users only.

## Scope
- New Apex class `WEXAccountAccessController` (+ test class)
- New LWC `milWexAccessManagement`
- Wire the new LWC into the existing (currently empty placeholder) `User_Access_List__c` route/`user_access_list` view — no new route needed, this page already exists in the CMS at `/user-access-list` with just a static "User Access List" text block on it
- Modify `milWexWaterAccountDetail` (add a "Manage Access" entry point)

**Out of scope** (agreed with user):
- Inviting a person with no existing portal login — separate fast-follow spec (needs invitation records, tokens, email, system-wide/per-account toggles).
- Fixing `WEXPortalController`/`WEXServiceRequestController`'s account-scoping gap (hardcoded `User.AccountId` instead of the active/accessible account) — separate "bigger gap" spec, tackled after this one.
- Any change to the existing internal `accountAccessManager`/`AccountAccessManagerController` — left as-is for internal staff use on the Account record page.

## Data model (existing, unchanged)
`Account_Access__c` fields used here: `PersonAccount__c`, `Land_Account__c`, `Water_Account__c`, `Account__c` (the Customer/Company account), `Customer_Account_Owner__c`, `View_Cases__c`, `Create_Cases__c`, `View_Water_Orders__c`, `Create_Water_Orders__c`, `View_Trades__c`, `Create_Trades__c`, `Create_Transfers__c`, `View_Invoices__c`, `Receive_Invoices__c`, `Limited__c`, `Access_Expiry__c`. Record Types: `Land_Ownership`, `Water_Account_Access`, generic `Account_Access`.

There is no direct field linking a Land/Water `Account` to its parent Company `Account` (`ParentId` is unused org-wide, per [[mil-account-access-model]]). The only source of truth for "which company does this land/water account belong to" is the `Account__c` value on its existing `Account_Access__c` rows. **Assumption:** every Land/Water account already has at least one `Account_Access__c` row (e.g. the owner's own) — if a land/water account somehow has zero rows, it can't be resolved to a company and won't appear anywhere in this feature. Worth a quick data check before calling this done, but not expected to be an issue given the current data.

## Backend — `WEXAccountAccessController` (new, portal-facing)

`without sharing` with a programmatic guard on every method, matching the existing `WEXAccountsController` pattern (comment header explaining why). No method trusts the client — ownership is re-verified server-side on every call, not just used to hide buttons.

- **`resolveCompanyId(Id landOrWaterAccountId)`** (private helper) — finds the `Account__c` from any existing `Account_Access__c` row where `Land_Account__c` or `Water_Account__c` matches. Returns null if none found. If rows somehow disagree on `Account__c` (a data-integrity anomaly — one land/water account should only ever belong to one company), takes the first one and doesn't attempt to reconcile; not expected against current data, not worth handling more carefully for v1.
- **`isCustomerAccountOwner(Id landOrWaterAccountId)`** (`@AuraEnabled(cacheable=true)`) — resolves the company, then checks for a row where `PersonAccount__c = current user's AccountId AND Account__c = companyId AND Customer_Account_Owner__c = true`. Returns false (not an error) if no company resolves or no owner row exists.
- **`getCompanyAccessList(Id landOrWaterAccountId)`** — verifies ownership (throws `AuraHandledException('Access denied.')` otherwise), resolves the company, returns every `Account_Access__c` row under that `Account__c` with person name/email, which land/water account it applies to, all flags, and expiry.
- **`getCompanyAccounts(Id landOrWaterAccountId)`** — verifies ownership, returns the distinct Land/Water accounts under this company (for the "which account" picker when granting new access), derived from existing `Account_Access__c` rows for that company.
- **`findPersonByEmail(Id landOrWaterAccountId, String email)`** — verifies ownership (this context param exists specifically so a non-owner can't use this as a general "does this email exist" probe), exact-match lookup on `Account.PersonEmail` for Person Accounts only, returns id+name or null. No fuzzy/type-ahead search, ever.
- **`grantAccess(Id landOrWaterAccountId, Id targetPersonAccountId, Map<String,Boolean> flags, Date accessExpiry)`** — verifies ownership, resolves company, determines Land vs Water via the target account's Record Type, blocks duplicates (existing row for this person + this land/water account already exists → clear error, not a second row), applies only an explicit allow-list of flags (`View_Cases__c, Create_Cases__c, View_Water_Orders__c, Create_Water_Orders__c, View_Trades__c, Create_Trades__c, Create_Transfers__c, View_Invoices__c, Receive_Invoices__c, Limited__c` — anything else in the map, including `Customer_Account_Owner__c`, is silently dropped), inserts.
- **`updateAccessFlags(Id landOrWaterAccountId, Id recordId, Map<String,Boolean> flags, Date accessExpiry)`** — verifies ownership AND that `recordId` actually belongs to the resolved company (blocks an owner of Company A from touching a record under Company B just by knowing its Id), same allow-list as above.
- **`revokeAccess(Id landOrWaterAccountId, Id recordId)`** — same ownership + same-company check, additionally **refuses to delete any row where `Customer_Account_Owner__c = true`** (`AuraHandledException`, "Owner access cannot be revoked here — contact Murray Irrigation support.") — removing an owner stays an internal-only action.

`Create_Transfers__c` is included in the allow-list even though the existing internal tool's editable-fields set omits it — that looks like a gap in the internal tool rather than an intentional exclusion, so the portal version uses the full correct field set.

## Frontend — `milWexAccessManagement` (new LWC)
- Reads `id` (the land/water account id) from `CurrentPageReference` state.
- Calls `isCustomerAccountOwner` first; if false, renders a plain "You don't have permission to manage access for this account" state — no table, no raw Apex error, covers direct-URL access by non-owners.
- If owner: `@wire getCompanyAccessList` renders a table — Person, Applies To (account name), toggle per flag, Expiry, Revoke (with a confirm step, mirroring the internal tool's `confirmingDelete` pattern). Revoke is disabled with an explanatory tooltip on rows where `Customer_Account_Owner__c = true`.
- "Add Person": email input → `findPersonByEmail` → shows the matched name or "No portal user found with that email"; once found, a short form (which account from `getCompanyAccounts`, the flag checkboxes, expiry date) → `grantAccess` → `refreshApex` + success toast.
- Toggling an existing row's flag → `updateAccessFlags` with optimistic update, reverts on error (same pattern as the internal tool).
- Styled with the shared `c/milWexGlobalStyles` design tokens (see [[mil-wex-global-css]]) — not SLDS defaults, to match the rest of the portal.

## Entry point — `milWexWaterAccountDetail` changes
- New `@wire isCustomerAccountOwner({ accountId: '$_accountId' })`.
- New "Manage Access" button, rendered only when that wire returns `true`, linking to `${base}/user-access-list?id=${this._accountId}`.

## Existing route — `User_Access_List__c` / `user-access-list`
Already exists in the CMS (`sfdc_cms__route/User_Access_List__c`, `sfdc_cms__view/user_access_list`), `pageAccess: RequiresLogin`, currently just a static `community_builder:htmlEditor` text block reading "User Access List". This spec replaces that placeholder content with the new `milWexAccessManagement` LWC in the same region — no new route metadata needed.

## Error handling
- Non-owner direct URL access → clean denied state (see Frontend above), not a raw error toast.
- Email lookup, no match → inline message, no exception.
- Duplicate grant attempt → inline error, no silent no-op, no second row.
- Revoke on an owner row → blocked server-side (button also disabled client-side as the first line of defense, but the server check is what actually matters).
- Cross-company `recordId` tampering on update/revoke → blocked server-side with "Access denied."

## Testing
New `WEXAccountAccessControllerTest` covering: owner can view/grant/edit/revoke within their own company; non-owner denied on every method; `Customer_Account_Owner__c` cannot be set via `grantAccess` even if included in a crafted flags map; revoking an owner row is blocked; cross-company `recordId` tampering is blocked; duplicate grant is blocked; email lookup exact-match and no-match cases. No changes to `WEXAccountsControllerTest` or `AccountAccessManagerControllerTest` — no shared code with either.
