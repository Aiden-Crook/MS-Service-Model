# Knowledge Index — crookedEngine OS
Last updated: 2026-06-11

## Decisions (ADRs)
| Date | Title | Summary | Projects |
|------|-------|---------|----------|
| 2026-05 | [Workday replaces Pronto](decisions/2026-05-workday-erp.md) | ERP migration; MuleSoft middleware between SF↔WD; Pronto docs stale | mil-dev |
| 2026-05 | [WEX no deposits](decisions/2026-05-wex-no-deposits.md) | Deposit subsystem out of scope; drop WEX_Deposit* objects | mil-dev |
| 2026-05 | [WEX architecture direction](decisions/2026-05-wex-architecture.md) | SF = SOR for WEX + TR; DMS stays external; MuleSoft in the middle | mil-dev |

## Notes
| Topic | Summary | File |
|-------|---------|------|
| Workday REST URL shape | `{host}/ccx/api/{apiName}/v{N}/{tenant}/{resource}` — NOT `.../v1/{tenant}/{apiName}/...` | [notes/workday-rest-url.md](notes/workday-rest-url.md) |
| Murray Irrigation Workday | tenant=murrayirrigation2; 66 SOAP ops (Revenue/Resource/Financial Mgmt); 1 REST | [notes/murrayirrigation-workday.md](notes/murrayirrigation-workday.md) |
| MiL Salesforce orgs | MiL-Prod=Dev Hub+prod; MiL-Dev=sandbox; scratch orgs from MiL-Prod | [notes/mil-sf-orgs.md](notes/mil-sf-orgs.md) |
| SF API v67 SharingReason | Must use `Delegation__c` (with `__c`) in XML; deploy via MDAPI not --source-dir | [notes/sf-api-v67-sharingreason.md](notes/sf-api-v67-sharingreason.md) |

## Transcripts
| Date | Project | Topic | File |
|------|---------|-------|------|
| 2026-06-11 | crookedEngine | OS architecture design session | [transcripts/2026-06-11-crookedengine-os-design.md](transcripts/2026-06-11-crookedengine-os-design.md) |
