---
date: 2026-05
title: Workday Replaces Pronto ERP
projects: [mil-dev]
status: active
---

# Decision: Workday Replaces Pronto ERP

## Context
Murray Irrigation is decommissioning Pronto ERP. The WEX Salesforce rebuild and
TitlesRegister rebuild reference Pronto throughout (SalesOrderInsertSalesOrders,
CrePostNewSupplierParkedInvoice, dqn-pron01.murrayirrigation.com.au). These are stale.

## Decision
Workday Financials replaces Pronto. MuleSoft is the integration middleware between
Salesforce and Workday — Apex named credentials point at MuleSoft, never directly
at Workday. Confirmed 2026-05-12.

## Consequences
- All Pronto references in SALESFORCE_REBUILD_REQUIREMENTS.md, SALESFORCE_API_MAPPING.md,
  SALESFORCE_INTEGRATION_ARCHITECTURE.md are stale. Substitute Workday via MuleSoft.
- Pronto → Workday mapping for WEX flows:
  - Buyer invoice: SalesOrderInsertSalesOrders → Workday Customer Invoice (Revenue Management)
  - Seller credit: CrePostNewSupplierParkedInvoice → Workday Supplier Invoice / Settlement Run
  - Customer lookup: CusGetCustomers → Workday Get_Customers SOAP op
  - Supplier lookup: CreGetSuppliers → Workday Get_Suppliers SOAP op
- Integration topology: Salesforce ↔ MuleSoft ↔ Workday. MuleSoft owns retry, format
  translation, and rate limiting.
- Pronto invoice numbers on WEX_Transaction__c should be repurposed to Workday document IDs.
- Workday tenant: murrayirrigation2 on impl-services1.wd105.myworkday.com
