# Forms Platform — Sprint 1: Foundation Layer

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the existing Azure Functions backend to Service Bus (async workflow trigger), add draft save/restore endpoints, add a test harness, scaffold the PCF control that wraps the React renderer, and produce the Custom Connector OpenAPI definition.

**Architecture:** The existing `api/` project (Azure Functions v4, TypeScript) already handles form get/submit/lookup against Dataverse. Sprint 1 extends it: submit enqueues a Service Bus message after the Dataverse write; new draft endpoints read/write `fp_formdraft` in Dataverse; vitest covers all business logic. The React app is scaffolded as a PCF control in `pcf/`. A Custom Connector swagger file in `connector/` is the Power Platform integration point.

**Tech Stack:** Azure Functions v4 + TypeScript, `@azure/service-bus`, `@azure/identity`, vitest, Power Platform CLI (`pac`), React 18 + Fluent UI v9 (existing)

---

## File map

| Action | Path | Responsibility |
|---|---|---|
| Modify | `api/package.json` | Add `@azure/service-bus` + vitest devDeps |
| Modify | `api/tsconfig.json` | Include `vitest` types |
| Create | `api/src/shared/serviceBus.ts` | Enqueue Service Bus messages |
| Modify | `api/src/functions/submit.ts` | Call `enqueueWorkflowTrigger` after Dataverse write |
| Modify | `api/src/shared/dataverse.ts` | Add `getRecord`, `upsertRecord` |
| Create | `api/src/functions/draft.ts` | `GET /api/drafts/{formId}` and `POST /api/drafts/{formId}` |
| Create | `api/src/shared/types.ts` | TypeScript interfaces for all `fp_*` Dataverse entities |
| Create | `api/src/shared/__tests__/serviceBus.test.ts` | Unit tests for serviceBus.ts |
| Create | `api/src/shared/__tests__/dataverse.test.ts` | Unit tests for dataverse.ts |
| Create | `api/src/functions/__tests__/submit.test.ts` | Unit tests for submit handler |
| Create | `api/src/functions/__tests__/draft.test.ts` | Unit tests for draft handler |
| Create | `api/vitest.config.ts` | Vitest config |
| Create | `pcf/FormRendererControl/ControlManifest.Input.xml` | PCF manifest |
| Create | `pcf/FormRendererControl/index.ts` | PCF entry — mounts React app |
| Create | `pcf/package.json` | PCF project deps |
| Create | `pcf/tsconfig.json` | PCF TypeScript config |
| Create | `connector/apiDefinition.swagger.json` | Custom Connector OpenAPI definition |
| Modify | `api/local.settings.json.example` | Add `SERVICE_BUS_CONNECTION` |

---

## Task 1: Add Service Bus dependency and vitest

**Files:**
- Modify: `api/package.json`
- Create: `api/vitest.config.ts`

- [ ] **Step 1: Install packages**

```bash
cd api && npm install @azure/service-bus && npm install --save-dev vitest
```

Expected output: `added N packages`

- [ ] **Step 2: Add test script to api/package.json**

Open `api/package.json`. Add `"test": "vitest run"` and `"test:watch": "vitest"` to `scripts`. Result:

```json
{
  "name": "ms-formsengine-api",
  "version": "0.1.0",
  "type": "commonjs",
  "main": "dist/src/functions/*.js",
  "scripts": {
    "build": "tsc",
    "watch": "tsc -w",
    "start": "func start",
    "prestart": "npm run build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@azure/functions": "^4.5.0",
    "@azure/identity": "^4.4.0",
    "@azure/service-bus": "^7.9.5"
  },
  "devDependencies": {
    "@types/node": "^20.16.5",
    "typescript": "^5.6.2",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 3: Create api/vitest.config.ts**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
  },
});
```

- [ ] **Step 4: Verify vitest runs (no tests yet)**

```bash
cd api && npm test
```

Expected: `No test files found`

- [ ] **Step 5: Commit**

```bash
git add api/package.json api/package-lock.json api/vitest.config.ts
git commit -m "feat(api): add @azure/service-bus and vitest"
```

---

## Task 2: Add shared TypeScript entity types

**Files:**
- Create: `api/src/shared/types.ts`

These interfaces mirror the `fp_*` Dataverse tables from the spec. They are the contract between the Azure Functions and Dataverse — used throughout the project.

- [ ] **Step 1: Create api/src/shared/types.ts**

```typescript
// Dataverse entity interfaces for all fp_* platform tables.
// Column names use the fp_ prefix as stored in Dataverse.
// Optional fields reflect that OData select clauses may omit columns.

export interface FpFormDefinition {
  fp_formdefinitionid?: string;
  fp_title: string;
  fp_schemajson: string;        // JSON string of FormDefinition
  fp_status: 1 | 2 | 3;        // 1=draft, 2=active, 3=archived
  fp_ownerid?: string;
  createdon?: string;
  modifiedon?: string;
}

export interface FpFormVersion {
  fp_formversionid?: string;
  fp_formdefinitionid: string;  // FK
  fp_versionnumber: number;
  fp_schemajson: string;
  fp_publishedat?: string;
}

export interface FpFormDraft {
  fp_formdraftid?: string;
  fp_formdefinitionid: string;  // FK
  fp_assignedto: string;        // AAD user OID
  fp_currentpageindex: number;
  fp_valuesjson: string;        // JSON blob of FormValues
  fp_lastsavedat?: string;
  fp_expiresat?: string;
  fp_status: 1 | 2 | 3;        // 1=active, 2=abandoned, 3=promoted
}

export interface FpFormSubmission {
  fp_formsubmissionid?: string;
  fp_formversionid: string;     // FK — pins schema at submit time
  fp_submittedby?: string;      // AAD user OID (null for anonymous)
  fp_submittedat?: string;
  fp_valuesjson: string;
  fp_status: 1 | 2 | 3 | 4;   // 1=received, 2=processing, 3=complete, 4=rejected
}

export interface FpWorkflowInstance {
  fp_workflowinstanceid?: string;
  fp_workflowtemplateid: string;
  fp_triggerid?: string;
  fp_contextjson: string;       // variable bag JSON
  fp_status: 1 | 2 | 3 | 4;   // 1=running, 2=suspended, 3=complete, 4=failed
  fp_startedat?: string;
  fp_endedat?: string;
}

export interface FpTenantConfig {
  fp_tenantconfigid?: string;
  fp_tenantid: string;          // AAD tenant GUID
  fp_enginebaseurl: string;
  fp_licensetier: 1 | 2 | 3;   // 1=trial, 2=standard, 3=enterprise
  fp_featureflagsjson?: string;
}

// Service Bus message payload sent when a form is submitted.
export interface WorkflowTriggerMessage {
  tenantId: string;
  formDefinitionId: string;
  formSubmissionId: string;
  submittedBy: string | null;
  submittedAt: string;
  valuesJson: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add api/src/shared/types.ts
git commit -m "feat(api): add fp_* entity TypeScript interfaces"
```

---

## Task 3: Extend Dataverse client with getRecord and upsertRecord

**Files:**
- Modify: `api/src/shared/dataverse.ts`
- Create: `api/src/shared/__tests__/dataverse.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `api/src/shared/__tests__/dataverse.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fetch globally before importing the module
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Set env vars before importing so isConfigured() returns true
process.env.DATAVERSE_URL = "https://test.crm.dynamics.com";
process.env.AZURE_TENANT_ID = "tenant-id";
process.env.AZURE_CLIENT_ID = "client-id";
process.env.AZURE_CLIENT_SECRET = "client-secret";

// Mock @azure/identity
vi.mock("@azure/identity", () => ({
  ClientSecretCredential: vi.fn().mockImplementation(() => ({
    getToken: vi.fn().mockResolvedValue({ token: "mock-token", expiresOnTimestamp: Date.now() + 3600_000 }),
  })),
}));

const { getRecord, upsertRecord } = await import("../dataverse");

beforeEach(() => {
  mockFetch.mockReset();
});

describe("getRecord", () => {
  it("returns parsed body on 200", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ fp_formdefinitionid: "abc", fp_title: "Test" }),
    });

    const result = await getRecord("fp_formdefinitions", "abc");
    expect(result).toEqual({ fp_formdefinitionid: "abc", fp_title: "Test" });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("fp_formdefinitions(abc)"),
      expect.any(Object)
    );
  });

  it("returns null on 404", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 404, text: async () => "Not Found" });
    const result = await getRecord("fp_formdefinitions", "missing");
    expect(result).toBeNull();
  });
});

describe("upsertRecord", () => {
  it("PATCHes the correct URL", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });

    await upsertRecord("fp_formdrafts", "draft-id", { fp_currentpageindex: 2 });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("fp_formdrafts(draft-id)"),
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("throws on non-ok response", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 400, text: async () => "Bad Request" });
    await expect(upsertRecord("fp_formdrafts", "id", {})).rejects.toThrow("HTTP 400");
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd api && npm test
```

Expected: `getRecord is not a function`, `upsertRecord is not a function`

- [ ] **Step 3: Append getRecord and upsertRecord to api/src/shared/dataverse.ts**

Add after the existing `queryRecords` function:

```typescript
/** Fetch a single record by GUID. Returns null on 404. */
export async function getRecord(
  entitySet: string,
  id: string
): Promise<Record<string, unknown> | null> {
  const res = await apiFetch(`${entitySet}(${id})`);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Dataverse get failed (HTTP ${res.status}): ${text}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/** Create or update a record by GUID (HTTP PATCH upsert). */
export async function upsertRecord(
  entitySet: string,
  id: string,
  record: Record<string, unknown>
): Promise<void> {
  const res = await apiFetch(`${entitySet}(${id})`, {
    method: "PATCH",
    body: JSON.stringify(record),
    headers: { "If-Match": "*" },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Dataverse upsert failed (HTTP ${res.status}): ${text}`);
  }
}
```

- [ ] **Step 4: Run tests — expect pass**

```bash
cd api && npm test
```

Expected: `✓ dataverse.test.ts (4 tests)`

- [ ] **Step 5: Commit**

```bash
git add api/src/shared/dataverse.ts api/src/shared/__tests__/dataverse.test.ts
git commit -m "feat(api): add getRecord and upsertRecord to Dataverse client"
```

---

## Task 4: Service Bus client

**Files:**
- Create: `api/src/shared/serviceBus.ts`
- Create: `api/src/shared/__tests__/serviceBus.test.ts`

- [ ] **Step 1: Write the failing test**

Create `api/src/shared/__tests__/serviceBus.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WorkflowTriggerMessage } from "../types";

const mockSendMessages = vi.fn().mockResolvedValue(undefined);
const mockSenderClose = vi.fn().mockResolvedValue(undefined);
const mockClientClose = vi.fn().mockResolvedValue(undefined);
const mockCreateSender = vi.fn().mockReturnValue({
  sendMessages: mockSendMessages,
  close: mockSenderClose,
});

vi.mock("@azure/service-bus", () => ({
  ServiceBusClient: vi.fn().mockImplementation(() => ({
    createSender: mockCreateSender,
    close: mockClientClose,
  })),
}));

process.env.SERVICE_BUS_CONNECTION = "Endpoint=sb://test.servicebus.windows.net/;SharedAccessKeyName=test;SharedAccessKey=key=";
process.env.SERVICE_BUS_QUEUE = "workflow-triggers";

const { enqueueWorkflowTrigger, isServiceBusConfigured } = await import("../serviceBus");

beforeEach(() => {
  mockSendMessages.mockClear();
  mockSenderClose.mockClear();
  mockClientClose.mockClear();
});

describe("isServiceBusConfigured", () => {
  it("returns true when env vars are set", () => {
    expect(isServiceBusConfigured()).toBe(true);
  });
});

describe("enqueueWorkflowTrigger", () => {
  it("sends a message with the correct body and closes the sender", async () => {
    const msg: WorkflowTriggerMessage = {
      tenantId: "tenant-123",
      formDefinitionId: "form-abc",
      formSubmissionId: "sub-xyz",
      submittedBy: "user@example.com",
      submittedAt: "2026-05-29T00:00:00Z",
      valuesJson: "{}",
    };

    await enqueueWorkflowTrigger(msg);

    expect(mockSendMessages).toHaveBeenCalledWith({
      body: msg,
      contentType: "application/json",
      subject: "form.submitted",
    });
    expect(mockSenderClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test — expect failure**

```bash
cd api && npm test
```

Expected: `Cannot find module '../serviceBus'`

- [ ] **Step 3: Create api/src/shared/serviceBus.ts**

```typescript
import { ServiceBusClient } from "@azure/service-bus";
import type { WorkflowTriggerMessage } from "./types";

const connectionString = process.env.SERVICE_BUS_CONNECTION;
const queueName = process.env.SERVICE_BUS_QUEUE ?? "workflow-triggers";

export function isServiceBusConfigured(): boolean {
  return Boolean(connectionString);
}

export async function enqueueWorkflowTrigger(message: WorkflowTriggerMessage): Promise<void> {
  if (!connectionString) {
    console.log("[mock service-bus] would enqueue:", message);
    return;
  }
  const client = new ServiceBusClient(connectionString);
  const sender = client.createSender(queueName);
  try {
    await sender.sendMessages({
      body: message,
      contentType: "application/json",
      subject: "form.submitted",
    });
  } finally {
    await sender.close();
    await client.close();
  }
}
```

- [ ] **Step 4: Run tests — expect pass**

```bash
cd api && npm test
```

Expected: `✓ serviceBus.test.ts (2 tests)`

- [ ] **Step 5: Commit**

```bash
git add api/src/shared/serviceBus.ts api/src/shared/__tests__/serviceBus.test.ts
git commit -m "feat(api): Service Bus client with enqueueWorkflowTrigger"
```

---

## Task 5: Wire Service Bus into the submit function

**Files:**
- Modify: `api/src/functions/submit.ts`
- Create: `api/src/functions/__tests__/submit.test.ts`

- [ ] **Step 1: Write failing tests**

Create `api/src/functions/__tests__/submit.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest, InvocationContext } from "@azure/functions";

vi.mock("../../shared/formsStore", () => ({ getForm: vi.fn() }));
vi.mock("../../shared/dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  createRecord: vi.fn(),
}));
vi.mock("../../shared/serviceBus", () => ({
  isServiceBusConfigured: vi.fn().mockReturnValue(false),
  enqueueWorkflowTrigger: vi.fn(),
}));
vi.mock("../../shared/principal", () => ({
  getPrincipal: vi.fn().mockReturnValue(null),
}));

const { getForm } = await import("../../shared/formsStore");
const { enqueueWorkflowTrigger } = await import("../../shared/serviceBus");
const { submit } = await import("../submit");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

function makeRequest(body: unknown, params: Record<string, string> = {}): HttpRequest {
  return {
    params,
    query: new URLSearchParams(),
    headers: { get: () => null },
    json: async () => body,
  } as unknown as HttpRequest;
}

beforeEach(() => vi.clearAllMocks());

describe("submit", () => {
  it("returns 404 when form not found", async () => {
    vi.mocked(getForm).mockResolvedValue(null);
    const res = await submit(makeRequest({}, { id: "missing" }), mockCtx);
    expect(res.status).toBe(404);
  });

  it("returns 400 for missing required fields", async () => {
    vi.mocked(getForm).mockResolvedValue({
      id: "test", title: "Test",
      dataverse: { table: "contact", map: { name: "fullname" } },
      pages: [{ id: "p1", fields: [{ id: "name", type: "text", validation: { required: true } }] }],
    } as never);
    const res = await submit(makeRequest({}, { id: "test" }), mockCtx);
    expect(res.status).toBe(400);
    expect((res.jsonBody as { error: string }).error).toContain("Missing required fields");
  });

  it("returns 200 with mock id in local dev mode", async () => {
    vi.mocked(getForm).mockResolvedValue({
      id: "test", title: "Test",
      dataverse: { table: "contact", map: { name: "fullname" } },
      pages: [{ id: "p1", fields: [{ id: "name", type: "text" }] }],
    } as never);
    const res = await submit(makeRequest({ name: "Jane" }, { id: "test" }), mockCtx);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { mock: boolean }).mock).toBe(true);
  });

  it("does not call enqueueWorkflowTrigger when Service Bus not configured", async () => {
    vi.mocked(getForm).mockResolvedValue({
      id: "test", title: "Test",
      dataverse: { table: "contact", map: {} },
      pages: [],
    } as never);
    await submit(makeRequest({}, { id: "test" }), mockCtx);
    expect(enqueueWorkflowTrigger).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd api && npm test
```

Expected: `submit is not exported`

- [ ] **Step 3: Replace api/src/functions/submit.ts**

```typescript
import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getForm, type StoredForm } from "../shared/formsStore";
import { isConfigured, createRecord } from "../shared/dataverse";
import { getPrincipal } from "../shared/principal";
import { isServiceBusConfigured, enqueueWorkflowTrigger } from "../shared/serviceBus";
import type { WorkflowTriggerMessage } from "../shared/types";

function pluralize(logicalName: string): string {
  if (/[^aeiou]y$/.test(logicalName)) return logicalName.replace(/y$/, "ies");
  if (/(s|x|z|ch|sh)$/.test(logicalName)) return `${logicalName}es`;
  return `${logicalName}s`;
}

function findMissingRequired(form: StoredForm, values: Record<string, unknown>): string[] {
  const missing: string[] = [];
  for (const page of form.pages) {
    for (const f of page.fields) {
      if (f.type === "section") continue;
      if (f.validation?.required) {
        const v = values[f.id];
        if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) {
          missing.push(f.id);
        }
      }
    }
  }
  return missing;
}

export async function submit(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id;
  const form = await getForm(id);
  if (!form) return { status: 404, jsonBody: { error: `Form "${id}" not found` } };

  const principal = getPrincipal(req);
  if (form.auth?.mode === "entra" && !principal) {
    return { status: 401, jsonBody: { error: "Authentication required" } };
  }

  let values: Record<string, unknown>;
  try {
    values = (await req.json()) as Record<string, unknown>;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  }

  const missing = findMissingRequired(form, values);
  if (missing.length) {
    return { status: 400, jsonBody: { error: `Missing required fields: ${missing.join(", ")}` } };
  }

  if (!form.dataverse) {
    return { status: 400, jsonBody: { error: "Form has no Dataverse target configured" } };
  }

  const record: Record<string, unknown> = {};
  for (const [fieldId, column] of Object.entries(form.dataverse.map)) {
    if (values[fieldId] !== undefined) record[column] = values[fieldId];
  }

  let submissionId: string;

  if (!isConfigured()) {
    submissionId = `mock-${id}-${Date.now()}`;
    ctx.log(`[mock submit] ${form.dataverse.table}`, record, "submitter:", principal?.userDetails);
  } else {
    try {
      const entitySet = pluralize(form.dataverse.table);
      submissionId = await createRecord(entitySet, record);
      ctx.log(`Created ${entitySet} ${submissionId} for form ${id}`);
    } catch (err) {
      ctx.error(err);
      return { status: 502, jsonBody: { error: "Failed to write to Dataverse" } };
    }
  }

  if (isServiceBusConfigured()) {
    const message: WorkflowTriggerMessage = {
      tenantId: process.env.AZURE_TENANT_ID ?? "local",
      formDefinitionId: id,
      formSubmissionId: submissionId,
      submittedBy: principal?.userId ?? null,
      submittedAt: new Date().toISOString(),
      valuesJson: JSON.stringify(values),
    };
    try {
      await enqueueWorkflowTrigger(message);
      ctx.log(`Enqueued workflow trigger for submission ${submissionId}`);
    } catch (err) {
      // Non-fatal: submission is persisted; workflow will be retried via dead-letter sweep.
      ctx.error("Service Bus enqueue failed (submission persisted):", err);
    }
  }

  return { status: 200, jsonBody: { id: submissionId, mock: !isConfigured() } };
}

app.http("submit", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "submit/{id}",
  handler: submit,
});
```

- [ ] **Step 4: Run tests — expect pass**

```bash
cd api && npm test
```

Expected: `✓ submit.test.ts (4 tests)`

- [ ] **Step 5: Commit**

```bash
git add api/src/functions/submit.ts api/src/functions/__tests__/submit.test.ts
git commit -m "feat(api): enqueue Service Bus message on form submit"
```

---

## Task 6: Draft save and get endpoints

**Files:**
- Create: `api/src/functions/draft.ts`
- Create: `api/src/functions/__tests__/draft.test.ts`

- [ ] **Step 1: Write failing tests**

Create `api/src/functions/__tests__/draft.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest, InvocationContext } from "@azure/functions";

vi.mock("../../shared/dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  queryRecords: vi.fn().mockResolvedValue([]),
  createRecord: vi.fn().mockResolvedValue("new-draft-id"),
  upsertRecord: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../shared/principal", () => ({
  getPrincipal: vi.fn().mockReturnValue({
    userId: "user-abc",
    userDetails: "user@test.com",
    identityProvider: "aad",
    userRoles: [],
  }),
}));

const { queryRecords, createRecord } = await import("../../shared/dataverse");
const { getDraft, saveDraft } = await import("../draft");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

function makeRequest(body?: unknown, params: Record<string, string> = {}, method = "GET"): HttpRequest {
  return {
    method,
    params,
    query: new URLSearchParams(),
    headers: { get: () => null },
    json: async () => body,
  } as unknown as HttpRequest;
}

beforeEach(() => vi.clearAllMocks());

describe("getDraft", () => {
  it("returns 404 when no draft exists in local dev mode", async () => {
    const res = await getDraft(makeRequest(undefined, { formId: "form-1" }), mockCtx);
    expect(res.status).toBe(404);
  });

  it("returns draft when one exists (Dataverse configured)", async () => {
    const { isConfigured } = await import("../../shared/dataverse");
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(queryRecords).mockResolvedValue([
      { fp_formdraftid: "draft-1", fp_valuesjson: '{"name":"Jane"}', fp_currentpageindex: 1 },
    ]);
    const res = await getDraft(makeRequest(undefined, { formId: "form-1" }), mockCtx);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { id: string }).id).toBe("draft-1");
    vi.mocked(isConfigured).mockReturnValue(false);
  });
});

describe("saveDraft", () => {
  it("returns mock id in local dev mode", async () => {
    const res = await saveDraft(
      makeRequest({ pageIndex: 0, values: { name: "Jane" } }, { formId: "form-1" }, "POST"),
      mockCtx
    );
    expect(res.status).toBe(200);
    expect((res.jsonBody as { id: string }).id).toContain("mock-draft-");
  });

  it("creates a new draft when none exists (Dataverse configured)", async () => {
    const { isConfigured } = await import("../../shared/dataverse");
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(queryRecords).mockResolvedValue([]);
    const res = await saveDraft(
      makeRequest({ pageIndex: 0, values: { name: "Jane" } }, { formId: "form-1" }, "POST"),
      mockCtx
    );
    expect(res.status).toBe(200);
    expect(createRecord).toHaveBeenCalledWith(
      "fp_formdrafts",
      expect.objectContaining({ fp_formdefinitionid: "form-1", fp_currentpageindex: 0 })
    );
    vi.mocked(isConfigured).mockReturnValue(false);
  });
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
cd api && npm test
```

Expected: `Cannot find module '../draft'`

- [ ] **Step 3: Create api/src/functions/draft.ts**

```typescript
import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { isConfigured, queryRecords, createRecord, upsertRecord } from "../shared/dataverse";
import { getPrincipal } from "../shared/principal";

const DRAFT_EXPIRY_DAYS = 30;

function draftExpiresAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + DRAFT_EXPIRY_DAYS);
  return d.toISOString();
}

export async function getDraft(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const formId = req.params.formId;
  const principal = getPrincipal(req);
  const userId = principal?.userId ?? "anonymous";

  if (!isConfigured()) {
    ctx.log(`[mock] getDraft formId=${formId} userId=${userId}`);
    return { status: 404, jsonBody: { error: "No draft found" } };
  }

  try {
    const rows = await queryRecords(
      "fp_formdrafts",
      `$filter=fp_formdefinitionid eq '${formId}' and fp_assignedto eq '${userId}' and fp_status eq 1&$orderby=fp_lastsavedat desc&$top=1`
    );
    if (!rows.length) return { status: 404, jsonBody: { error: "No draft found" } };

    const draft = rows[0];
    return {
      status: 200,
      jsonBody: {
        id: draft.fp_formdraftid,
        pageIndex: draft.fp_currentpageindex,
        values: JSON.parse(String(draft.fp_valuesjson ?? "{}")),
        lastSavedAt: draft.fp_lastsavedat,
      },
    };
  } catch (err) {
    ctx.error(err);
    return { status: 502, jsonBody: { error: "Failed to retrieve draft" } };
  }
}

export async function saveDraft(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const formId = req.params.formId;
  const principal = getPrincipal(req);
  const userId = principal?.userId ?? "anonymous";

  let body: { pageIndex: number; values: Record<string, unknown> };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  }

  if (!isConfigured()) {
    ctx.log(`[mock] saveDraft formId=${formId} page=${body.pageIndex}`);
    return { status: 200, jsonBody: { id: `mock-draft-${formId}` } };
  }

  try {
    const existing = await queryRecords(
      "fp_formdrafts",
      `$filter=fp_formdefinitionid eq '${formId}' and fp_assignedto eq '${userId}' and fp_status eq 1&$top=1`
    );

    const record = {
      fp_formdefinitionid: formId,
      fp_assignedto: userId,
      fp_currentpageindex: body.pageIndex,
      fp_valuesjson: JSON.stringify(body.values),
      fp_lastsavedat: new Date().toISOString(),
      fp_expiresat: draftExpiresAt(),
      fp_status: 1,
    };

    let draftId: string;
    if (existing.length) {
      draftId = String(existing[0].fp_formdraftid);
      await upsertRecord("fp_formdrafts", draftId, record);
    } else {
      draftId = await createRecord("fp_formdrafts", record);
    }

    return { status: 200, jsonBody: { id: draftId } };
  } catch (err) {
    ctx.error(err);
    return { status: 502, jsonBody: { error: "Failed to save draft" } };
  }
}

app.http("getDraft", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "drafts/{formId}",
  handler: getDraft,
});

app.http("saveDraft", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "drafts/{formId}",
  handler: saveDraft,
});
```

- [ ] **Step 4: Run tests — expect pass**

```bash
cd api && npm test
```

Expected: `✓ draft.test.ts (4 tests)`

- [ ] **Step 5: Commit**

```bash
git add api/src/functions/draft.ts api/src/functions/__tests__/draft.test.ts
git commit -m "feat(api): draft save and get endpoints"
```

---

## Task 7: Update local.settings.json.example

**Files:**
- Modify: `api/local.settings.json.example`

- [ ] **Step 1: Replace contents of api/local.settings.json.example**

```json
{
  "IsEncrypted": false,
  "Values": {
    "AzureWebJobsStorage": "UseDevelopmentStorage=true",
    "FUNCTIONS_WORKER_RUNTIME": "node",
    "DATAVERSE_URL": "",
    "AZURE_TENANT_ID": "",
    "AZURE_CLIENT_ID": "",
    "AZURE_CLIENT_SECRET": "",
    "SERVICE_BUS_CONNECTION": "",
    "SERVICE_BUS_QUEUE": "workflow-triggers"
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add api/local.settings.json.example
git commit -m "chore(api): add SERVICE_BUS_CONNECTION to local settings example"
```

---

## Task 8: PCF control scaffold

**Files:**
- Create: `pcf/package.json`
- Create: `pcf/tsconfig.json`
- Create: `pcf/FormRendererControl/ControlManifest.Input.xml`
- Create: `pcf/FormRendererControl/index.ts`

**Prerequisite:** `pac` CLI installed. Verify with `pac --version`. Install via `npm install -g pac` or the Power Platform Tools VS Code extension.

- [ ] **Step 1: Create pcf/package.json**

```json
{
  "name": "forms-platform-pcf",
  "version": "1.0.0",
  "description": "PCF control wrapping the Forms Platform React renderer",
  "scripts": {
    "build": "pcf-scripts build",
    "clean": "pcf-scripts clean",
    "rebuild": "pcf-scripts rebuild",
    "start": "pcf-scripts start watch"
  },
  "dependencies": {
    "@fluentui/react-components": "^9.54.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-hook-form": "^7.53.0"
  },
  "devDependencies": {
    "@types/node": "^20.16.5",
    "@types/react": "^18.3.11",
    "@types/react-dom": "^18.3.0",
    "pcf-scripts": "^1",
    "pcf-start": "^1",
    "typescript": "^5.6.2"
  }
}
```

- [ ] **Step 2: Create pcf/tsconfig.json**

```json
{
  "extends": "./node_modules/pcf-scripts/tsconfig_base.json",
  "compilerOptions": {
    "typeRoots": ["node_modules/@types"],
    "jsx": "react",
    "target": "ES6",
    "lib": ["ES6", "DOM"],
    "outDir": "out/controls/FormRendererControl"
  },
  "include": ["FormRendererControl/**/*"]
}
```

- [ ] **Step 3: Create pcf/FormRendererControl/ControlManifest.Input.xml**

```xml
<?xml version="1.0" encoding="utf-8"?>
<manifest>
  <control namespace="FormsPlatform" constructor="FormRendererControl"
           version="1.0.0" display-name-key="FormRenderer"
           description-key="FormRendererDescription" control-type="standard">

    <property name="formDefinitionId" display-name-key="FormDefinitionId"
              description-key="FormDefinitionIdDesc" of-type="SingleLine.Text"
              usage="input" required="true" />

    <property name="submissionId" display-name-key="SubmissionId"
              description-key="SubmissionIdDesc" of-type="SingleLine.Text"
              usage="bound" required="false" />

    <property name="theme" display-name-key="Theme"
              description-key="ThemeDesc" of-type="Multiple"
              usage="input" required="false" />

    <event name="OnSubmit" display-name-key="OnSubmit"
           description-key="OnSubmitDesc" />

    <resources>
      <code path="index.ts" order="1" />
    </resources>
  </control>
</manifest>
```

- [ ] **Step 4: Create pcf/FormRendererControl/index.ts**

```typescript
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";

// Sprint 1 renders a placeholder. Sprint 5 replaces this with the full
// MS-FormsEngine renderer imported as a shared library.
function FormRendererPlaceholder(props: {
  formDefinitionId: string;
  onSubmit: (submissionId: string) => void;
}): React.ReactElement {
  return React.createElement(
    "div",
    {
      style: {
        padding: "1.5rem",
        fontFamily: "Segoe UI, sans-serif",
        border: "1px solid #D9DDE5",
        borderRadius: "4px",
        color: "#111827",
      },
    },
    React.createElement("p", null, `Form: ${props.formDefinitionId}`),
    React.createElement(
      "p",
      { style: { color: "#5F6B7A", fontSize: "0.875rem" } },
      "PCF scaffold active — Sprint 5 wires the full renderer."
    )
  );
}

export class FormRendererControl
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;
  private notifyOutputChanged!: () => void;
  private submissionId: string | undefined;

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.container = container;
    this.notifyOutputChanged = notifyOutputChanged;
    this.renderReact(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.renderReact(context);
  }

  private renderReact(context: ComponentFramework.Context<IInputs>): void {
    const formDefinitionId = context.parameters.formDefinitionId.raw ?? "";

    ReactDOM.render(
      React.createElement(FormRendererPlaceholder, {
        formDefinitionId,
        onSubmit: (id: string) => {
          this.submissionId = id;
          this.notifyOutputChanged();
          context.events.OnSubmit();
        },
      }),
      this.container
    );
  }

  public getOutputs(): IOutputs {
    return { submissionId: this.submissionId };
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}
```

- [ ] **Step 5: Install PCF dependencies**

```bash
cd pcf && npm install
```

Expected: packages installed without errors.

- [ ] **Step 6: Commit**

```bash
git add pcf/
git commit -m "feat(pcf): scaffold FormRendererControl PCF control"
```

---

## Task 9: Custom Connector OpenAPI definition

**Files:**
- Create: `connector/apiDefinition.swagger.json`

- [ ] **Step 1: Create connector/apiDefinition.swagger.json**

```json
{
  "swagger": "2.0",
  "info": {
    "title": "Forms Platform",
    "description": "Form submission, retrieval, and draft management for the Forms Platform.",
    "version": "1.0.0"
  },
  "host": "YOUR_FUNCTIONS_APP.azurewebsites.net",
  "basePath": "/api",
  "schemes": ["https"],
  "consumes": ["application/json"],
  "produces": ["application/json"],
  "securityDefinitions": {
    "oauth2_auth": {
      "type": "oauth2",
      "flow": "accessCode",
      "authorizationUrl": "https://login.microsoftonline.com/common/oauth2/authorize",
      "tokenUrl": "https://login.microsoftonline.com/common/oauth2/token",
      "scopes": {
        "https://YOUR_FUNCTIONS_APP.azurewebsites.net/user_impersonation": "Access Forms Platform API"
      }
    }
  },
  "security": [{ "oauth2_auth": ["https://YOUR_FUNCTIONS_APP.azurewebsites.net/user_impersonation"] }],
  "paths": {
    "/forms/{id}": {
      "get": {
        "summary": "Get form definition",
        "operationId": "GetFormDefinition",
        "parameters": [
          { "name": "id", "in": "path", "required": true, "type": "string" }
        ],
        "responses": {
          "200": {
            "description": "Form definition",
            "schema": {
              "type": "object",
              "properties": {
                "id": { "type": "string" },
                "title": { "type": "string" },
                "pages": { "type": "array", "items": { "type": "object" } }
              }
            }
          },
          "404": { "description": "Form not found" }
        }
      }
    },
    "/submit/{id}": {
      "post": {
        "summary": "Submit form",
        "operationId": "SubmitForm",
        "parameters": [
          { "name": "id", "in": "path", "required": true, "type": "string" },
          {
            "name": "body", "in": "body", "required": true,
            "schema": { "type": "object", "additionalProperties": true }
          }
        ],
        "responses": {
          "200": {
            "description": "Submission accepted",
            "schema": {
              "type": "object",
              "properties": {
                "id": { "type": "string" },
                "mock": { "type": "boolean" }
              }
            }
          },
          "400": { "description": "Validation error" },
          "401": { "description": "Authentication required" },
          "502": { "description": "Dataverse write failed" }
        }
      }
    },
    "/drafts/{formId}": {
      "get": {
        "summary": "Get form draft",
        "operationId": "GetFormDraft",
        "parameters": [
          { "name": "formId", "in": "path", "required": true, "type": "string" }
        ],
        "responses": {
          "200": {
            "description": "Draft found",
            "schema": {
              "type": "object",
              "properties": {
                "id": { "type": "string" },
                "pageIndex": { "type": "integer" },
                "values": { "type": "object", "additionalProperties": true },
                "lastSavedAt": { "type": "string", "format": "date-time" }
              }
            }
          },
          "404": { "description": "No draft found" }
        }
      },
      "post": {
        "summary": "Save form draft",
        "operationId": "SaveFormDraft",
        "parameters": [
          { "name": "formId", "in": "path", "required": true, "type": "string" },
          {
            "name": "body", "in": "body", "required": true,
            "schema": {
              "type": "object",
              "required": ["pageIndex", "values"],
              "properties": {
                "pageIndex": { "type": "integer" },
                "values": { "type": "object", "additionalProperties": true }
              }
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Draft saved",
            "schema": {
              "type": "object",
              "properties": { "id": { "type": "string" } }
            }
          }
        }
      }
    },
    "/lookup/{key}": {
      "get": {
        "summary": "Get lookup options",
        "operationId": "GetLookupOptions",
        "parameters": [
          { "name": "key", "in": "path", "required": true, "type": "string" },
          { "name": "q", "in": "query", "required": false, "type": "string" },
          { "name": "parent", "in": "query", "required": false, "type": "string" }
        ],
        "responses": {
          "200": {
            "description": "Options list",
            "schema": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "value": { "type": "string" },
                  "label": { "type": "string" }
                }
              }
            }
          },
          "404": { "description": "Unknown lookup key" }
        }
      }
    }
  }
}
```

- [ ] **Step 2: Replace `YOUR_FUNCTIONS_APP` with your actual Azure Functions app hostname before importing into Power Platform.**

- [ ] **Step 3: Commit**

```bash
git add connector/
git commit -m "feat(connector): Custom Connector OpenAPI definition"
```

---

## Task 10: Full test suite and build verification

- [ ] **Step 1: Run all API tests**

```bash
cd api && npm test
```

Expected:
```
✓ src/shared/__tests__/dataverse.test.ts (4 tests)
✓ src/shared/__tests__/serviceBus.test.ts (2 tests)
✓ src/functions/__tests__/submit.test.ts (4 tests)
✓ src/functions/__tests__/draft.test.ts (4 tests)

Test Files  4 passed (4)
Tests       14 passed (14)
```

- [ ] **Step 2: Build the API**

```bash
cd api && npm run build
```

Expected: no TypeScript errors.

- [ ] **Step 3: Build the React app**

```bash
cd /path/to/MS-FormsEngine && npm run build
```

Expected: no TypeScript errors, `dist/` produced.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore: Sprint 1 complete — Service Bus, drafts, PCF scaffold, Custom Connector"
```

---

## Sprint 1 done checklist

- [ ] 14 tests passing across 4 test files
- [ ] `api/` TypeScript build clean
- [ ] Root React app build clean
- [ ] `api/local.settings.json.example` has `SERVICE_BUS_CONNECTION`
- [ ] `connector/apiDefinition.swagger.json` committed
- [ ] `pcf/` scaffold committed
- [ ] Dataverse tables created in target environment (or deferred if no environment configured yet)
