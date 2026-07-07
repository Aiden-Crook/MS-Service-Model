# crookedEngine OS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaffold the crookedEngine Pure Markdown OS — three layers (core, knowledge, projects), CLAUDE.md routing tree, migrated knowledge from auto-memory, and three registered projects wired to the OS.

**Architecture:** Registry model — crookedEngine is the OS root, projects stay where they are on disk. Each project's CLAUDE.md imports OS layers by absolute path. The knowledge INDEX.md (≤150 lines) is always loaded; full files are read on demand.

**Tech Stack:** Markdown files, shell hooks, Claude Code CLAUDE.md conventions, git.

---

## File Map

**Create in crookedEngine/:**
```
CLAUDE.md
.gitignore
core/skills/INDEX.md
core/automations/INDEX.md
core/automations/hooks/session-start.sh
core/automations/hooks/pre-commit.sh
core/routines/INDEX.md
core/routines/daily-standup.md
core/routines/sprint-review.md
core/routines/code-review.md
knowledge/INDEX.md
knowledge/decisions/2026-05-workday-erp.md
knowledge/decisions/2026-05-wex-no-deposits.md
knowledge/decisions/2026-05-wex-architecture.md
knowledge/notes/workday-rest-url.md
knowledge/notes/murrayirrigation-workday.md
knowledge/notes/mil-sf-orgs.md
knowledge/notes/sf-api-v67-sharingreason.md
knowledge/transcripts/2026-06-11-crookedengine-os-design.md
registry/INDEX.md
registry/mil-dev.md
registry/aiproduct.md
registry/ms-formsengine.md
```

**Create in projects (new files):**
```
~/Documents/Development/MiL-Dev/CLAUDE.md
~/Documents/Development/AIproduct-demo/CLAUDE.md
~/Documents/Development/MS-FormsEngine/CLAUDE.md
```

---

## Task 1: Bootstrap — .gitignore and OS CLAUDE.md

**Files:**
- Create: `crookedEngine/.gitignore`
- Create: `crookedEngine/CLAUDE.md`

- [ ] **Step 1: Verify clean start**

```bash
ls /Users/bds-aidenc/Documents/crookedEngine/
```

Expected: Only `docs/` and `.superpowers/` (from brainstorm session). No CLAUDE.md yet.

- [ ] **Step 2: Create .gitignore**

Create `/Users/bds-aidenc/Documents/crookedEngine/.gitignore` with content:

```
.superpowers/
*.log
.DS_Store
```

- [ ] **Step 3: Create OS CLAUDE.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/CLAUDE.md`:

```markdown
# crookedEngine OS

You are operating inside the crookedEngine AI OS.
This is shared infrastructure — not a project.

## Layers
- **Layer 1 — Core**: skills, automations, routines
  → core/skills/INDEX.md
  → core/routines/INDEX.md
  → core/automations/INDEX.md

- **Layer 2 — Knowledge**: decisions, notes, transcripts
  → knowledge/INDEX.md

- **Layer 3 — Projects**: registered external projects
  → registry/INDEX.md

## Rules (OS context)
- You MAY read and write all layers
- When updating knowledge/, always update knowledge/INDEX.md to match
- New decisions → knowledge/decisions/YYYY-MM-DD-kebab-title.md
- New notes → knowledge/notes/kebab-topic.md
- New skills → core/skills/[name].md then update core/skills/INDEX.md
- New routines → core/routines/[name].md then update core/routines/INDEX.md
- Never reference a project's internal files from here

## Routines
To run a routine: tell me the routine name.
All routines live in core/routines/ — read the full file before running.

## Knowledge
knowledge/INDEX.md is the entry point. Keep it ≤150 lines.
Read the full file for any entry the user asks about.
```

- [ ] **Step 4: Verify**

```bash
ls /Users/bds-aidenc/Documents/crookedEngine/
```

Expected: `CLAUDE.md  .gitignore  docs/  .superpowers/`

- [ ] **Step 5: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add CLAUDE.md .gitignore && git commit -m "feat(os): bootstrap OS CLAUDE.md and .gitignore"
```

---

## Task 2: Layer 1 — Core Skeleton (indexes + hooks)

**Files:**
- Create: `core/skills/INDEX.md`
- Create: `core/automations/INDEX.md`
- Create: `core/automations/hooks/session-start.sh`
- Create: `core/automations/hooks/pre-commit.sh`
- Create: `core/routines/INDEX.md`

- [ ] **Step 1: Create core/skills/INDEX.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/skills/INDEX.md`:

```markdown
# Skills Index — crookedEngine OS

Reusable prompt templates. Read the full file for any skill before invoking.

| Skill | Description | File |
|-------|-------------|------|
| code-review | Structured code review checklist | [code-review.md](code-review.md) |

## Adding a skill
1. Create `core/skills/[name].md` with the prompt template
2. Add a row to this table
3. Commit
```

- [ ] **Step 2: Create core/automations/INDEX.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/automations/INDEX.md`:

```markdown
# Automations Index — crookedEngine OS

Event-driven hooks wired into Claude Code's hook system via each project's
`.claude/settings.json`.

| Hook | Trigger | Description |
|------|---------|-------------|
| session-start.sh | Claude Code session start | Announce active project, load context reminder |
| pre-commit.sh | git commit (pre-commit) | Remind to update knowledge if decisions were made |

## Wiring a hook to a project
In the project's `.claude/settings.json`:
```json
{
  "hooks": {
    "PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "~/Documents/crookedEngine/core/automations/hooks/pre-commit.sh"}]}],
    "SessionStart": [{"hooks": [{"type": "command", "command": "~/Documents/crookedEngine/core/automations/hooks/session-start.sh"}]}]
  }
}
```
```

- [ ] **Step 3: Create session-start.sh**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/session-start.sh`:

```bash
#!/usr/bin/env bash
# Runs at Claude Code session start. Prints OS context reminder.
PROJECT_DIR="$(pwd)"
PROJECT_NAME="$(basename "$PROJECT_DIR")"

echo ""
echo "=== crookedEngine OS ==="
echo "Project: $PROJECT_NAME"
echo "Knowledge index: ~/Documents/crookedEngine/knowledge/INDEX.md"
echo "Skills:          ~/Documents/crookedEngine/core/skills/INDEX.md"
echo "Routines:        ~/Documents/crookedEngine/core/routines/INDEX.md"
echo "========================"
echo ""
```

- [ ] **Step 4: Create pre-commit.sh**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/pre-commit.sh`:

```bash
#!/usr/bin/env bash
# Runs before git commit. Reminds Claude to record decisions in knowledge layer.
echo ""
echo "[crookedEngine] Pre-commit: if any architectural decisions were made this session,"
echo "  record them in ~/Documents/crookedEngine/knowledge/decisions/ and update INDEX.md"
echo ""
```

- [ ] **Step 5: Make hooks executable**

```bash
chmod +x /Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/session-start.sh
chmod +x /Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/pre-commit.sh
```

- [ ] **Step 6: Check hook syntax**

```bash
bash -n /Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/session-start.sh && echo "OK"
bash -n /Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/pre-commit.sh && echo "OK"
```

Expected: `OK` for both.

- [ ] **Step 7: Create core/routines/INDEX.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/routines/INDEX.md`:

```markdown
# Routines Index — crookedEngine OS

Named prompt patterns. To run a routine: tell Claude the routine name.
Claude reads the full file and follows it.

| Routine | Description | File |
|---------|-------------|------|
| daily-standup | Morning context load — what's active, what's blocked | [daily-standup.md](daily-standup.md) |
| sprint-review | End-of-sprint summary — decisions, completed work, next focus | [sprint-review.md](sprint-review.md) |
| code-review | Structured review of changed files before PR | [code-review.md](code-review.md) |

## Adding a routine
1. Create `core/routines/[name].md` with the prompt instructions
2. Add a row to this table
3. Commit
```

- [ ] **Step 8: Verify structure**

```bash
find /Users/bds-aidenc/Documents/crookedEngine/core -type f | sort
```

Expected:
```
.../core/automations/INDEX.md
.../core/automations/hooks/pre-commit.sh
.../core/automations/hooks/session-start.sh
.../core/routines/INDEX.md
.../core/skills/INDEX.md
```

- [ ] **Step 9: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add core/ && git commit -m "feat(core): scaffold Layer 1 — skills, automations, routines indexes and hooks"
```

---

## Task 3: Layer 1 — Routines Content

**Files:**
- Create: `core/routines/daily-standup.md`
- Create: `core/routines/sprint-review.md`
- Create: `core/routines/code-review.md`

- [ ] **Step 1: Create daily-standup.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/routines/daily-standup.md`:

```markdown
# Routine: Daily Standup

## Purpose
Morning context load. Surface what's active, what's blocked, what to focus on today.

## Steps
1. Read knowledge/INDEX.md — note any decisions relevant to today's work
2. Ask: "Which project are we working in today?"
3. Read that project's CLAUDE.md for current context
4. Ask: "What's the top priority for today?"
5. Ask: "Is anything blocked?"
6. Summarise: project, priority, blockers (if any), and one sentence on the plan
7. Ask: "Ready to start?"
```

- [ ] **Step 2: Create sprint-review.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/routines/sprint-review.md`:

```markdown
# Routine: Sprint Review

## Purpose
End-of-sprint summary. Capture what was completed, decisions made, and next focus.

## Steps
1. Ask: "Which project are we reviewing?"
2. Ask: "What was completed this sprint?"
3. Ask: "What decisions were made?" — for each, offer to write an ADR to knowledge/decisions/
4. Ask: "What's the next sprint focus?"
5. Ask: "Are there any open questions or blockers for next sprint?"
6. Write a transcript to knowledge/transcripts/YYYY-MM-DD-[project]-sprint-review.md
7. Update knowledge/INDEX.md with the new transcript entry
8. Commit: `git commit -m "chore(knowledge): sprint review transcript [project] YYYY-MM-DD"`
```

- [ ] **Step 3: Create code-review.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/core/routines/code-review.md`:

```markdown
# Routine: Code Review

## Purpose
Structured review of changed files before raising a PR.

## Steps
1. Run `git diff main...HEAD --stat` to list changed files
2. For each changed file:
   a. Read the file
   b. Check: does it follow existing patterns in the codebase?
   c. Check: any security concerns (injection, secrets, overly broad permissions)?
   d. Check: is the logic correct and complete?
   e. Check: obvious missing tests?
3. Summarise: files reviewed, issues found (critical / minor), recommendation (approve / needs changes)
4. If issues found: list them with file + line reference
```

- [ ] **Step 4: Verify**

```bash
find /Users/bds-aidenc/Documents/crookedEngine/core/routines -type f | sort
```

Expected: `INDEX.md`, `code-review.md`, `daily-standup.md`, `sprint-review.md`

- [ ] **Step 5: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add core/routines/ && git commit -m "feat(routines): add daily-standup, sprint-review, code-review routines"
```

---

## Task 4: Layer 2 — Knowledge INDEX.md + Decisions

**Files:**
- Create: `knowledge/INDEX.md`
- Create: `knowledge/decisions/2026-05-workday-erp.md`
- Create: `knowledge/decisions/2026-05-wex-no-deposits.md`
- Create: `knowledge/decisions/2026-05-wex-architecture.md`

- [ ] **Step 1: Create knowledge/INDEX.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/INDEX.md`:

```markdown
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
```

- [ ] **Step 2: Verify INDEX line count**

```bash
wc -l /Users/bds-aidenc/Documents/crookedEngine/knowledge/INDEX.md
```

Expected: ≤ 150 lines.

- [ ] **Step 3: Create decisions/2026-05-workday-erp.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/decisions/2026-05-workday-erp.md`:

```markdown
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
```

- [ ] **Step 4: Create decisions/2026-05-wex-no-deposits.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/decisions/2026-05-wex-no-deposits.md`:

```markdown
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
```

- [ ] **Step 5: Create decisions/2026-05-wex-architecture.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/decisions/2026-05-wex-architecture.md`:

```markdown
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
```

- [ ] **Step 6: Verify decisions**

```bash
find /Users/bds-aidenc/Documents/crookedEngine/knowledge/decisions -type f | sort
```

Expected: 3 files.

- [ ] **Step 7: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add knowledge/ && git commit -m "feat(knowledge): add INDEX.md and 3 MiL ADRs migrated from auto-memory"
```

---

## Task 5: Layer 2 — Notes (Migrated)

**Files:**
- Create: `knowledge/notes/workday-rest-url.md`
- Create: `knowledge/notes/murrayirrigation-workday.md`
- Create: `knowledge/notes/mil-sf-orgs.md`
- Create: `knowledge/notes/sf-api-v67-sharingreason.md`

- [ ] **Step 1: Create notes/workday-rest-url.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/notes/workday-rest-url.md`:

```markdown
# Workday REST API URL Shape

Correct pattern:
```
{host}/ccx/api/{apiName}/v{majorVersion}/{tenant}/{resource}
```

**NOT** `{host}/ccx/api/v1/{tenant}/{apiName}/...` — returns
`{"error": "not found: {apiName}", "code": "S21"}`.

OAuth token endpoint (separate shape):
```
{host}/ccx/oauth2/{tenant}/token
```

## Status Code Semantics
- `403` (code S22) → URL exists, OAuth client missing scope
- `400 Invalid request` → scope present, ISU security group missing domain
- `404` (code S21) → module/resource not enabled on tenant
- `404 Not found` (no S21) → module enabled, sub-resource not exposed

## Known apiNames
`common`, `staffing`, `customerAccounts`, `supplierAccounts`, `generalLedger`,
`financialAccounting`, `cashManagement`, `expenses`, `budgets`, `projectBilling`,
`revenue`, `taxes`, `benefits`, `compensation`, `payroll`, `recruiting`, `learning`,
`timeTracking`, `absenceManagement`, `talent`, `performanceEnablement`,
`reporting`, `settings`, `privacy`, `integration`
```

- [ ] **Step 2: Create notes/murrayirrigation-workday.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/notes/murrayirrigation-workday.md`:

```markdown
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
```

- [ ] **Step 3: Create notes/mil-sf-orgs.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/notes/mil-sf-orgs.md`:

```markdown
# Murray Irrigation Salesforce Org Topology

Repo: `~/Documents/Development/MiL-Dev`

| Alias | Role | Username | Org ID |
|-------|------|----------|--------|
| MiL-Prod | Production + Dev Hub | support_mil@bd-s.com.au | 00DQE000009lgOX2AY |
| MiL-Dev | Dev sandbox (final deploys only) | aidenc@bd-s.com.au.murraydev | 00D9p00000C6tkxEAB |
| WEX-Build | Active scratch org | — (alias) | — |

## Workflow
1. All active development → scratch orgs only
2. Build/validate in scratch → retrieve metadata to `force-app/`
3. Deploy to MiL-Dev as final validation step only

## sf Command Defaults
Default target org: `WEX-Build`. Never push/deploy directly to MiL-Dev during development.
SFDX: `force-app` default dir, scratch def at `config/project-scratch-def.json`, Dev Hub = MiL-Prod.
```

- [ ] **Step 4: Create notes/sf-api-v67-sharingreason.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/notes/sf-api-v67-sharingreason.md`:

```markdown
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
```

- [ ] **Step 5: Verify notes**

```bash
find /Users/bds-aidenc/Documents/crookedEngine/knowledge/notes -type f | sort
```

Expected: 4 files.

- [ ] **Step 6: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add knowledge/notes/ && git commit -m "feat(knowledge): add 4 notes migrated from auto-memory"
```

---

## Task 6: Layer 2 — Session Transcript

**Files:**
- Create: `knowledge/transcripts/2026-06-11-crookedengine-os-design.md`

- [ ] **Step 1: Create transcript**

Create `/Users/bds-aidenc/Documents/crookedEngine/knowledge/transcripts/2026-06-11-crookedengine-os-design.md`:

```markdown
---
date: 2026-06-11
project: crookedEngine
topic: OS architecture design
---

# Session: crookedEngine OS Architecture Design

## Key Decisions Made
- Registry model: projects stay in place; crookedEngine is a standalone OS repo
- Knowledge access: always-on INDEX.md (≤150 lines); full files read on demand
- Layer 1 split: Automations = hooks; Routines = named prompt patterns
- Approach: Pure Markdown OS (v1) — no CLI; add bin/ce harness in v2 at 5+ projects
- Project isolation: convention-based via CLAUDE.md rules

## Open Questions
- None

## Next Steps
- Scaffold all directories and files per implementation plan
- Migrate auto-memory to knowledge layer
- Wire MiL-Dev, AIproduct-demo, MS-FormsEngine to OS
```

- [ ] **Step 2: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add knowledge/transcripts/ && git commit -m "feat(knowledge): add OS design session transcript"
```

---

## Task 7: Registry — INDEX and Project Cards

**Files:**
- Create: `registry/INDEX.md`
- Create: `registry/mil-dev.md`
- Create: `registry/aiproduct.md`
- Create: `registry/ms-formsengine.md`

- [ ] **Step 1: Create registry/INDEX.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/registry/INDEX.md`:

```markdown
# Project Registry — crookedEngine OS

| Name | Path | Status | Stack |
|------|------|--------|-------|
| mil-dev | ~/Documents/Development/MiL-Dev | active | Salesforce, MuleSoft, Workday |
| aiproduct | ~/Documents/Development/AIproduct-demo | active | Node.js, TypeScript, API |
| ms-formsengine | ~/Documents/Development/MS-FormsEngine | active | TypeScript, PCF, Dynamics 365 |

## Adding a project
1. Add a row to this table
2. Create `registry/[project-name].md` with the project card
3. Add the OS Layer block to the project's CLAUDE.md
4. Commit
```

- [ ] **Step 2: Create registry/mil-dev.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/registry/mil-dev.md`:

```markdown
# Project: mil-dev

**Path:** ~/Documents/Development/MiL-Dev
**Status:** active
**Stack:** Salesforce (SFDX), MuleSoft, Workday

## Description
Murray Irrigation Limited — WEX and TitlesRegister rebuild in Salesforce.
SF = SOR for WEX + TR. DMS stays external. Workday replaces Pronto via MuleSoft.

## Orgs
- Dev Hub: MiL-Prod (support_mil@bd-s.com.au)
- Dev sandbox: MiL-Dev (aidenc@bd-s.com.au.murraydev) — final deploys only
- Active scratch org: WEX-Build

## Related Knowledge
- decisions/2026-05-workday-erp.md
- decisions/2026-05-wex-no-deposits.md
- decisions/2026-05-wex-architecture.md
- notes/mil-sf-orgs.md
- notes/murrayirrigation-workday.md
- notes/sf-api-v67-sharingreason.md
```

- [ ] **Step 3: Create registry/aiproduct.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/registry/aiproduct.md`:

```markdown
# Project: aiproduct

**Path:** ~/Documents/Development/AIproduct-demo
**Status:** active
**Stack:** Node.js, TypeScript, monorepo (apps/api)

## Description
AI product demo application. Set ASPOSE_RENDER_SERVICE_URL env var to enable
Aspose rendering in the API.

## Related Knowledge
- Add entries here as decisions and notes accumulate
```

- [ ] **Step 4: Create registry/ms-formsengine.md**

Create `/Users/bds-aidenc/Documents/crookedEngine/registry/ms-formsengine.md`:

```markdown
# Project: ms-formsengine

**Path:** ~/Documents/Development/MS-FormsEngine
**Status:** active
**Stack:** TypeScript, PCF (PowerApps Component Framework), Dynamics 365

## Description
PCF controls for FormBuilderControl, FormRendererControl, WorkflowBuilderControl.
Deployed as a Dynamics 365 solution. Bundles copied via scripts/copy-pcf-bundles.mjs.

## Related Knowledge
- Add entries here as decisions and notes accumulate
```

- [ ] **Step 5: Verify registry**

```bash
find /Users/bds-aidenc/Documents/crookedEngine/registry -type f | sort
```

Expected: `INDEX.md`, `aiproduct.md`, `mil-dev.md`, `ms-formsengine.md`

- [ ] **Step 6: Commit**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git add registry/ && git commit -m "feat(registry): add INDEX and project cards for mil-dev, aiproduct, ms-formsengine"
```

---

## Task 8: Wire Projects — Create CLAUDE.md for Each Project

**Files:**
- Create: `~/Documents/Development/MiL-Dev/CLAUDE.md`
- Create: `~/Documents/Development/AIproduct-demo/CLAUDE.md`
- Create: `~/Documents/Development/MS-FormsEngine/CLAUDE.md`

- [ ] **Step 1: Create MiL-Dev/CLAUDE.md**

Create `/Users/bds-aidenc/Documents/Development/MiL-Dev/CLAUDE.md`:

```markdown
# Project: MiL-Dev — Murray Irrigation WEX + TitlesRegister

## OS Layers (read-only references)
Skills:     ~/Documents/crookedEngine/core/skills/INDEX.md
Routines:   ~/Documents/crookedEngine/core/routines/INDEX.md
Knowledge:  ~/Documents/crookedEngine/knowledge/INDEX.md

## Project Isolation Rules
- Only read/write paths within THIS project directory (~/Documents/Development/MiL-Dev/)
- Do NOT reference other project directories
- To record a cross-project decision or note: tell me, I will write it to crookedEngine/knowledge/
- To add a shared skill or routine: tell me, I will write it to crookedEngine/core/

## Project Context
- **Org:** Murray Irrigation Limited (MiL)
- **Stack:** Salesforce SFDX, MuleSoft, Workday
- **Active scratch org:** WEX-Build (spun from MiL-Prod Dev Hub)
- **Dev sandbox:** MiL-Dev — final deploys only, never develop directly here
- **Architecture:** SF = SOR for WEX + TitlesRegister; DMS external for water balances;
  Workday replaces Pronto; MuleSoft sits between SF and both DMS and Workday
- **Deposits:** Out of scope — drop all WEX_Deposit* objects and fields
- **Key decisions:** See crookedEngine/knowledge/decisions/

## Salesforce CLI
Default target org: `WEX-Build`. SFDX project dir: `force-app/`.
Scratch def: `config/project-scratch-def.json`. Dev Hub = MiL-Prod.
Never deploy directly to MiL-Dev during active development.
```

- [ ] **Step 2: Create AIproduct-demo/CLAUDE.md**

Create `/Users/bds-aidenc/Documents/Development/AIproduct-demo/CLAUDE.md`:

```markdown
# Project: AIproduct-demo

## OS Layers (read-only references)
Skills:     ~/Documents/crookedEngine/core/skills/INDEX.md
Routines:   ~/Documents/crookedEngine/core/routines/INDEX.md
Knowledge:  ~/Documents/crookedEngine/knowledge/INDEX.md

## Project Isolation Rules
- Only read/write paths within THIS project directory (~/Documents/Development/AIproduct-demo/)
- Do NOT reference other project directories
- To record a cross-project decision or note: tell me, I will write it to crookedEngine/knowledge/
- To add a shared skill or routine: tell me, I will write it to crookedEngine/core/

## Project Context
- **Stack:** Node.js, TypeScript, monorepo (apps/api)
- **Render service:** Set ASPOSE_RENDER_SERVICE_URL env var to enable Aspose rendering
```

- [ ] **Step 3: Create MS-FormsEngine/CLAUDE.md**

Create `/Users/bds-aidenc/Documents/Development/MS-FormsEngine/CLAUDE.md`:

```markdown
# Project: MS-FormsEngine

## OS Layers (read-only references)
Skills:     ~/Documents/crookedEngine/core/skills/INDEX.md
Routines:   ~/Documents/crookedEngine/core/routines/INDEX.md
Knowledge:  ~/Documents/crookedEngine/knowledge/INDEX.md

## Project Isolation Rules
- Only read/write paths within THIS project directory (~/Documents/Development/MS-FormsEngine/)
- Do NOT reference other project directories
- To record a cross-project decision or note: tell me, I will write it to crookedEngine/knowledge/
- To add a shared skill or routine: tell me, I will write it to crookedEngine/core/

## Project Context
- **Stack:** TypeScript, PCF (PowerApps Component Framework), Dynamics 365
- **Controls:** FormBuilderControl, FormRendererControl, WorkflowBuilderControl
- **Deploy:** PCF bundles copied to solution via scripts/copy-pcf-bundles.mjs
```

- [ ] **Step 4: Verify all three CLAUDE.md files exist**

```bash
ls ~/Documents/Development/MiL-Dev/CLAUDE.md \
   ~/Documents/Development/AIproduct-demo/CLAUDE.md \
   ~/Documents/Development/MS-FormsEngine/CLAUDE.md
```

Expected: all three paths listed, no errors.

- [ ] **Step 5: Commit in each project repo**

```bash
cd ~/Documents/Development/MiL-Dev && git add CLAUDE.md && git commit -m "chore: wire project to crookedEngine OS layers"
cd ~/Documents/Development/AIproduct-demo && git add CLAUDE.md && git commit -m "chore: wire project to crookedEngine OS layers"
cd ~/Documents/Development/MS-FormsEngine && git add CLAUDE.md && git commit -m "chore: wire project to crookedEngine OS layers"
```

---

## Task 9: Final Smoke Test

- [ ] **Step 1: Verify complete crookedEngine structure**

```bash
find /Users/bds-aidenc/Documents/crookedEngine -type f | grep -v '.superpowers' | grep -v '.git' | sort
```

Expected (25 files):
```
.../CLAUDE.md
.../.gitignore
.../core/automations/INDEX.md
.../core/automations/hooks/pre-commit.sh
.../core/automations/hooks/session-start.sh
.../core/routines/INDEX.md
.../core/routines/code-review.md
.../core/routines/daily-standup.md
.../core/routines/sprint-review.md
.../core/skills/INDEX.md
.../docs/superpowers/plans/2026-06-11-crookedengine-os.md
.../docs/superpowers/specs/2026-06-11-crookedengine-os-design.md
.../knowledge/INDEX.md
.../knowledge/decisions/2026-05-wex-architecture.md
.../knowledge/decisions/2026-05-wex-no-deposits.md
.../knowledge/decisions/2026-05-workday-erp.md
.../knowledge/notes/mil-sf-orgs.md
.../knowledge/notes/murrayirrigation-workday.md
.../knowledge/notes/sf-api-v67-sharingreason.md
.../knowledge/notes/workday-rest-url.md
.../knowledge/transcripts/2026-06-11-crookedengine-os-design.md
.../registry/INDEX.md
.../registry/aiproduct.md
.../registry/mil-dev.md
.../registry/ms-formsengine.md
```

- [ ] **Step 2: Verify knowledge INDEX within budget**

```bash
wc -l /Users/bds-aidenc/Documents/crookedEngine/knowledge/INDEX.md
```

Expected: ≤ 150 lines.

- [ ] **Step 3: Verify hooks are executable**

```bash
ls -la /Users/bds-aidenc/Documents/crookedEngine/core/automations/hooks/
```

Expected: both `.sh` files show `x` permission bit.

- [ ] **Step 4: Run session-start hook manually**

```bash
cd ~/Documents/Development/MiL-Dev && bash ~/Documents/crookedEngine/core/automations/hooks/session-start.sh
```

Expected:
```
=== crookedEngine OS ===
Project: MiL-Dev
Knowledge index: ~/Documents/crookedEngine/knowledge/INDEX.md
...
```

- [ ] **Step 5: Review git log**

```bash
cd /Users/bds-aidenc/Documents/crookedEngine && git log --oneline
```

Expected: 7+ commits showing all tasks completed in order.

---

## Done

crookedEngine OS v1 is live:
- 3-layer Pure Markdown OS scaffolded (core, knowledge, registry)
- 3 ADRs + 4 notes migrated from auto-memory into knowledge layer
- 3 projects wired to OS via CLAUDE.md (MiL-Dev, AIproduct-demo, MS-FormsEngine)
- knowledge/INDEX.md is the always-on gate (~25 lines, budget 150)
- Session-start and pre-commit hooks ready to wire via `.claude/settings.json`

**Next evolution (v2):** Add `bin/ce` shell harness — `ce init <project>` scaffolds new project CLAUDE.md, `ce new-decision` templates a new ADR, `ce new-note` templates a new note.
