# MIL Phase 1B — ClickUp Delivery Status Digest (n8n workflow)

## Purpose

A daily n8n workflow that gives Aiden (delivery manager) a morning snapshot of the
**MIL-P62025050-1-PRJ-Phase 1B** ClickUp space: what's overdue, what's at risk, what
moved recently (status changes and comments), and overall task counts — grouped by
project phase — delivered by email before standup.

This is the first of several planned delivery-manager digests; later ones may cover
other projects or channels (Slack, other clients). Keep this workflow scoped to
Phase 1B only.

## Scope

**In scope:** all 11 lists inside the `MIL-P62025050-1-PRJ-Phase 1B` space, across
its 4 folders:

| Folder | List | List ID |
|---|---|---|
| Phase 1B Working View (`90169521278`) | 1. Design and Decisions | `901614790111` |
| | 2. Infrastructure and Access | `901614790112` |
| | 3. Build | `901614790119` |
| | 4. Test & Go Live | `901614790122` |
| | 5. Backlog | `901615607524` |
| Testing (`90169521611`) | System Integration Testing | `901614790129` |
| | User Acceptance Testing | `901614790133` |
| | Defect Log | `901614790135` |
| Deployment & Go Live (`90169521615`) | Go-Live Readiness | `901614790141` |
| | Cutover & Go-Live | `901614790156` |
| PM Follow-ups (`90169907644`) | List | `901615275122` |

Tasks from **every assignee** are included (this is a delivery-manager view across
the whole project team, not just Aiden's own tasks).

**Out of scope for this iteration:**
- Other ClickUp spaces/clients (the "Delivery Manager/Project Manager" rollup space,
  other project-code spaces, Tender Response Team, etc.)
- An AI-generated narrative summary layer (considered as Approach C during design;
  deferred as a possible fast-follow once this deterministic version has run for a
  while)
- Editing/updating ClickUp from this workflow — it is read-only against ClickUp

## Architecture / Data Flow

```
Schedule Trigger (07:00 Mon–Fri, Australia/Sydney)
        │
        ▼
Code: static config — the 11 (listId, listName, folderName) rows above
        │  (emits 11 items, one per list)
        ▼
ClickUp node: task → Get Many, per list item (11 calls)
        │  filters: includeClosed = true (need Done counts, not just open tasks)
        │  continueOnFail: true
        ▼
Code: classify + aggregate
        │  - status bucket via task.status.type: "closed"→Done,
        │    "custom"→In Progress, "open"→Not Started
        │  - overdue = status.type != closed AND due_date < now
        │  - at-risk = status.type != closed AND now <= due_date <= now+2 days
        │  - recently-active = date_updated within the lookback window (24h,
        │    or 72h on the Monday run, to cover the weekend gap)
        │  - group all of the above by folder, fixed order:
        │    Phase 1B Working View, Testing, Deployment & Go Live, PM Follow-ups
        │  - output: aggregated report data, plus a list of recently-active
        │    task IDs to fetch comments for, plus a list of any lists whose
        │    ClickUp call failed
        ▼
ClickUp node: comment → Get Many, per recently-active task only
        │  continueOnFail: true
        ▼
Code: keep only comments with date within the same lookback window,
        correlate each back to its task/folder (via itemMatching against the
        recently-active task list), merge into the aggregated report data
        ▼
Code: render the HTML report (see "Report Content & Layout")
        ▼
Send Email (SMTP) → aidenc@bd-s.com.au
```

A quiet day (no recently-active tasks) makes zero comment-fetch calls — that stage
only ever runs against tasks that already show activity from the task-classification
step.

### Failure alert (second workflow)

A small companion workflow: an Error Trigger node wired to the main workflow (via
n8n's per-workflow "Error Workflow" setting), which sends a one-line email
("Phase 1B status digest failed to run — check n8n, error: {{error message}}") if
the main workflow throws unhandled. This exists so a broken credential or ClickUp
outage surfaces as an explicit alert rather than as a missing email that might go
unnoticed.

## Report Content & Layout

**Subject:** `MIL Phase 1B — Delivery Status — {date}`

**Body**, top to bottom:

1. **TL;DR line** — total open tasks, count overdue, count at-risk, count with
   activity in the lookback window (24h, or 72h on the Monday run).
2. **Per-folder sections**, fixed order (Phase 1B Working View → Testing →
   Deployment & Go Live → PM Follow-ups). Each section:
   - Counts: Not Started / In Progress / Done / Total
   - **Overdue** — task name (linked to its ClickUp URL), assignee(s), due date,
     days overdue, list name. "None" if empty.
   - **At Risk** — same fields, days until due instead of days overdue. "None" if
     empty.
   - **Recent Activity** — task name (linked), assignee(s), list name, and either
     the comment text + author (if a comment was posted within the lookback
     window) or "status/field updated" (if it changed without a comment).
     "None" if empty.
3. **Footer** — generated-at timestamp, and (if applicable) a warning line listing
   any lists or tasks whose ClickUp fetch failed this run.

Sections and folders always render, even when empty ("None" rather than omitted),
so the report has the same shape every morning and is easy to scan quickly.

## Schedule

Cron: weekdays (Mon–Fri) at 07:00, timezone `Australia/Sydney` (matches the n8n
container's configured TZ).

## Error Handling

- Both ClickUp fetch stages (tasks per list, comments per task) run with
  "Continue On Fail" so one bad list or task doesn't abort the whole run; failures
  are recorded and surfaced in the report footer instead.
- Whole-workflow failure is covered by the separate failure-alert workflow above.

## Credentials / Prerequisites

- **ClickUp credential** (Personal API Token, from ClickUp → Settings → Apps → API
  Token) — not yet created in n8n. Aiden to provide the token; it can be created in
  n8n via the same public-API approach used for the MinIO S3 credential.
- **SMTP credential** — not yet created in n8n. Aiden to provide host/port/auth
  details separately.

## Open Questions / Risks

- `status.type` bucketing (open/custom/closed → Not Started/In Progress/Done) is a
  heuristic. If Phase 1B's ClickUp status scheme is unusual, the "In Progress"
  bucket may lump together statuses that would ideally be shown separately. Revisit
  once the first real report is seen.
- Assumes each ClickUp task object includes a usable `url` field for linking back
  from the email — to be confirmed against a live API response during
  implementation.
