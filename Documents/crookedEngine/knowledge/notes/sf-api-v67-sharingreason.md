# Salesforce API v67 — SharingReason fullName Change

**Wrong:** `<fullName>Delegation</fullName>`
**Correct:** `<fullName>Delegation__c</fullName>`

v67 requires one of: `__as, __b, __c, __dll, __dlm, __e, __kav, __mdt, __mg, __x`

**Apex token unchanged:** `Schema.MyObject__Share.RowCause.MyReason__c`

## Deployment
- Use MDAPI format: `sf project deploy start --metadata-dir`
- Do NOT use `--source-dir` — DX source format extracts SharingReason as a
  standalone component which fails v67 validation even via MDAPI

## To Add a New Sharing Reason
1. Build temp MDAPI package (CustomObject XML with sharingReasons inline + package.xml)
2. Deploy: `sf project deploy start --metadata-dir ./temp-mdapi`
