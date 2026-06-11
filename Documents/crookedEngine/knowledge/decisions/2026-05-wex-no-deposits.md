---
date: 2026-05
title: WEX No Deposits
projects: [mil-dev]
status: active
---

# Decision: WEX Deposit Subsystem Out of Scope

## Context
The legacy WEX had a tiered deposit system as buyer collateral against unsettled buy
orders. The original rebuild scope included this. Customer reversed course 2026-05-12.

## Decision
Deposit/collateral subsystem is out of scope for the MiL WEX rebuild.

## Consequences
- Drop from data model: WEX_Deposit__c, WEX_Deposit_Allocation__c, WEX_Deposit_Transaction__c
- Remove deposit fields: WEX_Quote__c.Deposit_Required__c, WEX_Buy_Order__c.Deposit_Required__c,
  Deposit_Allocated__c, Deposit_Used__c
- DEPOSIT_MANAGEMENT_DEEP_DIVE.md in MiL-Dev project root is now obsolete — not build input
- Workday integration loses deposit-invoice and deposit-refund flows; only transaction-fee
  invoice (buyer) and proceeds payment (seller) remain
- Remove "Deposit Required" UX from all Lightning components and Experience Cloud pages
- If customer reverses: DEPOSIT_MANAGEMENT_DEEP_DIVE.md tier logic is still valid reference
