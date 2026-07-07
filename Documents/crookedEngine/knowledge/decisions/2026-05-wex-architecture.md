---
date: 2026-05
title: WEX Architecture Direction
projects: [mil-dev]
status: active
---

# Decision: WEX Target Architecture

## Context
The WEX Salesforce rebuild docs were written for a replica-of-TR model with Pronto as ERP.
Both assumptions were wrong. Confirmed direction 2026-05-12.

## Decision
- **Salesforce = System of Record** for WEX trading data AND TitlesRegister data
- **TitlesRegister rebuilt inside Salesforce** — TR schema becomes SF custom objects
  (allocation accounts, entitlements, encumbrances, authorisation register, delegations,
  customer register, landholdings, titles, dealings, members)
- **DMS stays external** — authoritative water balance ledger; integrated for balance
  reads and allocation transfers
- **Workday replaces Pronto** — see decisions/2026-05-workday-erp.md
- **MuleSoft = integration middleware** between Salesforce and both DMS and Workday

## Consequences
- TR sync flows (AllocationsSync_Scheduled, SuspensionsSync_Batch, DelegationsSync_Batch),
  TitlesRegisterValidator Apex callout, reconciliation jobs — all obsolete
- No upstream TR to sync from. TR objects in SF are authoritative, not cached.
- Fields like Last_Synced__c, Sync_Status__c lose their meaning — suspension is native state
- DMS integration design (balance read on order placement, dmsTransfer() on settlement,
  async polling) is still valid — DMS is the one unchanged external system
- Expand TR data model: Landholdings, Entitlements, Members, Customers, Delivery, General
