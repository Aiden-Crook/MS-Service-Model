# Self-Service Account Access Management — Design Spec

## Purpose
Portal users currently have no way to see or manage who else has delegated access to their Land/Water account(s). `Account_Access__c` (the junction object underpinning [mil-account-access-model](../../../CLAUDE.md)) already models this fully — grantee, target account, and per-capability permission flags — but there is no live UI over it. This spec adds a self-service screen, under Profile, for the account owner to manage that access directly.

## Scope
- New Apex class `WEXAccountAccessSelfServiceController`
- New method on `WEXAccountAccessUtil`: `getOwnedCompanyAccountIds()`
- New LWC `milWexAccountAccess`, added as a section on the Profile page alongside `milWexProfile`
- Out of scope: inviting people with no existing portal account (email/registration flow), editing `Customer_Account_Owner__c`, `Deed_Reference__c`, `Deed_Expiry__c`, `Access_Expiry__c` (back-office/Deed-of-Authority fields, not self-service), and any change to `AccountAccessManagerController`/`accountAccessManager` (left as-is, unwired — see [mil-wex-legacy-orphan-components](../../../../../.claude/projects/-Users-bds-aidenc/memory/mil-wex-legacy-orphan-components.md) precedent for why a separate, purpose-built component was chosen over reusing it).

## Authorization model
A portal user may manage `Account_Access__c` records for a Company Account (`Account__c`) only if they hold an `Account_Access__c` record where `PersonAccount__c` = their own Account and `Customer_Account_Owner__c = true` for that company. This is the sole gate — every method re-checks it server-side; the UI hiding non-owned options is a convenience, not the security boundary.

New util method, following the existing `WEXAccountAccessUtil` pattern (`without sharing`, single source of truth):
```
public static Set<Id> getOwnedCompanyAccountIds() {
    // SELECT Account__c FROM Account_Access__c
    // WHERE PersonAccount__c = :currentUserAccountId AND Customer_Account_Owner__c = true
}
```
Returns an empty set (not null) for a user who owns nothing — this feature has no "internal user, unrestricted" case, unlike the read-side util methods, since there's no scenario where an internal admin drives this specific portal self-service flow.

## Editable fields
Self-service create/edit only ever touches: `View_Cases__c`, `Create_Cases__c`, `View_Water_Orders__c`, `Create_Water_Orders__c`, `View_Trades__c`, `Create_Trades__c`, `View_Invoices__c`, `Receive_Invoices__c`. `Limited__c` is also owner-editable (it's an operational scoping flag, not an authority-granting one). `Customer_Account_Owner__c`, `Deed_Reference__c`, `Deed_Expiry__c`, and `Access_Expiry__c` are never exposed — they read as back-office/legal-process fields (Deed of Authority) and stay out of this UI entirely.

## Apex — `WEXAccountAccessSelfServiceController`
`without sharing`. Every method takes/derives a `companyAccountId` and calls a private `assertOwnsCompany(Id companyAccountId)` helper (`WEXAccountAccessUtil.getOwnedCompanyAccountIds().contains(companyAccountId)`, throws `AuraHandledException('Not authorized to manage this account.')` otherwise) before doing anything else.

- `getManagedCompanyAccounts()` → `List<Map<String,Object>>` — `{id, name}` for each company the caller owns. Powers a company picker if they own more than one; auto-selects if exactly one.
- `getAccessGrants(Id companyAccountId)` → `List<Map<String,Object>>` — existing grants under that company: grant Id, grantee name, target Land/Water account name, each permission flag, `Limited__c`.
- `getGrantableAccounts(Id companyAccountId)` → `List<Map<String,Object>>` — `{id, name, isWaterAccount}` for Land/Water Accounts with `ParentId = companyAccountId`, for the "which account" picker when creating a grant.
- `findPersonByEmail(Id companyAccountId, String email)` → `Map<String,Object>` or null — looks up an active Person Account portal user (`Account.PersonEmail`, has an active `User` with that `ContactId`) by exact email match. Does not search/list — single exact lookup only, to avoid exposing a general customer directory.
- `createGrant(Id companyAccountId, Id granteePersonAccountId, Id targetAccountId, Map<String,Boolean> permissions)` → new grant Id. Validates `targetAccountId.ParentId == companyAccountId` server-side (defense against a tampered client payload), sets `RecordTypeId` to `Land_Ownership` or `Water_Account_Access` based on whether `targetAccountId` is a Land or Water Account, sets the relevant lookup field (`Land_Account__c` or `Water_Account__c`) plus `Account__c` and `PersonAccount__c`, applies only the allow-listed permission keys from the map.
- `updatePermissions(Id grantId, Map<String,Boolean> permissions)` — loads the grant, re-derives its `companyAccountId` from `Account__c`, asserts ownership, applies only allow-listed keys.
- `revokeGrant(Id grantId)` — same ownership re-derivation and check, then deletes.

A permission-key allowlist (mirroring `WEXAccountAccessUtil.ALLOWED_PERMISSION_FIELDS` plus `Limited__c`) guards `createGrant`/`updatePermissions` against writing to arbitrary fields via a crafted map key.

## LWC — `milWexAccountAccess`
- Added as a new section on the Profile page, rendered only if `getManagedCompanyAccounts()` returns at least one company (component returns/hides itself otherwise — no "you don't have access to this" empty state needed, it simply isn't relevant to most users).
- Company picker (only shown if >1 owned company).
- Table of existing grants for the selected company: grantee name, account name, permission flags as toggle switches (each toggle fires `updatePermissions` for just that grant), a revoke action per row (`revokeGrant`, with a confirm step).
- "Grant Access" action: opens a small form — target account picker (from `getGrantableAccounts`), email input, a "Find" step calling `findPersonByEmail` (shows the matched person's name for confirmation, or "No portal account found for that email"), permission flag checkboxes, Save (`createGrant`).
- Styled consistently with `milWexProfile`/other `milWex*` components (shared `c/milWexGlobalStyles` tokens), not the generic admin look of the unused `accountAccessManager`.

## Testing
`WEXAccountAccessSelfServiceControllerTest`: owner can list grants/grantable accounts, find an existing person by email, create/update/revoke a grant; a non-owner (has an operational grant on the same company but `Customer_Account_Owner__c = false`) is denied on every method; `createGrant` rejects a `targetAccountId` that doesn't belong to the caller's company.

## Out of scope (explicitly)
- Inviting a brand-new person with no portal account (registration/email flow).
- Editing `Customer_Account_Owner__c` via self-service.
- Any change to `Deed_Reference__c`/`Deed_Expiry__c`/`Access_Expiry__c`.
- Reworking `AccountAccessManagerController`/`accountAccessManager` (left as unused, unwired code).
