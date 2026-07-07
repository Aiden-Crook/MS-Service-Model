# MIL Phase 1B ClickUp Status Digest — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a daily n8n workflow that emails Aiden an overdue/at-risk/recent-activity status digest for the MIL-P62025050-1-PRJ-Phase 1B ClickUp space, plus a companion workflow that alerts on failure.

**Architecture:** Two n8n workflows, both built and deployed via n8n's REST API (`http://localhost:5678/api/v1`, header `X-N8N-API-KEY`) and validated with the `n8n-mcp` MCP tools (`validate_node`, `validate_workflow`) before each deploy. The main workflow: Schedule Trigger → per-list ClickUp task fetch → JS classification/aggregation → per-task ClickUp comment fetch → JS report builder → SMTP email. A temporary Webhook trigger node stands in for the Schedule Trigger during development so each stage can be tested with `curl` (synchronous response via `responseMode: lastNode`) without touching the n8n UI; it's removed in the final task.

**Tech Stack:** n8n (self-hosted, Docker, `http://localhost:5678`), n8n native nodes (ClickUp, Code, Schedule Trigger, Webhook, Send Email, Error Trigger), n8n's public REST API, ClickUp API v2 (via n8n's ClickUp node).

## Global Constraints

- Scope is **only** the 11 lists inside the `MIL-P62025050-1-PRJ-Phase 1B` space (see table in Task 2). No other ClickUp space.
- Tasks from **every assignee** are included, not just Aiden's.
- Recipient is **only** `aidenc@bd-s.com.au` (from the approved spec).
- Schedule: **07:00, Monday–Friday, `Australia/Sydney`** timezone.
- Recent-activity lookback: **24h**, except **72h on the Monday run** (to cover the weekend gap).
- At-risk window: **due within 2 days**, and not yet overdue.
- Every ClickUp API call from n8n (task fetch, comment fetch) must have `continueOnFail: true` so one bad list/task doesn't kill the whole run.
- Spec doc: `docs/superpowers/specs/2026-07-06-clickup-phase1b-status-digest-design.md` — refer back to it if anything here seems to contradict it (this plan should not; flag it if you find a mismatch rather than silently picking one).

---

### Task 1: ClickUp credential + workflow shell

**Files:** none (all state lives in the running n8n instance; no local files created by this task).

**Interfaces:**
- Consumes: a ClickUp Personal API Token, obtained from Aiden (ClickUp → Settings (bottom-left avatar) → Apps → "API Token" → Generate/copy). **Ask Aiden for this token before starting this task if it hasn't been provided.**
- Produces: `CLICKUP_CRED_ID` (the n8n credential id) and `WORKFLOW_ID` (the main workflow's id) — both are needed verbatim by every later task. Record them somewhere the next task's executor can read (e.g. paste them back to the orchestrator, or into a scratch note).

- [ ] **Step 1: Create the ClickUp credential in n8n**

Replace `<TOKEN>` with the real token. `N8N_KEY` is the n8n API key already configured on the `n8n-mcp` MCP server (same value used earlier in this project for the S3 credential/workflow).

```bash
N8N_KEY="<the n8n API key>"
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{
    "name": "ClickUp - Phase 1B Digest",
    "type": "clickUpApi",
    "data": { "accessToken": "<TOKEN>" }
  }' \
  "http://localhost:5678/api/v1/credentials"
```

Expected: HTTP 200, JSON body with an `"id"` field. **Record this as `CLICKUP_CRED_ID`.**

- [ ] **Step 2: Validate the workflow shell structurally before creating it**

Use the `mcp__n8n-mcp__validate_workflow` tool (not curl) with this workflow body (Schedule Trigger omitted for now — added in Task 8 — a temporary Webhook trigger stands in for it during development):

```json
{
  "name": "MIL Phase 1B - Delivery Status Digest",
  "nodes": [
    {
      "id": "dev-webhook-trigger",
      "name": "Dev Test Trigger",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2.1,
      "position": [0, 300],
      "parameters": {
        "httpMethod": "GET",
        "path": "phase1b-digest-test",
        "responseMode": "lastNode",
        "options": { "responseData": "firstEntryJson" }
      }
    }
  ],
  "connections": {}
}
```

Expected: `"valid": true` (a single trigger node with no connections is valid — there's nothing downstream yet).

- [ ] **Step 3: Create the workflow in n8n**

```bash
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{
    "name": "MIL Phase 1B - Delivery Status Digest",
    "nodes": [
      {
        "id": "dev-webhook-trigger",
        "name": "Dev Test Trigger",
        "type": "n8n-nodes-base.webhook",
        "typeVersion": 2.1,
        "position": [0, 300],
        "parameters": {
          "httpMethod": "GET",
          "path": "phase1b-digest-test",
          "responseMode": "lastNode",
          "options": { "responseData": "firstEntryJson" }
        }
      }
    ],
    "connections": {},
    "settings": { "timezone": "Australia/Sydney" }
  }' \
  "http://localhost:5678/api/v1/workflows"
```

Expected: HTTP 200, JSON body with `"id"`. **Record this as `WORKFLOW_ID`.**

- [ ] **Step 4: Activate the workflow so the webhook is live**

```bash
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" \
  "http://localhost:5678/api/v1/workflows/$WORKFLOW_ID/activate"
```

Expected: HTTP 200, `"active": true`.

- [ ] **Step 5: Confirm the test webhook responds**

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" -w "\nHTTP %{http_code}\n"
```

Expected: HTTP 200 (body will be empty/minimal since there's no downstream node yet — that's fine, this just confirms the webhook is live).

---

### Task 2: Fetch tasks for all 11 lists, discover real field shapes

**Files:** none.

**Interfaces:**
- Consumes: `CLICKUP_CRED_ID`, `WORKFLOW_ID` (from Task 1).
- Produces: confirmation of the real ClickUp task JSON shape (field names for status/due date/updated date/assignees/url), used by Task 3. If any field name below turns out to differ from what's assumed, note the actual name — Task 3's code must use the real name, not the assumed one.

The 11 lists, grouped by folder (from the approved spec):

| folderName | listName | listId | folderId | spaceId | teamId |
|---|---|---|---|---|---|
| Phase 1B Working View | 1. Design and Decisions | 901614790111 | 90169521278 | 90166933638 | 9016407562 |
| Phase 1B Working View | 2. Infrastructure and Access | 901614790112 | 90169521278 | 90166933638 | 9016407562 |
| Phase 1B Working View | 3. Build | 901614790119 | 90169521278 | 90166933638 | 9016407562 |
| Phase 1B Working View | 4. Test & Go Live | 901614790122 | 90169521278 | 90166933638 | 9016407562 |
| Phase 1B Working View | 5. Backlog | 901615607524 | 90169521278 | 90166933638 | 9016407562 |
| Testing | System Integration Testing | 901614790129 | 90169521611 | 90166933638 | 9016407562 |
| Testing | User Acceptance Testing | 901614790133 | 90169521611 | 90166933638 | 9016407562 |
| Testing | Defect Log | 901614790135 | 90169521611 | 90166933638 | 9016407562 |
| Deployment & Go Live | Go-Live Readiness | 901614790141 | 90169521615 | 90166933638 | 9016407562 |
| Deployment & Go Live | Cutover & Go-Live | 901614790156 | 90169521615 | 90166933638 | 9016407562 |
| PM Follow-ups | List | 901615275122 | 90169907644 | 90166933638 | 9016407562 |

- [ ] **Step 1: Validate the Config + ClickUp fetch nodes**

Config node JS (Code node, `mode: runOnceForAllItems`):

```javascript
const lists = [
  { folderName: "Phase 1B Working View", listName: "1. Design and Decisions", listId: "901614790111", folderId: "90169521278" },
  { folderName: "Phase 1B Working View", listName: "2. Infrastructure and Access", listId: "901614790112", folderId: "90169521278" },
  { folderName: "Phase 1B Working View", listName: "3. Build", listId: "901614790119", folderId: "90169521278" },
  { folderName: "Phase 1B Working View", listName: "4. Test & Go Live", listId: "901614790122", folderId: "90169521278" },
  { folderName: "Phase 1B Working View", listName: "5. Backlog", listId: "901615607524", folderId: "90169521278" },
  { folderName: "Testing", listName: "System Integration Testing", listId: "901614790129", folderId: "90169521611" },
  { folderName: "Testing", listName: "User Acceptance Testing", listId: "901614790133", folderId: "90169521611" },
  { folderName: "Testing", listName: "Defect Log", listId: "901614790135", folderId: "90169521611" },
  { folderName: "Deployment & Go Live", listName: "Go-Live Readiness", listId: "901614790141", folderId: "90169521615" },
  { folderName: "Deployment & Go Live", listName: "Cutover & Go-Live", listId: "901614790156", folderId: "90169521615" },
  { folderName: "PM Follow-ups", listName: "List", listId: "901615275122", folderId: "90169907644" },
];
const teamId = "9016407562";
const spaceId = "90166933638";
return lists.map(l => ({ json: { ...l, teamId, spaceId } }));
```

This is a plain array literal + `.map()` — no branching logic to unit-test here (unlike Tasks 3 and 5, which do get a local test pass before deployment). The important check is the ClickUp node config below.

ClickUp fetch node config — validate with `mcp__n8n-mcp__validate_node`:

```json
{
  "resource": "task",
  "operation": "getAll",
  "team": "={{$json.teamId}}",
  "space": "={{$json.spaceId}}",
  "folderless": false,
  "folder": "={{$json.folderId}}",
  "list": "={{$json.listId}}",
  "returnAll": true,
  "filters": { "includeClosed": true }
}
```

(Use the literal values, e.g. `"team": "9016407562"`, when calling `validate_node` — expression strings like `={{...}}` validate the same way as literals for structural checks.)

Expected: `"valid": true` for both.

- [ ] **Step 2: Deploy the Config + ClickUp fetch nodes**

`PUT` the full workflow (replace the previous body) with three nodes: `Dev Test Trigger` (unchanged) → `Config: List Map` (Code node, above) → `Fetch Tasks` (ClickUp node, above, `continueOnFail: true`, credentials pointing at `CLICKUP_CRED_ID`):

```bash
curl -s -X PUT -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{
    "name": "MIL Phase 1B - Delivery Status Digest",
    "nodes": [
      {
        "id": "dev-webhook-trigger",
        "name": "Dev Test Trigger",
        "type": "n8n-nodes-base.webhook",
        "typeVersion": 2.1,
        "position": [0, 300],
        "parameters": {
          "httpMethod": "GET",
          "path": "phase1b-digest-test",
          "responseMode": "lastNode",
          "options": { "responseData": "firstEntryJson" }
        }
      },
      {
        "id": "config-list-map",
        "name": "Config: List Map",
        "type": "n8n-nodes-base.code",
        "typeVersion": 2,
        "position": [240, 300],
        "parameters": {
          "mode": "runOnceForAllItems",
          "jsCode": "const lists = [\n  { folderName: \"Phase 1B Working View\", listName: \"1. Design and Decisions\", listId: \"901614790111\", folderId: \"90169521278\" },\n  { folderName: \"Phase 1B Working View\", listName: \"2. Infrastructure and Access\", listId: \"901614790112\", folderId: \"90169521278\" },\n  { folderName: \"Phase 1B Working View\", listName: \"3. Build\", listId: \"901614790119\", folderId: \"90169521278\" },\n  { folderName: \"Phase 1B Working View\", listName: \"4. Test & Go Live\", listId: \"901614790122\", folderId: \"90169521278\" },\n  { folderName: \"Phase 1B Working View\", listName: \"5. Backlog\", listId: \"901615607524\", folderId: \"90169521278\" },\n  { folderName: \"Testing\", listName: \"System Integration Testing\", listId: \"901614790129\", folderId: \"90169521611\" },\n  { folderName: \"Testing\", listName: \"User Acceptance Testing\", listId: \"901614790133\", folderId: \"90169521611\" },\n  { folderName: \"Testing\", listName: \"Defect Log\", listId: \"901614790135\", folderId: \"90169521611\" },\n  { folderName: \"Deployment & Go Live\", listName: \"Go-Live Readiness\", listId: \"901614790141\", folderId: \"90169521615\" },\n  { folderName: \"Deployment & Go Live\", listName: \"Cutover & Go-Live\", listId: \"901614790156\", folderId: \"90169521615\" },\n  { folderName: \"PM Follow-ups\", listName: \"List\", listId: \"901615275122\", folderId: \"90169907644\" },\n];\nconst teamId = \"9016407562\";\nconst spaceId = \"90166933638\";\nreturn lists.map(l => ({ json: { ...l, teamId, spaceId } }));"
        }
      },
      {
        "id": "fetch-tasks",
        "name": "Fetch Tasks",
        "type": "n8n-nodes-base.clickUp",
        "typeVersion": 1,
        "position": [480, 300],
        "continueOnFail": true,
        "parameters": {
          "resource": "task",
          "operation": "getAll",
          "team": "={{$json.teamId}}",
          "space": "={{$json.spaceId}}",
          "folderless": false,
          "folder": "={{$json.folderId}}",
          "list": "={{$json.listId}}",
          "returnAll": true,
          "filters": { "includeClosed": true }
        },
        "credentials": { "clickUpApi": { "id": "'"$CLICKUP_CRED_ID"'", "name": "ClickUp - Phase 1B Digest" } }
      }
    ],
    "connections": {
      "Dev Test Trigger": { "main": [[{ "node": "Config: List Map", "type": "main", "index": 0 }]] },
      "Config: List Map": { "main": [[{ "node": "Fetch Tasks", "type": "main", "index": 0 }]] }
    },
    "settings": { "timezone": "Australia/Sydney" }
  }' \
  "http://localhost:5678/api/v1/workflows/$WORKFLOW_ID"
```

Expected: HTTP 200.

- [ ] **Step 3: Run it and inspect real task field names**

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" | head -c 3000
```

Expected: HTTP 200 with a JSON task object. Confirm (adjust Task 3/4's code if any differ):
- `status.type` is one of `"open"`, `"custom"`, `"closed"`
- `due_date` is a string epoch-ms or `null`
- `date_updated` is a string epoch-ms
- `assignees` is an array of objects with a `username` field
- `url` is the task's ClickUp URL
- `list.name` matches the list you queried (sanity check you're hitting the right list)

If field names differ from these, write down the actual names now — Task 3 depends on them being correct.

---

### Task 3: Classification — overdue, at-risk, status buckets, recent-activity list

**Files:** none.

**Interfaces:**
- Consumes: `Fetch Tasks` node output (array of ClickUp task objects, one item per task across all 11 lists, each carrying `folderName`/`listName` — see note below on how those survive the ClickUp node call).
- Produces: workflow static data (`$getWorkflowStaticData('node')`) with `folders`, `folderOrder`, `generatedAt`, `failedLists` — consumed by Task 6's report builder. Also produces this node's own output: zero-or-more items, one per recently-active task, each `{ taskId, taskName, taskUrl, folderName, listName, assignees }` — consumed by Task 4's comment-fetch node.

**Important:** the ClickUp node's response replaces `$json` with the raw API object — it does **not** automatically carry over `folderName`/`listName` from its input. Confirm this in Task 2's Step 3 output. If `folderName`/`listName` are missing from the task objects, use `$('Config: List Map').itemMatching($itemIndex).json.folderName` (and `.listName`) inside this task's Code node instead of `task.folderName` directly — the code below already does this defensively by trying both.

- [ ] **Step 1: Write and locally test the classification logic**

Test harness (`node` directly, no n8n needed for this check):

```bash
cat > /tmp/classify-test.js <<'EOF'
function classify(tasks, nowMs, isMonday) {
  const AT_RISK_MS = 2 * 24 * 60 * 60 * 1000;
  const lookbackMs = (isMonday ? 72 : 24) * 60 * 60 * 1000;
  const folderOrder = ["Phase 1B Working View", "Testing", "Deployment & Go Live", "PM Follow-ups"];
  const folders = {};
  for (const name of folderOrder) {
    folders[name] = { name, counts: { notStarted: 0, inProgress: 0, done: 0, total: 0 }, overdue: [], atRisk: [] };
  }
  const recentlyActive = [];
  for (const t of tasks) {
    const folder = folders[t.folderName];
    if (!folder) continue;
    const statusType = t.status && t.status.type;
    const dueDate = t.due_date ? Number(t.due_date) : null;
    const dateUpdated = t.date_updated ? Number(t.date_updated) : null;
    const assignees = (t.assignees || []).map(a => a.username).join(", ") || "Unassigned";
    folder.counts.total += 1;
    if (statusType === "closed") folder.counts.done += 1;
    else if (statusType === "custom") folder.counts.inProgress += 1;
    else folder.counts.notStarted += 1;
    const summary = { id: t.id, name: t.name, url: t.url, assignees, listName: t.listName, dueDate };
    if (statusType !== "closed" && dueDate !== null) {
      if (dueDate < nowMs) folder.overdue.push({ ...summary, daysOverdue: Math.floor((nowMs - dueDate) / 86400000) });
      else if (dueDate <= nowMs + AT_RISK_MS) folder.atRisk.push({ ...summary, daysUntilDue: Math.ceil((dueDate - nowMs) / 86400000) });
    }
    if (dateUpdated !== null && dateUpdated >= nowMs - lookbackMs) {
      recentlyActive.push({ taskId: t.id, taskName: t.name, taskUrl: t.url, folderName: t.folderName, listName: t.listName, assignees });
    }
  }
  return { folders, folderOrder, recentlyActive };
}

const now = Date.parse("2026-07-06T00:00:00Z");
const sample = [
  { id: "1", name: "Overdue task", folderName: "Phase 1B Working View", listName: "3. Build", status: { type: "custom" }, due_date: String(now - 2 * 86400000), date_updated: String(now - 10 * 86400000), assignees: [{ username: "Jane" }], url: "https://x/1" },
  { id: "2", name: "At-risk task", folderName: "Testing", listName: "Defect Log", status: { type: "open" }, due_date: String(now + 1 * 86400000), date_updated: String(now - 5 * 86400000), assignees: [], url: "https://x/2" },
  { id: "3", name: "Done, recently updated", folderName: "Testing", listName: "Defect Log", status: { type: "closed" }, due_date: String(now - 5 * 86400000), date_updated: String(now - 1 * 3600000), assignees: [{ username: "Bo" }], url: "https://x/3" },
];
const result = classify(sample, now, false);
console.log(JSON.stringify(result, null, 2));

const assert = require("assert");
assert.strictEqual(result.folders["Phase 1B Working View"].overdue.length, 1, "expected 1 overdue in Working View");
assert.strictEqual(result.folders["Testing"].atRisk.length, 1, "expected 1 at-risk in Testing");
assert.strictEqual(result.folders["Testing"].counts.done, 1, "expected 1 done in Testing");
assert.strictEqual(result.recentlyActive.length, 3, "all 3 sample tasks updated within 24h");
assert.strictEqual(result.folders["Phase 1B Working View"].overdue[0].daysOverdue, 2, "overdue by 2 days");
console.log("ALL ASSERTIONS PASSED");
EOF
node /tmp/classify-test.js
```

Expected output ends with `ALL ASSERTIONS PASSED`. If not, fix the `classify` function until it does before moving on.

- [ ] **Step 2: Adapt the tested function into the n8n Code node**

```javascript
const AT_RISK_MS = 2 * 24 * 60 * 60 * 1000;
const now = Date.now();
const isMonday = new Date(now).getDay() === 1;
const lookbackMs = (isMonday ? 72 : 24) * 60 * 60 * 1000;

const folderOrder = ["Phase 1B Working View", "Testing", "Deployment & Go Live", "PM Follow-ups"];
const folders = {};
for (const name of folderOrder) {
  folders[name] = { name, counts: { notStarted: 0, inProgress: 0, done: 0, total: 0 }, overdue: [], atRisk: [] };
}

const failedLists = [];
const recentlyActive = [];
const items = $input.all();

for (let i = 0; i < items.length; i++) {
  const item = items[i];
  if (item.json.error) {
    failedLists.push($('Config: List Map').itemMatching(i).json.listName);
    continue;
  }
  const t = item.json;
  const folderName = t.folderName || $('Config: List Map').itemMatching(i).json.folderName;
  const listName = t.listName || $('Config: List Map').itemMatching(i).json.listName;
  const folder = folders[folderName];
  if (!folder) continue;

  const statusType = t.status && t.status.type;
  const dueDate = t.due_date ? Number(t.due_date) : null;
  const dateUpdated = t.date_updated ? Number(t.date_updated) : null;
  const assignees = (t.assignees || []).map(a => a.username).join(", ") || "Unassigned";

  folder.counts.total += 1;
  if (statusType === "closed") folder.counts.done += 1;
  else if (statusType === "custom") folder.counts.inProgress += 1;
  else folder.counts.notStarted += 1;

  const summary = { id: t.id, name: t.name, url: t.url, assignees, listName, dueDate };
  if (statusType !== "closed" && dueDate !== null) {
    if (dueDate < now) folder.overdue.push({ ...summary, daysOverdue: Math.floor((now - dueDate) / 86400000) });
    else if (dueDate <= now + AT_RISK_MS) folder.atRisk.push({ ...summary, daysUntilDue: Math.ceil((dueDate - now) / 86400000) });
  }
  if (dateUpdated !== null && dateUpdated >= now - lookbackMs) {
    recentlyActive.push({ taskId: t.id, taskName: t.name, taskUrl: t.url, folderName, listName, assignees });
  }
}

const staticData = $getWorkflowStaticData('node');
staticData.folders = folders;
staticData.folderOrder = folderOrder;
staticData.generatedAt = now;
staticData.failedLists = failedLists;

return recentlyActive.map(t => ({ json: t }));
```

Validate with `mcp__n8n-mcp__validate_node` (`nodeType: "nodes-base.code"`, the config above) — expect `"valid": true`.

- [ ] **Step 3: Deploy and run against real data**

`PUT` the workflow again (same shape as Task 2's Step 2, with this Code node named `Classify + Aggregate` appended after `Fetch Tasks`, connected `Fetch Tasks → Classify + Aggregate`). Then:

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" | head -c 3000
```

Expected: either an empty array (no tasks updated in the lookback window — plausible if the project's been quiet) or an array of `{taskId, taskName, taskUrl, folderName, listName, assignees}` objects. Either is correct; just confirm it's not an error.

To sanity-check the aggregation happened (not just the pass-through output), temporarily check n8n's execution log:

```bash
curl -s -H "X-N8N-API-KEY: $N8N_KEY" "http://localhost:5678/api/v1/executions?workflowId=$WORKFLOW_ID&limit=1&includeData=true" | python3 -m json.tool | grep -A 20 '"Classify'
```

Confirm the counts/overdue/atRisk numbers look sane compared to what you'd expect from glancing at the ClickUp board.

---

### Task 4: Fetch comments for recently-active tasks

**Files:** none.

**Interfaces:**
- Consumes: `Classify + Aggregate` node output (0+ items, each with `taskId`).
- Produces: comment objects (0+ per input task), each needing correlation back to its task in Task 5.

- [ ] **Step 1: Validate the comment-fetch node config**

```json
{
  "resource": "comment",
  "operation": "getAll",
  "commentsOn": "task",
  "id": "={{$json.taskId}}"
}
```

Validate with `mcp__n8n-mcp__validate_node` using the literal form (`"id": "123"`) — expect `"valid": true`.

- [ ] **Step 2: Deploy with `alwaysOutputData: true` and `continueOnFail: true`**

Add this node (name it `Fetch Comments`) after `Classify + Aggregate`, connected `Classify + Aggregate → Fetch Comments`:

```json
{
  "id": "fetch-comments",
  "name": "Fetch Comments",
  "type": "n8n-nodes-base.clickUp",
  "typeVersion": 1,
  "position": [720, 300],
  "alwaysOutputData": true,
  "continueOnFail": true,
  "parameters": {
    "resource": "comment",
    "operation": "getAll",
    "commentsOn": "task",
    "id": "={{$json.taskId}}"
  },
  "credentials": { "clickUpApi": { "id": "<CLICKUP_CRED_ID>", "name": "ClickUp - Phase 1B Digest" } }
}
```

`alwaysOutputData: true` matters here: if Task 3 found zero recently-active tasks, this node would otherwise receive zero input items and produce zero output, which would stop the rest of the chain (including the email step) from running at all — we need the pipeline to always reach Send Email, even on a quiet day.

`PUT` the full workflow with this node added (same pattern as before — replace the whole `nodes`/`connections` body).

- [ ] **Step 3: Run and inspect real comment field names**

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" | head -c 3000
```

Expected: either `[{}]` (the `alwaysOutputData` default when there were no input items or no comments), or real ClickUp comment objects. Confirm field names on a real comment (if any exist in the lookback window):
- `comment_text` — plain-text comment body
- `user.username` — comment author
- `date` — string epoch-ms

If Phase 1B has no comments in the current lookback window (likely, if the project just started), that's fine — proceed to Task 5 using the field names above (standard ClickUp API v2 shape); Task 6's live test will confirm them once real comment activity exists, or you can manually post a test comment on one Phase 1B task via ClickUp and re-run this step to confirm before proceeding.

---

### Task 5: Correlate comments back to tasks, build the HTML report

**Files:** none.

**Interfaces:**
- Consumes: `Fetch Comments` output (0+ comment items), `Classify + Aggregate`'s per-item task context (via `itemMatching`), workflow static data from Task 3 (`folders`, `folderOrder`, `generatedAt`, `failedLists`).
- Produces: a single item `{ subject, html }` — consumed by Task 6's Send Email node.

- [ ] **Step 1: Locally test the HTML-building logic**

```bash
cat > /tmp/report-test.js <<'EOF'
function buildReport(folders, folderOrder, generatedAt, failedLists, recentByFolder) {
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const totalOverdue = folderOrder.reduce((n, f) => n + folders[f].overdue.length, 0);
  const totalAtRisk = folderOrder.reduce((n, f) => n + folders[f].atRisk.length, 0);
  const totalRecent = folderOrder.reduce((n, f) => n + (recentByFolder[f] || []).length, 0);
  const totalOpen = folderOrder.reduce((n, f) => n + folders[f].counts.total - folders[f].counts.done, 0);

  let html = `<h2>MIL Phase 1B — Delivery Status</h2>`;
  html += `<p><b>${totalOpen} open tasks · ${totalOverdue} overdue · ${totalAtRisk} at risk · ${totalRecent} with recent activity</b></p>`;

  for (const name of folderOrder) {
    const f = folders[name];
    html += `<h3>${esc(name)}</h3>`;
    html += `<p>Not Started: ${f.counts.notStarted} · In Progress: ${f.counts.inProgress} · Done: ${f.counts.done} · Total: ${f.counts.total}</p>`;

    html += `<p><b>Overdue</b></p>`;
    html += f.overdue.length
      ? "<ul>" + f.overdue.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — ${t.daysOverdue}d overdue — ${esc(t.listName)}</li>`).join("") + "</ul>"
      : "<p>None</p>";

    html += `<p><b>At Risk</b></p>`;
    html += f.atRisk.length
      ? "<ul>" + f.atRisk.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — due in ${t.daysUntilDue}d — ${esc(t.listName)}</li>`).join("") + "</ul>"
      : "<p>None</p>";

    html += `<p><b>Recent Activity</b></p>`;
    const recent = recentByFolder[name] || [];
    html += recent.length
      ? "<ul>" + recent.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — ${t.comment ? `${esc(t.commentAuthor)} commented: "${esc(t.comment)}"` : "status/field updated"} — ${esc(t.listName)}</li>`).join("") + "</ul>"
      : "<p>None</p>";
  }

  html += `<hr><p>Generated ${new Date(generatedAt).toISOString()}</p>`;
  if (failedLists.length) html += `<p style="color:red">Could not fetch data for: ${failedLists.map(esc).join(", ")}</p>`;
  return html;
}

const folderOrder = ["Phase 1B Working View"];
const folders = { "Phase 1B Working View": { counts: { notStarted: 1, inProgress: 1, done: 0, total: 2 }, overdue: [{ name: "A", url: "https://x/a", assignees: "Jane", daysOverdue: 2, listName: "3. Build" }], atRisk: [] } };
const recentByFolder = { "Phase 1B Working View": [{ name: "A", url: "https://x/a", assignees: "Jane", comment: "Blocked on IT ticket", commentAuthor: "Jane", listName: "3. Build" }] };
const html = buildReport(folders, folderOrder, Date.now(), [], recentByFolder);

const assert = require("assert");
assert.ok(html.includes("1 overdue"), "should mention 1 overdue");
assert.ok(html.includes("Blocked on IT ticket"), "should include comment text");
assert.ok(html.includes("None"), "empty sections should say None");
console.log("ALL ASSERTIONS PASSED");
EOF
node /tmp/report-test.js
```

Expected: ends with `ALL ASSERTIONS PASSED`.

- [ ] **Step 2: Adapt into the n8n Code node**

```javascript
const staticData = $getWorkflowStaticData('node');
const { folders, folderOrder, generatedAt, failedLists } = staticData;

const lookbackMs = (new Date(generatedAt).getDay() === 1 ? 72 : 24) * 60 * 60 * 1000;
const recentByFolder = {};
for (const name of folderOrder) recentByFolder[name] = [];

const items = $input.all();
for (let i = 0; i < items.length; i++) {
  const c = items[i].json;
  if (!c || !c.id) continue; // the alwaysOutputData placeholder item, or an errored comment fetch
  const commentDate = c.date ? Number(c.date) : null;
  if (commentDate === null || commentDate < generatedAt - lookbackMs) continue;
  const taskCtx = $('Classify + Aggregate').itemMatching(i).json;
  const folder = recentByFolder[taskCtx.folderName];
  if (!folder) continue;
  folder.push({
    name: taskCtx.taskName,
    url: taskCtx.taskUrl,
    assignees: taskCtx.assignees,
    listName: taskCtx.listName,
    comment: c.comment_text || "",
    commentAuthor: (c.user && c.user.username) || "Unknown",
  });
}
// Tasks that were recently-active but have no comment in the window still show as "updated"
for (const task of $('Classify + Aggregate').all()) {
  const t = task.json;
  const already = recentByFolder[t.folderName] && recentByFolder[t.folderName].some(r => r.url === t.taskUrl);
  if (!already && recentByFolder[t.folderName]) {
    recentByFolder[t.folderName].push({ name: t.taskName, url: t.taskUrl, assignees: t.assignees, listName: t.listName, comment: "", commentAuthor: "" });
  }
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const totalOverdue = folderOrder.reduce((n, f) => n + folders[f].overdue.length, 0);
const totalAtRisk = folderOrder.reduce((n, f) => n + folders[f].atRisk.length, 0);
const totalRecent = folderOrder.reduce((n, f) => n + recentByFolder[f].length, 0);
const totalOpen = folderOrder.reduce((n, f) => n + folders[f].counts.total - folders[f].counts.done, 0);

let html = `<h2>MIL Phase 1B — Delivery Status</h2>`;
html += `<p><b>${totalOpen} open tasks · ${totalOverdue} overdue · ${totalAtRisk} at risk · ${totalRecent} with recent activity</b></p>`;

for (const name of folderOrder) {
  const f = folders[name];
  html += `<h3>${esc(name)}</h3>`;
  html += `<p>Not Started: ${f.counts.notStarted} · In Progress: ${f.counts.inProgress} · Done: ${f.counts.done} · Total: ${f.counts.total}</p>`;

  html += `<p><b>Overdue</b></p>`;
  html += f.overdue.length
    ? "<ul>" + f.overdue.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — ${t.daysOverdue}d overdue — ${esc(t.listName)}</li>`).join("") + "</ul>"
    : "<p>None</p>";

  html += `<p><b>At Risk</b></p>`;
  html += f.atRisk.length
    ? "<ul>" + f.atRisk.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — due in ${t.daysUntilDue}d — ${esc(t.listName)}</li>`).join("") + "</ul>"
    : "<p>None</p>";

  html += `<p><b>Recent Activity</b></p>`;
  const recent = recentByFolder[name];
  html += recent.length
    ? "<ul>" + recent.map(t => `<li><a href="${esc(t.url)}">${esc(t.name)}</a> — ${esc(t.assignees)} — ${t.comment ? `${esc(t.commentAuthor)} commented: "${esc(t.comment)}"` : "status/field updated"} — ${esc(t.listName)}</li>`).join("") + "</ul>"
    : "<p>None</p>";
}

html += `<hr><p>Generated ${new Date(generatedAt).toISOString()}</p>`;
if (failedLists.length) html += `<p style="color:red">Could not fetch data for: ${failedLists.map(esc).join(", ")}</p>`;

const dateStr = new Date(generatedAt).toISOString().slice(0, 10);
return [{ json: { subject: `MIL Phase 1B — Delivery Status — ${dateStr}`, html } }];
```

Validate with `mcp__n8n-mcp__validate_node` (`nodeType: "nodes-base.code"`) — expect `"valid": true`.

**Verify the `itemMatching` correlation assumption from the design doc's open question:** after deploying (Step 3 below), if the "Recent Activity" section shows tasks under the wrong folder or with blank names, `itemMatching` isn't lining up comments to tasks correctly for this fan-out case — fall back to matching by re-fetching `$('Classify + Aggregate').all()` and finding the item whose `taskId` equals... note ClickUp's comment object doesn't include the task id directly, so if `itemMatching` fails, the more robust fix is inserting a small Code node between `Fetch Comments` and this one that runs in `runOnceForEachItem` mode and stamps `$json.taskId = $('Classify + Aggregate').item.json.taskId` onto each comment (n8n's per-item pairedItem resolution is more reliable in `runOnceForEachItem` mode than bulk `itemMatching`). Only do this if Step 3's live test shows misattribution.

- [ ] **Step 3: Deploy and run**

Add this node (name it `Build Report`) after `Fetch Comments`, connected `Fetch Comments → Build Report`. `PUT` the full workflow.

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" | python3 -m json.tool
```

Expected: `{"subject": "MIL Phase 1B — Delivery Status — 2026-07-06", "html": "<h2>..."}`. Read through the HTML (strip tags mentally or pipe through a browser/`python3 -c "import html2text"` if available) and confirm it matches the approved layout from the spec: TL;DR line, 4 folder sections in order, None where empty.

---

### Task 6: Send the email, first real end-to-end test

**Files:** none.

**Interfaces:**
- Consumes: `Build Report` output (`subject`, `html`), an SMTP credential from Aiden (host, port, user, password, whether TLS/secure).
- Produces: a live-delivered test email — the true end-to-end proof this works.

**Ask Aiden for SMTP details before this task if not already provided.**

- [ ] **Step 1: Create the SMTP credential**

```bash
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{
    "name": "SMTP - Phase 1B Digest",
    "type": "smtp",
    "data": {
      "user": "<smtp user>",
      "password": "<smtp password>",
      "host": "<smtp host>",
      "port": <smtp port, e.g. 587>,
      "secure": <true if port 465, false for STARTTLS on 587>
    }
  }' \
  "http://localhost:5678/api/v1/credentials"
```

Expected: HTTP 200, `"id"` returned. **Record as `SMTP_CRED_ID`.**

- [ ] **Step 2: Validate the Send Email node**

```json
{
  "fromEmail": "<the smtp user's address>",
  "toEmail": "aidenc@bd-s.com.au",
  "subject": "={{$json.subject}}",
  "html": "={{$json.html}}"
}
```

Validate with `mcp__n8n-mcp__validate_node` (`nodeType: "nodes-base.emailSend"`, `typeVersion: 2.1`) — expect `"valid": true`.

- [ ] **Step 3: Deploy with this node last, run, confirm delivery**

Add `Send Email` after `Build Report`, connected `Build Report → Send Email`. `PUT` the full workflow.

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" -w "\nHTTP %{http_code}\n"
```

Expected: HTTP 200. **Confirm with Aiden that the email actually arrived** at aidenc@bd-s.com.au with the expected subject/content — this is the one step that can't be verified purely by API response, since a successful n8n execution doesn't guarantee SMTP delivery succeeded downstream.

---

### Task 7: Failure-alert companion workflow

**Files:** none.

**Interfaces:**
- Consumes: `SMTP_CRED_ID` (Task 6), `WORKFLOW_ID` (Task 1).
- Produces: `ERROR_WORKFLOW_ID`, and the main workflow updated to reference it.

- [ ] **Step 1: Validate the error-alert workflow**

```json
{
  "name": "MIL Phase 1B Digest - Failure Alert",
  "nodes": [
    { "id": "err-trigger", "name": "On Error", "type": "n8n-nodes-base.errorTrigger", "typeVersion": 1, "position": [0, 300], "parameters": {} },
    {
      "id": "err-email",
      "name": "Send Failure Email",
      "type": "n8n-nodes-base.emailSend",
      "typeVersion": 2.1,
      "position": [240, 300],
      "parameters": {
        "fromEmail": "<the smtp user's address>",
        "toEmail": "aidenc@bd-s.com.au",
        "subject": "Phase 1B status digest failed to run",
        "html": "={{ 'Workflow: ' + $json.workflow.name + '<br>Error: ' + $json.execution.error.message }}"
      },
      "credentials": { "smtp": { "id": "<SMTP_CRED_ID>", "name": "SMTP - Phase 1B Digest" } }
    }
  ],
  "connections": { "On Error": { "main": [[{ "node": "Send Failure Email", "type": "main", "index": 0 }]] } }
}
```

Validate the whole thing with `mcp__n8n-mcp__validate_workflow` — expect `"valid": true`. (The `errorTrigger` node's output shape — `$json.workflow.name`, `$json.execution.error.message` — is the standard n8n Error Trigger payload; if the live test in Step 4 shows different field names, adjust the expression accordingly.)

- [ ] **Step 2: Create and activate it**

```bash
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{ ...the JSON from Step 1... }' \
  "http://localhost:5678/api/v1/workflows"
```

Record the returned `id` as `ERROR_WORKFLOW_ID`, then:

```bash
curl -s -X POST -H "X-N8N-API-KEY: $N8N_KEY" \
  "http://localhost:5678/api/v1/workflows/$ERROR_WORKFLOW_ID/activate"
```

- [ ] **Step 3: Point the main workflow at it**

`PUT` the main workflow again, adding to its top-level body:

```json
"settings": { "timezone": "Australia/Sydney", "errorWorkflow": "<ERROR_WORKFLOW_ID>" }
```

- [ ] **Step 4: Prove it fires**

Temporarily break the main workflow's ClickUp credential (e.g. via the credential update endpoint, set `accessToken` to an obviously invalid string), run:

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" -w "\nHTTP %{http_code}\n"
```

Confirm the failure-alert email arrives at aidenc@bd-s.com.au. Then restore the real ClickUp token:

```bash
curl -s -X PATCH -H "X-N8N-API-KEY: $N8N_KEY" -H "Content-Type: application/json" \
  -d '{ "name": "ClickUp - Phase 1B Digest", "type": "clickUpApi", "data": { "accessToken": "<the real token>" } }' \
  "http://localhost:5678/api/v1/credentials/$CLICKUP_CRED_ID"
```

(If n8n's API doesn't support `PATCH` on `/credentials/{id}` for update, re-create it via `POST` instead and update the main workflow's `Fetch Tasks`/`Fetch Comments` nodes to reference the new credential id.)

---

### Task 8: Swap in the real schedule, go live

**Files:** none.

**Interfaces:**
- Consumes: everything above, fully working.
- Produces: the live, production workflow — no more dev/test scaffolding.

- [ ] **Step 1: Replace the Webhook trigger with the Schedule Trigger**

```json
{
  "id": "schedule-trigger",
  "name": "Weekday Morning Schedule",
  "type": "n8n-nodes-base.scheduleTrigger",
  "typeVersion": 1.3,
  "position": [0, 300],
  "parameters": {
    "rule": {
      "interval": [
        { "field": "weeks", "weeksInterval": 1, "triggerAtDay": [1, 2, 3, 4, 5], "triggerAtHour": 7, "triggerAtMinute": 0 }
      ]
    }
  }
}
```

`PUT` the full workflow with `Dev Test Trigger` removed entirely (delete it from `nodes`) and this node in its place, connected `Weekday Morning Schedule → Config: List Map` (same downstream chain as before, unchanged). Keep `"settings": { "timezone": "Australia/Sydney", "errorWorkflow": "<ERROR_WORKFLOW_ID>" }`.

- [ ] **Step 2: Confirm the workflow is active and correctly configured**

```bash
curl -s -H "X-N8N-API-KEY: $N8N_KEY" "http://localhost:5678/api/v1/workflows/$WORKFLOW_ID" | python3 -m json.tool
```

Confirm: `"active": true`, exactly 7 nodes (`Weekday Morning Schedule`, `Config: List Map`, `Fetch Tasks`, `Classify + Aggregate`, `Fetch Comments`, `Build Report`, `Send Email`), no `phase1b-digest-test` webhook remaining, `settings.timezone` is `Australia/Sydney`, `settings.errorWorkflow` matches `ERROR_WORKFLOW_ID`.

```bash
curl -s "http://localhost:5678/webhook/phase1b-digest-test" -w "\nHTTP %{http_code}\n"
```

Expected: HTTP 404 (the test webhook no longer exists — confirms it was actually removed, not just deactivated).

- [ ] **Step 3: Report back to Aiden**

Summarize: both workflows are live, the schedule (07:00 Mon–Fri Australia/Sydney), and that the first real run will happen at the next matching weekday morning — offer to trigger one more manual confirmation via the ClickUp UI's "Test workflow" if Aiden wants to see today's report before waiting for the schedule.

---

## Self-Review Notes (completed during plan authoring)

- **Spec coverage:** scope (Task 2 table), assignee-agnostic fetch (Task 2, no assignee filter applied), overdue/at-risk/status buckets (Task 3), recent-activity via comments (Task 4–5), report layout incl. TL;DR/folder order/None-states (Task 5), schedule 07:00 Mon–Fri Sydney (Task 8), failure alert (Task 7), lookback-window Monday fix from the spec's self-review (Task 3, Task 5) — all covered.
- **Type consistency checked:** `folderName`/`listName`/`taskId`/`taskName`/`taskUrl`/`assignees` field names are used identically across Tasks 3, 4, and 5's code. `CLICKUP_CRED_ID`, `SMTP_CRED_ID`, `WORKFLOW_ID`, `ERROR_WORKFLOW_ID` are the four IDs threaded through every task — flagged clearly in each task's "Interfaces" block.
- **Known risk carried from the spec, not resolved here:** `status.type` bucketing heuristic — left as-is per the spec's own "Open Questions" section; not a gap, a documented and accepted risk.
