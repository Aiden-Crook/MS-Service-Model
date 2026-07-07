# Existing Company Search — Design Spec

**Author:** Aiden Crook
**Date:** 2026-07-07
**Status:** Approved

---

## Purpose

Replace the "Existing Company" step's plain, unfiltered dropdown (currently capped at 200 Company Accounts, no search) with a search-first flow that scales past 200 companies and lets staff find a company either by its own name or by the name of a person (Contact) who belongs to it.

---

## Scope

**In scope:**
- A search-term text field, entered before the results are shown (required by a platform constraint — see below)
- Two search modes: by Company Name, or by Contact Name
- Contact-name search resolves directly to the Contact's Account (no extra step)
- A visible hint when results may be truncated

**Deferred / explicitly out of scope:**
- Live, as-you-type narrowing on a single screen (not possible in this org — see Technical Constraint below)
- Searching by any field other than Name (e.g. ABN, phone) — future enhancement if needed
- Portal User search (confirmed out of scope — this is a Contact-name search, not a login/User search)

---

## Technical Constraint: No Same-Screen Reactivity

This org's Flow settings have `enableFlowReactiveScreens = false` (confirmed via the org's `Flow.settings-meta.xml`). This means a dynamic choice list's filter cannot reference another field on the *same* screen and re-evaluate as the user types — the filter value is only read once, when the screen renders. This is the same constraint already accounted for in the Water/Land account loop's design.

**Consequence:** the search term must be entered on one screen, then the filtered results appear on the *next* screen. This is a two-step interaction (type term → Next → pick from filtered list), not a single live-search box.

---

## Data Model

Confirmed by querying the org directly: standalone `Contact` records exist under Company Accounts via the standard `Contact.AccountId` field (e.g. Contact "John Doe" → Account "Company_Account" record type). No custom junction object is needed — this is a plain, standard Salesforce relationship.

---

## Flow Changes

### New screen: `Screen_Existing_Company_Search`
Replaces the immediate jump from "Use Existing Company" straight to the results dropdown. Fields:
- Radio: **Search by Company Name** / **Search by Contact Name** (default: Company Name)
- Text: **Search term** (required) — same field used for both modes; its value feeds whichever choice list is used next

### Two dynamic choice lists (replacing the current single one)

**`Choice_Existing_Company_By_Name`** (Account-based, existing mechanism, now filtered by search term)
- Object: `Account`
- Filters: `RecordTypeId = Company_Account` AND `Name CONTAINS {search term}`
- Display field: `Name` · Value field: `Id`
- Limit: 50, sorted by Name

**`Choice_Existing_Company_By_Contact`** (Contact-based, new)
- Object: `Contact`
- Filters: `Account.RecordType.DeveloperName = 'Company_Account'` AND `Name CONTAINS {search term}`
- Display field: `Name` · Value field: **`AccountId`** — selecting a Contact resolves directly to their Company Account's Id, no extra lookup step
- Limit: 50, sorted by Name

### Updated results screen
Shows whichever dropdown matches the mode chosen on the search screen (visibility rule on the mode radio's value), plus a static hint text always shown alongside both dropdowns: *"Showing up to 50 matches — if you don't see who you're looking for, go back and narrow your search term."*

**Simplification note:** an exact "you hit the cap, N more exist" count would require a separate counting mechanism (Flow has no native collection-size check usable in a Decision condition without an extra Loop-based counter). Given the modest complexity/value tradeoff, this spec uses an always-visible hint instead of a conditionally-triggered exact-count message. This is a deliberate scope reduction from the original "refine your search" ask — flagging it explicitly for approval rather than silently deciding it.

### Downstream, unchanged
Whichever mechanism resolves `varCompanyAccountId`, it flows into the same `Get_Company_For_Review` → `Decision_Validate_Company_Type` pair already built — the existing "not actually a Company Account" guard still applies as a safety net, now covering two entry paths (Company-name pick, Contact-name pick) instead of one.

---

## Validation & Error Handling

- Search term is required — can't proceed with a blank search on either mode.
- If a search returns zero results, the results screen simply shows an empty dropdown; existing required-field behavior blocks Next until something is selected, so the user is naturally prompted to go back and adjust their search (no separate empty-state message needed for this internal admin tool).
