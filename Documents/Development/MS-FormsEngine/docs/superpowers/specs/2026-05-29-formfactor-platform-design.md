# Forms Platform — Product Design Spec

**Date:** 2026-05-29  
**Status:** Approved  
**Distribution:** AppSource (Power Platform marketplace)  
**Architecture option selected:** B — Power Platform Managed Solution + Azure Functions orchestration engine

---

## Overview

Evolve MS-FormsEngine into a full form orchestration platform that runs natively inside the Microsoft 365 ecosystem. The product ships as a Power Platform Managed Solution on AppSource — the same distribution model as FormFactor — but adds a stateful Azure Functions orchestration engine, Teams-native approvals, and a richer workflow runtime that FormFactor cannot match with Power Automate alone.

---

## Section 1 — Architecture

### Deployment topology

```
AppSource Managed Solution (customer's Power Platform environment)
├── PCF Control: fp_FormRenderer        ← MS-FormsEngine React renderer
├── Custom Connector: FormsPlatformConnector  ← calls ISV Azure Functions
├── Dataverse Tables (fp_*)             ← all platform data
├── Model-driven App: Forms Platform Admin
└── Security Roles: Designer / Runner / Viewer / Admin

Azure (ISV-hosted, multi-tenant)
├── Azure Functions App                 ← orchestration engine
├── Azure Service Bus                   ← trigger queue
├── Azure Storage                       ← Durable state + file attachments
├── Azure Key Vault                     ← per-tenant connector credentials
└── Azure Static Web App                ← Form Builder designer UI
```

### Data flow

1. A form is built in the designer (Static Web App) and saved to Dataverse via the Custom Connector
2. A user fills a form — rendered by the PCF control on Power Pages / Teams Tab / Canvas / Model-driven app
3. On submit, the PCF calls the Custom Connector → Azure Functions → writes `fp_formsubmission`, enqueues a Service Bus message
4. The orchestration engine picks up the message, creates a `fp_workflowinstance`, and executes nodes via Durable Functions
5. Results (emails sent, SharePoint items created, approvals requested) write back to Dataverse through the engine

### Multi-tenancy

Every API call carries the caller's M365 tenant ID (extracted from the Azure AD OAuth token). All Dataverse operations target the customer's own environment. Connector credentials are stored in Azure Key Vault under a per-tenant key prefix. No customer data crosses tenant boundaries.

---

## Section 2 — Dataverse Data Model

All tables use publisher prefix `fp_`. All ship as Managed components.

### Forms layer

| Table | Purpose |
|---|---|
| `fp_formdefinition` | Published form — JSON schema, title, owner, status (draft / active / archived) |
| `fp_formversion` | Immutable snapshot of a definition at publish time; running submissions pin a version |
| `fp_formdraft` | In-progress save state — one row per user × form assignment; stores `values_json`, `current_page_index`, `last_saved_at`, `expires_at`, status (active / abandoned / promoted) |
| `fp_formsubmission` | Completed submission — FK → formversion (schema-stable), `submitted_at`, `submitted_by`, `values_json`, status (received / processing / complete / rejected) |
| `fp_formassignment` | Task-based distribution — FK → formdefinition, `assigned_to` (user/team), `due_date`, `reminder_policy`, status (pending / in_progress / submitted / overdue) |

### Workflow layer

| Table | Purpose |
|---|---|
| `fp_workflowtemplate` | Workflow definition — node graph JSON, metadata, owner |
| `fp_workflowversion` | Immutable snapshot; running instances pin a version |
| `fp_workflownodetype` | Registry of available action types (send-email, approval, http-call, etc.) |
| `fp_workflowtrigger` | How a workflow starts — type (form_submit / schedule / webhook / manual / dataverse_event), config JSON, FK → workflowtemplate |
| `fp_workflowinstance` | One runtime run — FK → workflowversion, trigger_id, `context_json` (variable bag), status, started_at, ended_at |
| `fp_workflowvariable` | Declared variables per template — name, type, default; drives designer variable picker |
| `fp_nodeexecution` | Per-step runtime record — FK → instance + nodetype, input/output JSON, status, duration |
| `fp_executionevent` | Append-only debug log — timestamp, level, message, node_id |

### Approval layer

| Table | Purpose |
|---|---|
| `fp_approvalrequest` | One row per approval sent — FK → nodeexecution, `assigned_to`, Teams `activity_id` (for card updates), outcome (approved / rejected / timed_out), `responded_at`, `response_comment` |

### Integration layer

| Table | Purpose |
|---|---|
| `fp_connectorconfig` | One row per external integration — type (sharepoint / teams / exchange / http), `connection_reference_name`, display name, status |
| `fp_scheduledtrigger` | Cron jobs — FK → workflowtrigger, `cron_expression`, `next_run_at`, `last_run_at`, `last_run_status` |

### Platform / admin layer

| Table | Purpose |
|---|---|
| `fp_tenantconfig` | Per-customer settings — engine endpoint, license tier, feature flags JSON, notification defaults |
| `fp_userrole` | Designer / Runner / Viewer / Admin — FK → AAD user/group, scope (global or per-workflow) |
| `fp_auditlog` | Immutable write-only log — actor, action, target_table, target_id, before/after JSON, timestamp |

---

## Section 3 — Azure Functions Orchestration Engine

### Runtime flow

```
Trigger → Service Bus → Starter Function → Durable Orchestrator → Activity Functions
                                                    ↕
                                            Dataverse (state)
                                            Key Vault (credentials)
                                            Graph API (M365 actions)
```

1. Trigger fires (form submit / schedule / webhook / Dataverse event)
2. Message written to Service Bus: `{ tenantId, workflowTemplateId, triggerPayload }`
3. **Starter Function** dequeues, reads pinned `fp_workflowversion`, creates `fp_workflowinstance`, starts Durable orchestration
4. **Orchestrator** reads node graph, fans out to Activity Functions per step
5. Each **Activity Function** executes one node type and writes back to `fp_nodeexecution`
6. **Approval nodes** use Durable external events: activity sends Teams Adaptive Card → orchestrator suspends (`WaitForExternalEvent`) → Teams bot webhook resumes on user response
7. On completion, orchestrator sets `fp_workflowinstance.status = complete`

### Built-in activity functions (v1)

| Function | Action |
|---|---|
| `SendEmailActivity` | Graph API → Exchange |
| `SendTeamsMessageActivity` | Post to channel or 1:1 chat |
| `SendTeamsApprovalActivity` | Adaptive Card with Approve/Reject; updates card on response |
| `CreateSharePointItemActivity` | Graph API → SharePoint List |
| `HttpCallActivity` | Generic outbound REST/webhook |
| `DataverseWriteActivity` | Create/update record in customer Dataverse |
| `ConditionActivity` | Evaluate expression against context JSON, return branch key |
| `DelayActivity` | Durable timer — "wait N days then continue" |

### Error handling

- Activity failures retry with exponential backoff (configurable per node in template JSON)
- After max retries: node → `failed`, instance → `suspended`, full context written to `fp_executionevent`
- Designer can inspect, patch config, and resume from the failed node via admin UI
- Unparseable / unknown-tenant messages go to Service Bus dead-letter queue → ops alert

---

## Section 4 — M365 Integration Layer

### Teams

- **Approvals**: Adaptive Cards via Teams Bot Framework. Card carries form summary + Approve/Reject buttons + deep link. Bot webhook hits Azure Function on response, raises Durable external event, updates card to show outcome.
- **Notifications**: Workflow status messages via Graph API (`/teams/{id}/channels/{id}/messages`)
- **Tab app**: Form Builder and submission history pinned as a Teams Tab

### SharePoint

- File attachments stored in per-form SharePoint document library (Graph API upload; URL written to `fp_formsubmission`)
- `CreateSharePointItemActivity` writes List items directly
- Forms embeddable on SharePoint pages via SPFx web part hosting the PCF renderer

### Power Pages

Primary public-facing surface. Custom Connector called on submit. Form rendered by MS-FormsEngine (PCF or Liquid iframe for anonymous/external users without M365 accounts).

### Outlook / Exchange

- Rich HTML email notifications via Graph API (`/me/sendMail`)
- Actionable Messages (Sprint 3): approve/reject from email without opening Teams

### Power Automate

- **Inbound**: Power Automate flows call the Custom Connector to trigger workflows or submit forms programmatically
- **Outbound**: `HttpCallActivity` calls a Power Automate HTTP trigger, letting customers chain into existing flows

### Azure AD permissions

Requested once at install time via the Power Platform connector consent screen:

| Permission | Used for |
|---|---|
| `User.Read` | Resolve assignee identities |
| `Mail.Send` | Email notifications |
| `ChannelMessage.Send` | Teams messages |
| `Files.ReadWrite.All` | SharePoint file storage |
| `TeamsActivity.Send` | Approval card delivery |

A service principal (app-only) handles background operations (scheduled triggers, resume-from-suspension).

---

## Section 5 — PCF Packaging & AppSource Solution Structure

### The PCF control: fp_FormRenderer

MS-FormsEngine compiles to a single PCF control. The existing React + Fluent UI bundle wraps in a PCF manifest.

**Input properties:**

| Property | Type | Purpose |
|---|---|---|
| `formDefinitionId` | Text | Which form to load |
| `submissionId` | Text | Pre-fill from existing draft or submission |
| `theme` | Text (JSON) | Override design tokens from host app |

**Output event:** `OnSubmit` — carries submission ID so host app can navigate or refresh.

The PCF calls the Custom Connector for all data access. No direct Dataverse access from the control, keeping it portable across all host surfaces.

### Managed Solution manifest

```
FormsPlatform_1_0_0_0.zip
├── Dataverse Tables          all fp_* tables listed in Section 2
├── PCF Control               fp_FormRenderer
├── Custom Connector          FormsPlatformConnector → ISV Azure Functions URL
├── Connection Reference      FormsPlatformConnection
├── Environment Variables     fp_EngineBaseUrl, fp_TenantId, fp_LicenseTier
├── Model-driven App          Forms Platform Admin
├── Security Roles            FP Designer / FP Runner / FP Viewer / FP Admin
└── Solution Publisher        Prefix: fp
```

All components ship as **Managed** — customers cannot edit them. Customisation happens via environment variables and theme JSON only.

### AppSource install flow

1. Customer clicks "Get it now" on AppSource listing
2. Redirected to Power Platform admin center → environment picker
3. Managed Solution installs (tables, roles, connector, PCF in one operation)
4. Post-install wizard (Canvas App page inside the solution):
   - Authenticate Custom Connector (OAuth consent)
   - Confirm `fp_EngineBaseUrl` environment variable (pre-filled)
   - Assign security roles to users/groups
5. Form Builder is live; PCF available in all apps in that environment

### Upgrades

Pushed through AppSource. Table schema migrations run as part of the solution upgrade with no customer intervention. Managed components update automatically on next admin sync.

### License tiers (enforced by engine API, stored in fp_tenantconfig)

| Tier | Forms | Submissions/month |
|---|---|---|
| Trial | 3 active | 100 |
| Standard | 50 | 10,000 |
| Enterprise | Unlimited | Unlimited + SLA |

---

## Sprint Roadmap (indicative)

| Sprint | Deliverable |
|---|---|
| 1 | Dataverse tables, Custom Connector skeleton, PCF control wrapping MS-FormsEngine, basic form submit → Service Bus |
| 2 | Durable Functions orchestrator, SendEmail + SendTeamsMessage + Condition + Delay activities, Admin MDA |
| 3 | Teams Adaptive Card approvals (SendTeamsApprovalActivity + bot webhook), fp_approvalrequest lifecycle |
| 4 | SharePoint file attachments, CreateSharePointItemActivity, SPFx web part |
| 5 | Form Builder designer UI (visual node editor), scheduled triggers, fp_formdraft auto-save |
| 6 | AppSource packaging, post-install wizard, license enforcement, AppSource submission |

---

## Open Questions

- Bot Framework hosting: register a dedicated Teams bot app or use Copilot Studio as the bot surface?
- Form Builder designer: build a custom React node editor (e.g. React Flow) or embed Power Automate's designer via iframe for the workflow half?
- Anonymous form fills (Power Pages external users): auth model for submitting without an M365 account — guest token or anonymous endpoint with CAPTCHA?
