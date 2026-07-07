# Murray Irrigation Workday Access Profile

**Tenant:** `murrayirrigation2` on `https://impl-services1.wd105.myworkday.com`
(NOT murrayirrigation1 — common typo in handoff docs)

**OAuth credentials:** `/Users/bds-aidenc/mulesoft Test/.env` — refresh_token grant

## Effective Access Surface (as of 2026-04-28)
**REST:** 1 endpoint — `GET /ccx/api/common/v1/murrayirrigation2/currencies`

**SOAP (66 Get_* ops work):**
- `Revenue_Management/v45.0` (30 ops): Customers, Customer_Invoices, Customer_Payments, Sales_Items
- `Resource_Management/v45.0` (13 ops): Suppliers, Supplier_Invoices, Supplier_Invoice_Lines
- `Financial_Management/v45.0` (14 ops): Workday_Companies, Payment_Terms, Supplier_Tax_Information
- Small sets in: Cash_Management, Settlement_Services, Integrations, Human_Resources, Learning
- 1,142 SOAP Get_* ops blocked (ISU domain gate, not OAuth scope)

## Most Useful Endpoints
`Revenue_Management/Get_Customers`, `Get_Customer_Invoices`,
`Resource_Management/Get_Suppliers`, `Get_Supplier_Invoices`

## Expanding Access
Ask Workday admin to add domains to the ISU's Integration System Security Group.
Do NOT change API Client scopes — most blocks are domain-level.

## SOAP Error Semantics
- "task submitted is not authorized" → ISU domain missing
- "Element not found" / "Validation error" → operation permissioned, request body shape wrong
  (often needs Request_References not just Response_Filter)
