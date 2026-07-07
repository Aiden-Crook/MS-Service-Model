# Create Account Flow — Design Spec

**Author:** Aiden Crook
**Date:** 2026-07-07
**Status:** Approved

---

## Purpose

An internal Screen Flow that lets MiL staff set up a new customer: create (or select) a Company Account, then add one or more Water Accounts and/or Land Accounts underneath it. Every Water/Land Account must have a Company Account as its parent — the flow enforces that ordering.

---

## Scope

**In scope:**
- Screen Flow, run by internal staff (not portal-facing)
- Create a new Company Account, or attach to an existing one
- Repeatable "add an account" step for Water Accounts and Land Accounts, any mix, any quantity (including zero)
- Review screen before committing, bulk insert of all Water/Land accounts
- Dynamic Record Type resolution (no hardcoded Ids, so this works unchanged across scratch orgs, MiL-Dev, and MiL-Prod)

**Deferred / explicitly out of scope:**
- Launch point (Quick Action, App Page, tab, utility item) — build the flow first, wire up distribution later
- Opening share balances for Land Accounts — `Shares__c` is documented as "Do not edit directly — use Share_Transaction__c process"; this flow does not touch `Shares__c` or `Votes__c` at all. Initial share issuance is a separate, existing process.
- Editing/removing an individual row after it's been added to the pending list (staff can restart the flow if they make a mistake)
- Portal/self-service version of this flow
- Any new validation rules or automation on the Account object itself

---

## Data Model

Water Accounts and Land Accounts are **Account** records using the `Water_Only_Account` and `Land_Account` Record Types, linked to their parent Company Account via the standard **`ParentId`** field (already surfaced on the `Account-WAC Admin Layout`). No new fields or objects are required.

### Record Types used
| Record Type (DeveloperName) | Represents |
|---|---|
| `Company_Account` | The legal/business entity — the root of the hierarchy |
| `Water_Only_Account` | A water-only holding |
| `Land_Account` | A landholding |

Record Type Ids are resolved at runtime via a `Get Records` on `RecordType` (`SObjectType = 'Account'`, `DeveloperName = ...`) — never hardcoded.

### Field mapping per screen

**Company Account** (new only — existing companies are selected via lookup, no fields captured)
| Field | Required | Notes |
|---|---|---|
| `Name` | Yes | |
| `ABN__c` | No | 11-digit ABN with spaces |
| `ACN__c` | No | 9-digit ACN |
| `Phone` | No | standard field |
| `Status__c` | — | not shown; flow sets `Active` |

**Water Account** (`Water_Only_Account`)
| Field | Required | Notes |
|---|---|---|
| `Name` | Yes | |
| `LRNO__c` | Yes | 5-char alphanumeric; format + duplicate validated |
| `Water_Entitlements__c` | No | ML |
| `Water_Entitlement_Class__c` | No | picklist A/B/C |
| `Government_Entitlement__c` | No | checkbox |
| `Snowy_Advance__c` | No | |
| `Status__c` | — | not shown; flow sets `Active` |

Excluded — system/DMS/batch-managed: `Water_Allocation__c`, `Available_Water_Allocation__c`, `Temporary_Delivery_Entitlements__c`.

**Land Account** (`Land_Account`)
| Field | Required | Notes |
|---|---|---|
| `Name` | Yes | |
| `LRNO__c` | Yes | 5-char alphanumeric; format + duplicate validated |
| `Area__c` | No | hectares |
| `Delivery_Entitlements__c` | No | permanent DEs |
| `Water_Entitlements__c` | No | permanent water entitlements, ML |
| `Exemption__c` | No | picklist, defaults `None` |
| `Government_Entitlement__c` | No | checkbox |
| `Snowy_Advance__c` | No | |
| `LWMP_Capital__c` | No | currency |
| `TFWB_Per_Ha__c` | No | |
| `Status__c` | — | not shown; flow sets `Active` |

Excluded — governed by a separate process or read-only: `Shares__c`, `Votes__c` (Share_Transaction__c process), `TFWB_Limit_ML__c` (read-only formula).

---

## Flow Architecture

Single Screen Flow, three stages, fully declarative.

### Stage 1 — Company Account context
Screen: radio choice **Create New Company** / **Use Existing Company**.
- *New*: capture Name, ABN, ACN, Phone → `Create Records` (RecordTypeId = resolved `Company_Account` id, Status = `Active`) → store new Id in `var_CompanyAccountId`
- *Existing*: a lookup screen component filtered to `RecordType = Company_Account`, required selection → `var_CompanyAccountId` = selected Id

### Stage 2 — Add Water/Land accounts (loop)
Screen shown once per account to add:
- Radio: **Water Account** / **Land Account**
- Shared fields: Name, LRNO (validated)
- Fields conditionally visible based on the radio choice, per the tables above
- On Next: append an in-memory `Account` record (fields set, not yet inserted; `ParentId` and `RecordTypeId` are left unset here and applied in bulk at Stage 3) to `col_PendingAccounts` (Account record collection variable)
- Running summary (Display Text) of accounts added so far
- Decision: **Add another?** Yes → loop back to this screen / No → advance to Stage 3

Zero iterations is valid — staff can finish with just the Company Account.

### Stage 3 — Review & Confirm
- Read-only summary: Company Account details + full list of pending Water/Land accounts (or "No accounts added" if empty)
- On Confirm: set `ParentId = var_CompanyAccountId` and the resolved `RecordTypeId` on each record in `col_PendingAccounts`, then a single bulk `Create Records`
- Success screen: confirmation message, links to the new Company Account and each new Water/Land account

---

## Validation & Error Handling

- **LRNO format**: exactly 5 alphanumeric characters, checked with a screen component validation formula before Next is enabled.
- **LRNO duplicate check**: `Get Records` on `Account` where `LRNO__c` = entered value; if a match exists, block Next with an inline error — LRNO is the enterprise key linking to TitlesRegister/WEX/DMS, so duplicates would break downstream matching.
- **Existing Company lookup**: required, filtered to `RecordType = Company_Account` only.
- **Fault paths**: every `Create Records` element has a fault connector to a plain-language error screen instead of the raw Salesforce error page.
  - If the Company Account insert fails: show the error, no further stages reachable.
  - If the Stage 3 bulk insert fails after the Company Account already exists: tell staff the Company Account was created successfully and that they should re-run the flow choosing "Use Existing Company" to retry adding the Water/Land accounts — avoids creating a duplicate company on retry.

---

## Out of Scope Follow-ups (for later, not this build)

- Deciding and wiring the launch point (Quick Action on the Account list, a tab/App Page, or both)
- A path to set opening Shares for a new Land Account via `Share_Transaction__c`
- Row edit/remove within Stage 2 before final confirm
