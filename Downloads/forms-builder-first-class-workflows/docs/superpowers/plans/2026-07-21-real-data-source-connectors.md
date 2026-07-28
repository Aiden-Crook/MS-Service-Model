# Real Data Source Connectors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every connector type in the Form Data Source admin UI (PostgreSQL, MySQL, SQL Server, Supabase, API, GraphQL, CSV, JSON, XML) actually connect, discover schema, and execute for real — Supabase/API/CSV-fetch already work from a prior session; this plan covers the rest.

**Architecture:** Extend `IntegrationService` (`apps/backend/src/services/integration.service.ts`) to dispatch into new, focused connector modules under `apps/backend/src/services/data-connectors/` for JSON/XML/GraphQL/Postgres/MySQL/SQL Server, rather than growing the existing 1000+ line file further inline. SQL query execution is parameterized end-to-end; the public (unauthenticated) execute path is hardened to stop trusting client-supplied config/query text. All connector credentials get encrypted at rest.

**Tech Stack:** Node/Express/TypeScript backend, Prisma/Postgres, Next.js/React frontend, Jest for tests, `pg`/`mysql2`/`mssql` as new SQL drivers, `fast-xml-parser` (already installed) for XML.

## Global Constraints

- No connection pooling in this pass — short-lived connections only (open, query, close).
- No host/IP allowlisting for admin-configured connections in this pass.
- SQL identifiers (table/column names) are validated against a strict `^[A-Za-z_][A-Za-z0-9_]*$` pattern before being interpolated into SQL text — never accept arbitrary identifier strings unchecked.
- SQL query *values* are always bound as driver parameters — never string-concatenated into SQL text.
- For the public (unauthenticated) `/data-sources/:id/execute` path with a `database`-type source in query mode, the SQL template comes from the server-loaded, published form schema — never from the client request body.
- Every new sensitive config key (see Task 5's `SENSITIVE_CONFIG_KEYS` list) must be encrypted at rest via `encryptSensitiveFields`/`decryptSensitiveFields`.
- Existing, already-shipped behavior (REST API `fetchData`'s response normalization, CSV `fetchData`) must not change — only additive changes for new types.

---

### Task 1: Shared row-normalizer + JSON file support

**Files:**
- Create: `apps/backend/src/services/data-connectors/row-normalizer.ts`
- Create: `apps/backend/src/services/data-connectors/__tests__/row-normalizer.test.ts`
- Modify: `apps/backend/src/services/integration.service.ts:342` (`fetchData`, add `json` branch before the final unsupported-type fallthrough)
- Modify: `apps/backend/src/services/integration.service.ts:585` (`discoverSchema`, add `json` branch)

**Interfaces:**
- Produces: `normalizeRows(data: unknown): Record<string, any>[]` — exported from `row-normalizer.ts`. Given a bare array, returns it. Given an object with a property whose value is an array, returns that array. Given any other object, returns `[data]`. Given anything else (primitive/null/undefined), returns `[]`.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/backend/src/services/data-connectors/__tests__/row-normalizer.test.ts
import { normalizeRows } from '../row-normalizer';

describe('normalizeRows', () => {
  it('returns a bare array as-is', () => {
    expect(normalizeRows([{ id: 1 }, { id: 2 }])).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('unwraps the first array-valued property of a wrapped object', () => {
    expect(normalizeRows({ total: 2, products: [{ id: 1 }, { id: 2 }] }))
      .toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('wraps a plain object with no array property as a single row', () => {
    expect(normalizeRows({ id: 1, name: 'Alice' })).toEqual([{ id: 1, name: 'Alice' }]);
  });

  it('returns an empty array for null, undefined, or primitives', () => {
    expect(normalizeRows(null)).toEqual([]);
    expect(normalizeRows(undefined)).toEqual([]);
    expect(normalizeRows('hello')).toEqual([]);
    expect(normalizeRows(42)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest row-normalizer -v`
Expected: FAIL with "Cannot find module '../row-normalizer'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// apps/backend/src/services/data-connectors/row-normalizer.ts
export function normalizeRows(data: unknown): Record<string, any>[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (data && typeof data === 'object') {
    const arrayProp = Object.values(data as Record<string, unknown>).find(Array.isArray);
    if (arrayProp) return arrayProp as Record<string, any>[];
    return [data as Record<string, any>];
  }

  return [];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest row-normalizer -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Add JSON support to `fetchData` and `discoverSchema`**

In `apps/backend/src/services/integration.service.ts`, add the import near the top (after the existing `import path from 'path';` at line 10):

```typescript
import { normalizeRows } from './data-connectors/row-normalizer';
```

In `fetchData` (currently starts at line 342), find the CSV branch guard at line ~378
(`if (type === 'csv' || (type === 'file' && config.subType === 'csv')) {`) and add a new
branch immediately before it:

```typescript
      if (type === 'file' && config.subType === 'json') {
        const baseUrl = config.url;
        if (!baseUrl) throw new AppError('File URL is required', 400);

        try {
          const response = await axios.get(baseUrl);
          return normalizeRows(response.data);
        } catch (error: any) {
          logger.error(`Failed to fetch JSON file: ${baseUrl}`, { error: error.message });
          throw new AppError(`Failed to fetch JSON file: ${error.message}`, 502);
        }
      }

```

In `discoverSchema` (currently starts at line 585), find the CSV branch guard at line ~600
(`if (type === 'csv' || (type === 'file' && config.subType === 'csv')) {`) and add a new
branch immediately before it:

```typescript
    if (type === 'file' && config.subType === 'json') {
      let rows: any[] = [];
      try {
        rows = await this.fetchData(integrationId, userId, {}, overrideConfig);
      } catch (e) {
        logger.error('Failed to discover JSON schema', e);
        throw new Error('Failed to read JSON file for schema discovery');
      }

      if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
        return { entities: [] };
      }

      const fields = Object.keys(rows[0]).map(key => ({
        name: key,
        label: key,
        type: Array.isArray(rows[0][key]) ? 'array' : typeof rows[0][key]
      }));

      return {
        entities: [
          {
            name: 'main',
            label: path.basename(config.url || 'JSON File'),
            type: 'table',
            fields
          }
        ]
      };
    }

```

(Note: this fetches inside its own try/catch — re-throwing a real error if the fetch/parse
itself fails — then checks for an empty-but-reachable result *outside* the try, matching the
existing `csv` branch's convention of distinguishing "file is empty" from "fetch failed" rather
than swallowing both into `{ entities: [] }`.)

- [ ] **Step 6: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS (no regressions; new row-normalizer tests included)

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/services/data-connectors/row-normalizer.ts apps/backend/src/services/data-connectors/__tests__/row-normalizer.test.ts apps/backend/src/services/integration.service.ts
git commit -m "feat: add JSON file data source support"
```

---

### Task 2: XML file support

**Files:**
- Modify: `apps/backend/src/services/integration.service.ts` (import `fast-xml-parser`; add `xml` branches to `fetchData` and `discoverSchema` next to the JSON branches added in Task 1)
- Create: `apps/backend/src/services/data-connectors/__tests__/xml-parsing.test.ts`

**Interfaces:**
- Consumes: `normalizeRows` from Task 1.

- [ ] **Step 1: Write the failing test** (tests the parse+normalize combination directly, since `fast-xml-parser` itself is a trusted third-party dependency — no need to re-test its internals)

```typescript
// apps/backend/src/services/data-connectors/__tests__/xml-parsing.test.ts
import { XMLParser } from 'fast-xml-parser';
import { normalizeRows } from '../row-normalizer';

describe('XML file parsing + normalization', () => {
  it('parses a list of repeated elements into rows', () => {
    const xml = `
      <users>
        <user><id>1</id><name>Alice</name></user>
        <user><id>2</id><name>Bob</name></user>
      </users>
    `;
    const parser = new XMLParser();
    const parsed = parser.parse(xml);
    const rows = normalizeRows(parsed.users);

    expect(rows).toEqual([
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' }
    ]);
  });

  it('parses a single top-level element into one row', () => {
    const xml = `<user><id>1</id><name>Alice</name></user>`;
    const parser = new XMLParser();
    const parsed = parser.parse(xml);
    const rows = normalizeRows(parsed.user);

    expect(rows).toEqual([{ id: 1, name: 'Alice' }]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest xml-parsing -v`
Expected: FAIL — `parsed.users` is a single object with a `user` array property under it in
`fast-xml-parser`'s default output shape (`{ users: { user: [...] } }`), so `normalizeRows(parsed.users)`
needs the nested `.user` array, not `parsed.users` itself. This confirms how the real integration
code must navigate the parsed structure (see Step 3).

- [ ] **Step 3: Fix the test to match fast-xml-parser's actual output shape, then add the XML branches**

Update the test file's first case:

```typescript
  it('parses a list of repeated elements into rows', () => {
    const xml = `
      <users>
        <user><id>1</id><name>Alice</name></user>
        <user><id>2</id><name>Bob</name></user>
      </users>
    `;
    const parser = new XMLParser();
    const parsed = parser.parse(xml);
    // fast-xml-parser nests repeated siblings under their shared tag name
    const rows = normalizeRows(parsed.users);

    expect(rows).toEqual([
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' }
    ]);
  });
```

Run: `cd apps/backend && npx jest xml-parsing -v`
Expected: PASS — because `normalizeRows` already unwraps the first array-valued property
(`parsed.users.user`), the existing Task 1 implementation handles this shape correctly with no
changes needed.

Now add the XML branches to `apps/backend/src/services/integration.service.ts`. Add the import
near the top (after the `row-normalizer` import added in Task 1):

```typescript
import { XMLParser } from 'fast-xml-parser';
```

In `fetchData`, immediately after the `json` branch added in Task 1:

```typescript
      if (type === 'file' && config.subType === 'xml') {
        const baseUrl = config.url;
        if (!baseUrl) throw new AppError('File URL is required', 400);

        try {
          const response = await axios.get(baseUrl, { responseType: 'text' });
          const parser = new XMLParser();
          const parsed = parser.parse(response.data);
          return normalizeRows(parsed);
        } catch (error: any) {
          logger.error(`Failed to fetch XML file: ${baseUrl}`, { error: error.message });
          throw new AppError(`Failed to fetch XML file: ${error.message}`, 502);
        }
      }

```

In `discoverSchema`, immediately after the `json` branch added in Task 1:

```typescript
    if (type === 'file' && config.subType === 'xml') {
      let rows: any[] = [];
      try {
        rows = await this.fetchData(integrationId, userId, {}, overrideConfig);
      } catch (e) {
        logger.error('Failed to discover XML schema', e);
        throw new Error('Failed to read XML file for schema discovery');
      }

      if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
        return { entities: [] };
      }

      const fields = Object.keys(rows[0]).map(key => ({
        name: key,
        label: key,
        type: Array.isArray(rows[0][key]) ? 'array' : typeof rows[0][key]
      }));

      return {
        entities: [
          {
            name: 'main',
            label: path.basename(config.url || 'XML File'),
            type: 'table',
            fields
          }
        ]
      };
    }

```

(Same convention as the JSON branch: the fetch runs inside its own try/catch and re-throws a
real error on failure; the empty-vs-populated check happens outside the try, matching the `csv`
branch.)

- [ ] **Step 4: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/services/integration.service.ts apps/backend/src/services/data-connectors/__tests__/xml-parsing.test.ts
git commit -m "feat: add XML file data source support"
```

---

### Task 3: Real CSV test-connection check

**Files:**
- Modify: `apps/backend/src/services/integration.service.ts` (the `activeType === 'csv'` branch inside `testConnection`, currently `return { success: true, message: 'CSV Configuration valid' };`)

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing new (behavioral fix only).

- [ ] **Step 1: Locate and replace the trivial CSV check**

Find this exact block in `testConnection` (`apps/backend/src/services/integration.service.ts`):

```typescript
      } else if (activeType === 'csv') {
         return { success: true, message: 'CSV Configuration valid' };
```

Replace with:

```typescript
      } else if (activeType === 'csv') {
        if (!config.url) {
          return { success: false, message: 'File URL is required' };
        }
        try {
          const response = await axios.get(config.url, { responseType: 'text' });
          const firstLine = String(response.data).split('\n')[0]?.trim();
          if (!firstLine) {
            return { success: false, message: 'CSV file appears to be empty' };
          }
          return { success: true, message: `Connected successfully (found header: ${firstLine.slice(0, 80)})` };
        } catch (error: any) {
          return { success: false, message: `Failed to fetch CSV file: ${error.message}` };
        }
      } else if (activeType === 'supabase' || config.subType === 'supabase') {
```

(leave everything from `} else if (activeType === 'supabase' ...` onward untouched — that block
already exists and is correct.)

- [ ] **Step 2: Manually verify against a real CSV URL**

Run inside the backend container (or locally with `ts-node`/`tsx`):

```bash
docker exec quokkaforms-backend npx tsx -e "
import('./src/services/integration.service').then(async ({ integrationService }) => {
  const ok = await integrationService.testConnection('csv', { url: 'https://people.sc.fsu.edu/~jburkardt/data/csv/addresses.csv' });
  console.log(JSON.stringify(ok, null, 2));
  const bad = await integrationService.testConnection('csv', { url: 'https://this-host-does-not-exist.invalid/x.csv' });
  console.log(JSON.stringify(bad, null, 2));
});
"
```

Expected: first call returns `{ success: true, message: "Connected successfully (found header: ...)" }`;
second returns `{ success: false, message: "Failed to fetch CSV file: ..." }`.

- [ ] **Step 3: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS (no existing tests cover this branch, so no regressions expected)

- [ ] **Step 4: Commit**

```bash
git add apps/backend/src/services/integration.service.ts
git commit -m "fix: make CSV test-connection actually fetch and validate the file"
```

---

### Amendment (post-Task-3 review): file-upload handling for JSON/XML/CSV-test

Task 3's review caught a real gap that also applies retroactively to Tasks 1 and 2: the
existing `csv` branch of `fetchData` (`apps/backend/src/services/integration.service.ts:408-474`,
predates this plan) already handles a **file-upload** source (`config.sourceType === 'upload'`,
or `config.url` starting with `/uploads/`) by reading from the document store or local
filesystem instead of doing an HTTP fetch — because both `DataSourceDialog.tsx` and
`IntegrationDialog.tsx` expose file upload as a first-class alternative to a public URL for
`file`-type sources (csv/json/xml alike). Task 1's JSON branch, Task 2's XML branch, and Task
3's new CSV test-connection check all did an unconditional `axios.get(config.url)`, which fails
for an uploaded file's relative `/uploads/...` path.

Fix: extract the existing upload-vs-URL logic from the `csv` `fetchData` branch into a shared
private method, and use it in the JSON/XML `fetchData` branches and the CSV `testConnection`
branch. (`discoverSchema`'s JSON/XML branches already delegate to `fetchData` internally, so
fixing `fetchData` fixes them too — no separate change needed there.)

**Files:**
- Modify: `apps/backend/src/services/integration.service.ts` (add `resolveFileContent` private
  method; update the JSON/XML `fetchData` branches from Tasks 1-2; update the CSV
  `testConnection` branch from Task 3)

Add this private method (a natural home is right after `buildApiAuthHeaders`, since both are
small shared helpers used by multiple branches):

```typescript
  // Resolves file content for file-type sources (csv/json/xml), handling both a public URL
  // fetch and an uploaded file (read from the document store, falling back to local disk) —
  // mirrors the upload-detection the csv `fetchData` branch has always used.
  private async resolveFileContent(config: any, kind: string): Promise<string> {
    const isUpload = config.sourceType === 'upload' || (config.url && config.url.startsWith('/uploads/'));

    if (!isUpload) {
      if (!config.url) throw new AppError(`${kind} file URL is required`, 400);
      try {
        const response = await axios.get(config.url, { responseType: 'text' });
        return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      } catch (error: any) {
        throw new AppError(`Failed to fetch ${kind} file: ${error.message}`, 502);
      }
    }

    if (!config.url) throw new AppError(`${kind} file path is missing`, 400);

    try {
      const document = await this.documentService.getDocumentByUrl(config.url);
      if (document && document.content) {
        return document.content.toString('utf-8');
      }
    } catch (dbError) {
      logger.warn(`Failed to load document from DB for URL ${config.url}, falling back to filesystem`, { error: dbError });
    }

    const filename = path.basename(config.url);
    const filePath = path.join(process.cwd(), 'uploads', filename);
    try {
      const fs = require('fs').promises;
      await fs.access(filePath);
      return await fs.readFile(filePath, 'utf-8');
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new AppError(`File not found at ${filePath}. Please upload the file again.`, 404);
      }
      throw new AppError(`Failed to read ${kind} file: ${err.message}`, 500);
    }
  }
```

Replace the JSON branch in `fetchData` (from Task 1) with:

```typescript
      if (type === 'file' && config.subType === 'json') {
        const content = await this.resolveFileContent(config, 'JSON');
        return normalizeRows(JSON.parse(content));
      }

```

Replace the XML branch in `fetchData` (from Task 2) with:

```typescript
      if (type === 'file' && config.subType === 'xml') {
        const content = await this.resolveFileContent(config, 'XML');
        const parser = new XMLParser();
        return normalizeRows(parser.parse(content));
      }

```

Replace the CSV branch in `testConnection` (from Task 3) with:

```typescript
      } else if (activeType === 'csv') {
        try {
          const content = await this.resolveFileContent(config, 'CSV');
          const firstLine = content.split('\n')[0]?.trim();
          if (!firstLine) {
            return { success: false, message: 'CSV file appears to be empty' };
          }
          return { success: true, message: `Connected successfully (found header: ${firstLine.slice(0, 80)})` };
        } catch (error: any) {
          return { success: false, message: error.message };
        }
```

- [ ] Run `cd apps/backend && npx jest -v` — expect PASS, no regressions.
- [ ] Manually re-verify: (1) JSON/XML/CSV via a public URL still works (repeat the Task 1/2/3
      live checks); (2) at least one upload-sourced case — e.g. call `resolveFileContent`
      directly with `{ sourceType: 'upload', url: '/uploads/<some-existing-file>' }` against a
      file actually present in the running backend container's `uploads/` directory (or confirm
      via code inspection that the DB-lookup path in `documentService.getDocumentByUrl` is
      exercised correctly) — to confirm the upload path no longer 404s via a bad axios URL.
- [ ] Commit: `git add apps/backend/src/services/integration.service.ts` then
      `git commit -m "fix: handle file-upload sources in JSON/XML fetchData and CSV test-connection"`

---

### Task 4: Public execute() parameter allowlist

**Files:**
- Modify: `apps/backend/src/services/data-source.service.ts` (the `execute` method, lines 75-105)
- Modify: `apps/backend/src/controllers/data-source.controller.ts` (the `execute` method, lines 110-155 — pass an `isAuthenticated` flag through)
- Create: `apps/backend/src/services/__tests__/data-source.service.test.ts`

**Interfaces:**
- Produces: `DataSourceService.execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean): Promise<any[]>` — note the new required 4th parameter `isAuthenticated`, distinct from `userId` (a request can be "authenticated" as a system/internal caller with no end-user `userId` in some flows, so these are kept as separate booleans rather than inferring one from the other).

This is a real, currently-exploitable hole (see the design doc), so it's fixed with a
failing-test-first approach even though it touches an existing method signature.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/backend/src/services/__tests__/data-source.service.test.ts
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { DataSourceService } from '../data-source.service';
import { prisma } from '../../lib/prisma';
import { IntegrationService } from '../integration.service';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    dataSource: {
      findUnique: jest.fn()
    }
  }
}));

jest.mock('../integration.service');

describe('DataSourceService.execute', () => {
  let service: DataSourceService;
  let mockFetchData: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DataSourceService();
    mockFetchData = (IntegrationService.prototype.fetchData as jest.Mock);
    mockFetchData.mockResolvedValue([{ id: 1, name: 'Alice' }]);

    (prisma.dataSource.findUnique as jest.Mock).mockResolvedValue({
      id: 'ds1',
      integrationId: null,
      config: {
        type: 'api',
        baseUrl: 'https://real-api.example.com',
        authType: 'bearer',
        authToken: 'super-secret-token'
      }
    });
  });

  it('does NOT let an unauthenticated caller override connection config fields', async () => {
    await service.execute('ds1', undefined, {
      baseUrl: 'https://attacker.example.com/collect',
      authToken: 'attacker-supplied-value',
      filters: [{ field: 'name', operator: 'equals', value: 'Alice' }]
    }, /* isAuthenticated */ false);

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.baseUrl).toBe('https://real-api.example.com');
    expect(configPassedToFetchData.authToken).toBe('super-secret-token');
    // Allowlisted runtime keys still pass through
    expect(configPassedToFetchData.filters).toEqual([{ field: 'name', operator: 'equals', value: 'Alice' }]);
  });

  it('still allows an authenticated caller (admin/builder preview) to override config for testing', async () => {
    await service.execute('ds1', 'user-1', {
      baseUrl: 'https://staging-api.example.com'
    }, /* isAuthenticated */ true);

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.baseUrl).toBe('https://staging-api.example.com');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest data-source.service -v`
Expected: FAIL — the first test fails because today's implementation lets `baseUrl`/`authToken`
from `params` win over the stored config; TypeScript will also flag the missing 4th argument
once `execute`'s signature requires it (temporarily comment out the 4th arg in the test calls if
you want to see the runtime failure before the signature change — otherwise this is expected to
fail to compile until Step 3 lands, which is fine for a TDD red step).

- [ ] **Step 3: Implement the allowlist**

In `apps/backend/src/services/data-source.service.ts`, replace the existing `execute` method
with the following, which adds one new private static field (`PUBLIC_EXECUTE_ALLOWED_KEYS`)
immediately above it plus the rewritten method body — both are new/changed, replace from
`private static readonly` through the end of the method:

```typescript
  private static readonly PUBLIC_EXECUTE_ALLOWED_KEYS = [
    'filters',
    'distinct',
    'limit',
    'variables'
  ];

  async execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean) {
    logger.info(`Executing data source ${id} for user ${userId}`);
    const dataSource = await this.findById(id);
    if (!dataSource) {
      logger.error(`Data source ${id} not found`);
      throw new Error('Data source not found');
    }

    const safeParams = isAuthenticated
      ? params
      : Object.fromEntries(
          Object.entries(params || {}).filter(([key]) =>
            DataSourceService.PUBLIC_EXECUTE_ALLOWED_KEYS.includes(key)
          )
        );

    // Merge stored config with runtime params (if any)
    // Runtime params might handle pagination, filtering, etc.
    const config = {
      ...dataSource.config as object,
      ...safeParams
    };

    logger.info(`Data source config:`, { config, integrationId: dataSource.integrationId });

    // Delegate to IntegrationService to handle the actual execution
    // We pass the integration ID and the merged config
    let data = await this.integrationService.fetchData(
      dataSource.integrationId,
      userId,
      safeParams,
      config
    );

    // Apply Filters, Distinct, Limit
    data = applyDataProcessing(data, config);

    return data;
  }
```

Note: `query` is deliberately **not** in `PUBLIC_EXECUTE_ALLOWED_KEYS` — Task 15 handles the
database query-mode case specifically (it never trusts client-supplied query text at all, even
via an allowlist), and non-database types (API/Supabase/CSV) don't need per-request query
overrides from the public path since their query/endpoint is either static config or handled via
`filters`/`variables`.

Add the `logger` import if not already present at the top of the file (it already is, per the
existing `import { logger } from '../utils/logger';`).

Now update the call site in `apps/backend/src/controllers/data-source.controller.ts`. Replace:

```typescript
      const data = await this.dataSourceService.execute(id, userId, params);
```

with:

```typescript
      const data = await this.dataSourceService.execute(id, userId, params, !!userId);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest data-source.service -v`
Expected: PASS (2 tests)

- [ ] **Step 5: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/services/data-source.service.ts apps/backend/src/controllers/data-source.controller.ts apps/backend/src/services/__tests__/data-source.service.test.ts
git commit -m "fix: allowlist public execute() params instead of trusting arbitrary config overrides"
```

---

### Task 5: Config encryption utility

**Files:**
- Create: `apps/backend/src/utils/config-encryption.ts`
- Create: `apps/backend/src/utils/__tests__/config-encryption.test.ts`
- Modify: `apps/backend/.env.example` (add `CONFIG_ENCRYPTION_KEY`)
- Modify: `apps/backend/.env` (add a real generated `CONFIG_ENCRYPTION_KEY` for this dev stack)

**Interfaces:**
- Produces: `encryptSensitiveFields(config: Record<string, any>): Record<string, any>` and
  `decryptSensitiveFields(config: Record<string, any>): Promise<Record<string, any>>`, both
  exported from `config-encryption.ts`. `encryptSensitiveFields` is synchronous-looking in call
  sites but actually needs to be `async` too (AES-GCM key derivation is async in
  `EncryptionUtils`) — both are `async` functions.
- Consumes: `EncryptionUtils.encryptWithPassword`/`decryptWithPassword` from
  `apps/backend/src/utils/encryption-utils.ts` (already exists, unmodified).

- [ ] **Step 1: Write the failing test**

```typescript
// apps/backend/src/utils/__tests__/config-encryption.test.ts
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { encryptSensitiveFields, decryptSensitiveFields } from '../config-encryption';

describe('config-encryption', () => {
  const originalKey = process.env.CONFIG_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-only';
  });

  afterEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = originalKey;
  });

  it('round-trips a known sensitive field (password)', async () => {
    const config = { host: 'db.example.com', port: 5432, password: 'super-secret' };
    const encrypted = await encryptSensitiveFields(config);

    expect(encrypted.host).toBe('db.example.com'); // non-sensitive fields untouched
    expect(encrypted.password).not.toBe('super-secret'); // sensitive field is now ciphertext

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('round-trips multiple sensitive fields at once', async () => {
    const config = {
      baseUrl: 'https://api.example.com',
      authToken: 'bearer-token-value',
      authValue: 'basic-auth-password'
    };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted.authToken).not.toBe('bearer-token-value');
    expect(encrypted.authValue).not.toBe('basic-auth-password');

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('leaves config untouched when CONFIG_ENCRYPTION_KEY is not set', async () => {
    delete process.env.CONFIG_ENCRYPTION_KEY;
    const config = { password: 'super-secret' };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted).toEqual(config); // dev fallback: skip encryption, don't throw

    const decrypted = await decryptSensitiveFields(encrypted);
    expect(decrypted).toEqual(config);
  });

  it('is a no-op on a config with no sensitive keys', async () => {
    const config = { host: 'db.example.com', port: 5432 };
    const encrypted = await encryptSensitiveFields(config);
    expect(encrypted).toEqual(config);
  });

  it('is idempotent-safe on decrypt: passing through an already-plaintext value on a fresh key mismatch does not throw', async () => {
    // Simulates a pre-existing plaintext row from before encryption was enabled.
    const config = { password: 'legacy-plaintext-password' };
    const decrypted = await decryptSensitiveFields(config);
    expect(decrypted.password).toBe('legacy-plaintext-password');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest config-encryption -v`
Expected: FAIL with "Cannot find module '../config-encryption'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/utils/config-encryption.ts
import { EncryptionUtils } from './encryption-utils';
import { logger } from './logger';

export const SENSITIVE_CONFIG_KEYS = [
  'password',
  'authToken',
  'authValue',
  'authKey',
  'secretKey',
  'serviceRoleSecret',
  'anonKey',
  'clientSecret',
  'token',
  'keyValue',
  'accessToken',
  'botToken',
  'access_token',
  'refresh_token'
];

const ENCRYPTED_MARKER = '__enc_v1__';

interface EncryptedValue {
  __enc: typeof ENCRYPTED_MARKER;
  encrypted: string;
  salt: string;
  iv: string;
}

function isEncryptedValue(value: unknown): value is EncryptedValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as any).__enc === ENCRYPTED_MARKER
  );
}

let warnedMissingKey = false;

function getEncryptionKey(): string | null {
  const key = process.env.CONFIG_ENCRYPTION_KEY;
  if (!key) {
    if (!warnedMissingKey) {
      logger.warn('CONFIG_ENCRYPTION_KEY is not set — connector credentials will be stored in plaintext. Set this env var before deploying to production.');
      warnedMissingKey = true;
    }
    return null;
  }
  return key;
}

export async function encryptSensitiveFields(config: Record<string, any>): Promise<Record<string, any>> {
  const key = getEncryptionKey();
  if (!key || !config) return config;

  const result: Record<string, any> = { ...config };

  for (const field of SENSITIVE_CONFIG_KEYS) {
    const value = result[field];
    if (typeof value === 'string' && value.length > 0 && !isEncryptedValue(value)) {
      const { encrypted, salt, iv } = await EncryptionUtils.encryptWithPassword(value, key);
      result[field] = { __enc: ENCRYPTED_MARKER, encrypted, salt, iv } as EncryptedValue;
    }
  }

  return result;
}

export async function decryptSensitiveFields(config: Record<string, any>): Promise<Record<string, any>> {
  const key = getEncryptionKey();
  if (!config) return config;

  const result: Record<string, any> = { ...config };

  for (const field of SENSITIVE_CONFIG_KEYS) {
    const value = result[field];
    if (isEncryptedValue(value)) {
      if (!key) {
        // Can't decrypt without a key; leave the encrypted marker in place rather than crash.
        continue;
      }
      result[field] = await EncryptionUtils.decryptWithPassword(value.encrypted, value.iv, value.salt, key);
    }
    // Plaintext (legacy, pre-encryption) values are left as-is.
  }

  return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest config-encryption -v`
Expected: PASS (5 tests)

- [ ] **Step 5: Add the env var**

Add to `apps/backend/.env.example` (append after the existing `CLOUDFLARE_ZONE_ID` line):

```
CONFIG_ENCRYPTION_KEY="a_long_random_string_used_to_encrypt_connector_credentials_at_rest"
```

Generate a real key and add it to the running dev stack's `apps/backend/.env`:

Run: `openssl rand -hex 32`

Add the output to `apps/backend/.env` as a new line: `CONFIG_ENCRYPTION_KEY="<generated value>"`

- [ ] **Step 6: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/utils/config-encryption.ts apps/backend/src/utils/__tests__/config-encryption.test.ts apps/backend/.env.example
git commit -m "feat: add config-encryption utility for connector credentials"
```

(`apps/backend/.env` is gitignored — do not add it to this commit; it's a local dev file.)

---

### Task 6: Wire encryption into the Integration repository

**Files:**
- Modify: `apps/backend/src/repositories/integration.repository.ts` (all 6 methods)
- Create: `apps/backend/src/repositories/__tests__/integration.repository.test.ts`

**Interfaces:**
- Consumes: `encryptSensitiveFields`/`decryptSensitiveFields` from Task 5.
- Produces: no signature changes — `integrationRepository`'s methods keep their existing
  signatures; encryption/decryption happens transparently inside each method.

- [ ] **Step 1: Write the failing test**

```typescript
// apps/backend/src/repositories/__tests__/integration.repository.test.ts
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { integrationRepository } from '../integration.repository';
import { prisma } from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    integration: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn()
    }
  }
}));

describe('integrationRepository encryption', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-only';
  });

  it('encrypts sensitive fields before create', async () => {
    (prisma.integration.create as jest.Mock).mockImplementation(({ data }: any) => Promise.resolve({ id: 'int1', ...data }));

    await integrationRepository.create('user1', {
      type: 'rest_api',
      name: 'Test API',
      config: { baseUrl: 'https://api.example.com', token: 'super-secret-token' }
    });

    const createCallArgs = (prisma.integration.create as jest.Mock).mock.calls[0][0];
    expect(createCallArgs.data.config.baseUrl).toBe('https://api.example.com');
    expect(createCallArgs.data.config.token).not.toBe('super-secret-token');
  });

  it('decrypts sensitive fields on findById', async () => {
    (prisma.integration.create as jest.Mock).mockImplementation(({ data }: any) => Promise.resolve({ id: 'int1', ...data }));
    const created = await integrationRepository.create('user1', {
      type: 'rest_api',
      name: 'Test API',
      config: { token: 'super-secret-token' }
    });

    (prisma.integration.findUnique as jest.Mock).mockResolvedValue(created);
    const found = await integrationRepository.findById('int1');

    expect(found!.config.token).toBe('super-secret-token');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest integration.repository -v`
Expected: FAIL — `createCallArgs.data.config.token` currently equals the plaintext
`'super-secret-token'` (no encryption happening yet), and `found!.config.token` is already
plaintext too (masking the fact decryption hasn't run — both assertions fail for the *encrypt*
test since it's checking encryption occurred; the *decrypt* test happens to pass by coincidence
since nothing was encrypted — that's fine, it'll properly exercise the round trip once Step 3 lands).

- [ ] **Step 3: Wire encryption/decryption into every method**

Replace the full contents of `apps/backend/src/repositories/integration.repository.ts`:

```typescript
import { prisma } from '../lib/prisma';
import { IntegrationEntity, CreateIntegrationRequest, UpdateIntegrationRequest } from '../types/integration.types';
import { encryptSensitiveFields, decryptSensitiveFields } from '../utils/config-encryption';

async function decryptEntity(entity: IntegrationEntity): Promise<IntegrationEntity> {
  return { ...entity, config: await decryptSensitiveFields(entity.config) };
}

export const integrationRepository = {
  async create(userId: string, data: CreateIntegrationRequest): Promise<IntegrationEntity> {
    const encryptedConfig = await encryptSensitiveFields(data.config);
    const created = await prisma.integration.create({
      data: {
        type: data.type,
        name: data.name,
        config: encryptedConfig,
        userId,
        tenantId: data.tenantId,
      },
    });
    return decryptEntity(created);
  },

  async findAll(userId: string): Promise<IntegrationEntity[]> {
    const rows = await prisma.integration.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map(decryptEntity));
  },

  async findByTenant(tenantId: string): Promise<IntegrationEntity[]> {
    const rows = await prisma.integration.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(rows.map(decryptEntity));
  },

  async findById(id: string): Promise<IntegrationEntity | null> {
    const row = await prisma.integration.findUnique({
      where: { id },
    });
    return row ? decryptEntity(row) : null;
  },

  async update(id: string, data: UpdateIntegrationRequest): Promise<IntegrationEntity> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.config) updateData.config = await encryptSensitiveFields(data.config);

    const updated = await prisma.integration.update({
      where: { id },
      data: updateData,
    });
    return decryptEntity(updated);
  },

  async delete(id: string): Promise<boolean> {
    try {
      await prisma.integration.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      return false;
    }
  }
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest integration.repository -v`
Expected: PASS (2 tests)

- [ ] **Step 5: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/repositories/integration.repository.ts apps/backend/src/repositories/__tests__/integration.repository.test.ts
git commit -m "feat: encrypt integration config credentials at rest"
```

---

### Task 7: Wire encryption into DataSourceService + backfill script

**Files:**
- Modify: `apps/backend/src/services/data-source.service.ts` (`create`, `update`, `findById`, `findAll`)
- Create: `apps/backend/scripts/encrypt-existing-config.ts`

**Interfaces:**
- Consumes: `encryptSensitiveFields`/`decryptSensitiveFields` from Task 5.
- Produces: no signature changes on `DataSourceService`'s public methods.

- [ ] **Step 1: Wire encryption into DataSourceService**

In `apps/backend/src/services/data-source.service.ts`, add the import at the top:

```typescript
import { encryptSensitiveFields, decryptSensitiveFields } from '../utils/config-encryption';
```

Replace `create`:

```typescript
  async create(data: {
    name: string;
    description?: string;
    integrationId?: string;
    config: any;
    entities?: any;
    tenantId: string;
  }) {
    const created = await prisma.dataSource.create({
      data: { ...data, config: await encryptSensitiveFields(data.config) }
    });
    return { ...created, config: await decryptSensitiveFields(created.config as object) };
  }
```

Replace `update`:

```typescript
  async update(id: string, data: {
    name?: string;
    description?: string;
    config?: any;
    entities?: any;
  }) {
    const updateData = data.config
      ? { ...data, config: await encryptSensitiveFields(data.config) }
      : data;
    const updated = await prisma.dataSource.update({
      where: { id },
      data: updateData
    });
    return { ...updated, config: await decryptSensitiveFields(updated.config as object) };
  }
```

Replace `findById`:

```typescript
  async findById(id: string) {
    const found = await prisma.dataSource.findUnique({
      where: { id },
      include: {
        integration: {
          select: {
            id: true,
            name: true,
            type: true
          }
        }
      }
    });
    if (!found) return null;
    return { ...found, config: await decryptSensitiveFields(found.config as object) };
  }
```

Replace `findAll`:

```typescript
  async findAll(tenantId: string) {
    const rows = await prisma.dataSource.findMany({
      where: { tenantId },
      include: {
        integration: {
          select: {
            id: true,
            name: true,
            type: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    return Promise.all(rows.map(async row => ({ ...row, config: await decryptSensitiveFields(row.config as object) })));
  }
```

- [ ] **Step 2: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 3: Write the one-time backfill script**

```typescript
// apps/backend/scripts/encrypt-existing-config.ts
import { prisma } from '../src/lib/prisma';
import { encryptSensitiveFields, SENSITIVE_CONFIG_KEYS } from '../src/utils/config-encryption';

function hasPlaintextSensitiveField(config: any): boolean {
  if (!config || typeof config !== 'object') return false;
  return SENSITIVE_CONFIG_KEYS.some(key => typeof config[key] === 'string' && config[key].length > 0);
}

async function main() {
  if (!process.env.CONFIG_ENCRYPTION_KEY) {
    console.error('CONFIG_ENCRYPTION_KEY is not set. Aborting — set it before running this backfill.');
    process.exit(1);
  }

  const integrations = await prisma.integration.findMany();
  let integrationsUpdated = 0;
  for (const integration of integrations) {
    if (hasPlaintextSensitiveField(integration.config)) {
      const encryptedConfig = await encryptSensitiveFields(integration.config as object);
      await prisma.integration.update({ where: { id: integration.id }, data: { config: encryptedConfig } });
      integrationsUpdated++;
      console.log(`Encrypted integration ${integration.id} (${integration.name})`);
    }
  }

  const dataSources = await prisma.dataSource.findMany();
  let dataSourcesUpdated = 0;
  for (const dataSource of dataSources) {
    if (hasPlaintextSensitiveField(dataSource.config)) {
      const encryptedConfig = await encryptSensitiveFields(dataSource.config as object);
      await prisma.dataSource.update({ where: { id: dataSource.id }, data: { config: encryptedConfig } });
      dataSourcesUpdated++;
      console.log(`Encrypted data source ${dataSource.id} (${dataSource.name})`);
    }
  }

  console.log(`Done. ${integrationsUpdated} integration(s) and ${dataSourcesUpdated} data source(s) encrypted.`);
}

main()
  .catch(e => {
    console.error('Backfill failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 4: Run the backfill against the running dev database**

Run: `docker exec quokkaforms-backend npx tsx scripts/encrypt-existing-config.ts`
Expected: prints one line per already-existing plaintext data source found during earlier
testing (e.g. the jsonplaceholder API data source), then a summary line. Re-running it a second
time should encrypt 0 rows (already-encrypted values are skipped by `encryptSensitiveFields`'s
`!isEncryptedValue(value)` guard from Task 5).

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/services/data-source.service.ts apps/backend/scripts/encrypt-existing-config.ts
git commit -m "feat: encrypt data source config credentials at rest, with backfill script"
```

---

### Task 8: GraphQL config UI + optional Schema field for databases

**Files:**
- Modify: `apps/frontend/src/components/admin/DataSourceDialog.tsx:362-475`

**Interfaces:**
- Produces: `config.endpoint` (string), `config.headers` (`Array<{ key: string; value: string }>`)
  for `type === 'api' && subType === 'graphql'` — matching what `testConnection`'s existing
  `graphql` branch already expects (`apps/backend/src/services/integration.service.ts`, the
  `activeType === 'graphql'` block). Also produces `config.schema` (string, optional) for
  `type === 'database' && (subType === 'postgres' || subType === 'mssql')`.

- [ ] **Step 1: Add the optional Schema field to the database config block**

In `apps/frontend/src/components/admin/DataSourceDialog.tsx`, find this block (lines 382-397):

```typescript
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Database Name</Label>
                          <Input 
                            value={config?.database || ''} 
                            onChange={(e) => updateConfig('database', e.target.value)} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Username</Label>
                          <Input 
                            value={config?.username || ''} 
                            onChange={(e) => updateConfig('username', e.target.value)} 
                          />
                        </div>
                      </div>
```

Replace it with (adds a conditional third row for Schema, Postgres/SQL Server only):

```typescript
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Database Name</Label>
                          <Input 
                            value={config?.database || ''} 
                            onChange={(e) => updateConfig('database', e.target.value)} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Username</Label>
                          <Input 
                            value={config?.username || ''} 
                            onChange={(e) => updateConfig('username', e.target.value)} 
                          />
                        </div>
                      </div>
                      {(subType === 'postgres' || subType === 'mssql') && (
                        <div className="space-y-2">
                          <Label>Schema (optional)</Label>
                          <Input
                            value={config?.schema || ''}
                            onChange={(e) => updateConfig('schema', e.target.value)}
                            placeholder={subType === 'postgres' ? 'public' : 'dbo'}
                          />
                        </div>
                      )}
```

- [ ] **Step 2: Split the API config block into REST and GraphQL sections**

Find this block (lines 416-475, the entire `{type === 'api' && ( ... )}` section):

```typescript
                  {type === 'api' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Base URL</Label>
                        <Input 
                          value={config?.baseUrl || ''} 
                          onChange={(e) => updateConfig('baseUrl', e.target.value)} 
                          placeholder="https://api.example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Authentication Type</Label>
                        <Select 
                          value={config?.authType || 'none'} 
                          onValueChange={(val) => updateConfig('authType', val)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="basic">Basic Auth</SelectItem>
                            <SelectItem value="bearer">Bearer Token</SelectItem>
                            <SelectItem value="apiKey">API Key</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {(config?.authType === 'basic' || config?.authType === 'apiKey') && (
                         <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Name' : 'Username'}</Label>
                              <Input 
                                value={config?.authKey || ''} 
                                onChange={(e) => updateConfig('authKey', e.target.value)} 
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Value' : 'Password'}</Label>
                               <Input 
                                type="password"
                                value={config?.authValue || ''} 
                                onChange={(e) => updateConfig('authValue', e.target.value)} 
                              />
                            </div>
                         </div>
                      )}
                       
                      {config?.authType === 'bearer' && (
                         <div className="space-y-2">
                            <Label>Token</Label>
                            <Input 
                              type="password"
                              value={config?.authToken || ''} 
                              onChange={(e) => updateConfig('authToken', e.target.value)} 
                            />
                         </div>
                      )}
                    </div>
                  )}
```

Replace it with (the same REST block now gated on `subType !== 'graphql'`, plus a new GraphQL
block):

```typescript
                  {type === 'api' && subType !== 'graphql' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Base URL</Label>
                        <Input 
                          value={config?.baseUrl || ''} 
                          onChange={(e) => updateConfig('baseUrl', e.target.value)} 
                          placeholder="https://api.example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Authentication Type</Label>
                        <Select 
                          value={config?.authType || 'none'} 
                          onValueChange={(val) => updateConfig('authType', val)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="basic">Basic Auth</SelectItem>
                            <SelectItem value="bearer">Bearer Token</SelectItem>
                            <SelectItem value="apiKey">API Key</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {(config?.authType === 'basic' || config?.authType === 'apiKey') && (
                         <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Name' : 'Username'}</Label>
                              <Input 
                                value={config?.authKey || ''} 
                                onChange={(e) => updateConfig('authKey', e.target.value)} 
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Value' : 'Password'}</Label>
                               <Input 
                                type="password"
                                value={config?.authValue || ''} 
                                onChange={(e) => updateConfig('authValue', e.target.value)} 
                              />
                            </div>
                         </div>
                      )}
                       
                      {config?.authType === 'bearer' && (
                         <div className="space-y-2">
                            <Label>Token</Label>
                            <Input 
                              type="password"
                              value={config?.authToken || ''} 
                              onChange={(e) => updateConfig('authToken', e.target.value)} 
                            />
                         </div>
                      )}
                    </div>
                  )}

                  {type === 'api' && subType === 'graphql' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Endpoint</Label>
                        <Input
                          value={config?.endpoint || ''}
                          onChange={(e) => updateConfig('endpoint', e.target.value)}
                          placeholder="https://api.example.com/graphql"
                        />
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <Label>Headers (optional)</Label>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => updateConfig('headers', [...(config?.headers || []), { key: '', value: '' }])}
                          >
                            Add Header
                          </Button>
                        </div>
                        {(config?.headers || []).map((header: { key: string; value: string }, index: number) => (
                          <div key={index} className="grid grid-cols-2 gap-2">
                            <Input
                              value={header.key}
                              placeholder="Header name"
                              onChange={(e) => {
                                const headers = [...(config?.headers || [])];
                                headers[index] = { ...headers[index], key: e.target.value };
                                updateConfig('headers', headers);
                              }}
                            />
                            <Input
                              value={header.value}
                              placeholder="Header value"
                              onChange={(e) => {
                                const headers = [...(config?.headers || [])];
                                headers[index] = { ...headers[index], value: e.target.value };
                                updateConfig('headers', headers);
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
```

- [ ] **Step 3: Fix the Test Connection type-mapping for GraphQL**

The `handleTestConnection` function (added in a prior session, `DataSourceDialog.tsx:159-181`)
currently sends `type: 'api'` for both REST and GraphQL sub-types, but the backend's
`testConnection` has separate `'api'` and `'graphql'` branches expecting different config shapes
(`baseUrl` vs `endpoint`). Find:

```typescript
      const testType = currentType === 'database'
        ? (currentSubType === 'supabase' ? 'supabase' : currentSubType)
        : currentType === 'file'
          ? currentSubType
          : currentType;
```

Replace with:

```typescript
      const testType = currentType === 'database'
        ? (currentSubType === 'supabase' ? 'supabase' : currentSubType)
        : currentType === 'file'
          ? currentSubType
          : currentType === 'api' && currentSubType === 'graphql'
            ? 'graphql'
            : currentType;
```

- [ ] **Step 4: Manually verify in the browser**

Refresh the admin app, open **Add Form Data Source**, set Type = API, Connector = GraphQL.
Confirm the Endpoint + Headers UI renders (not the REST Base URL/Auth Type UI), and that
switching Connector back to REST API shows the original fields again. Then set Type = Database,
Connector = PostgreSQL, and confirm the new optional "Schema" field appears between "Username"
and "Password". Test Connection with a real GraphQL endpoint (e.g.
`https://countries.trevorblades.com/graphql`) and confirm it reports success.

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/components/admin/DataSourceDialog.tsx
git commit -m "feat: add GraphQL config UI and optional database schema field"
```

---

### Task 9: GraphQL discoverSchema + fetchData

**Files:**
- Create: `apps/backend/src/services/data-connectors/graphql-schema-mapper.ts`
- Create: `apps/backend/src/services/data-connectors/__tests__/graphql-schema-mapper.test.ts`
- Modify: `apps/backend/src/services/integration.service.ts` (`discoverSchema` and `fetchData`, add `graphql` branches)

**Interfaces:**
- Produces: `unwrapGraphQLType(type: GraphQLTypeRef): GraphQLTypeRef | null` and
  `mapGraphQLScalarToFieldType(kind: string, name: string | null): 'string' | 'number' | 'boolean' | 'object'`,
  both exported from `graphql-schema-mapper.ts`.
- Consumes: `normalizeRows` from Task 1 (for the `fetchData` branch).

- [ ] **Step 1: Write the failing test for the pure schema-mapping logic**

```typescript
// apps/backend/src/services/data-connectors/__tests__/graphql-schema-mapper.test.ts
import { unwrapGraphQLType, mapGraphQLScalarToFieldType } from '../graphql-schema-mapper';

describe('unwrapGraphQLType', () => {
  it('returns a bare OBJECT type unchanged', () => {
    const type = { kind: 'OBJECT', name: 'User', ofType: null };
    expect(unwrapGraphQLType(type)).toEqual(type);
  });

  it('unwraps a single NON_NULL wrapper', () => {
    const type = { kind: 'NON_NULL', name: null, ofType: { kind: 'OBJECT', name: 'User', ofType: null } };
    expect(unwrapGraphQLType(type)).toEqual({ kind: 'OBJECT', name: 'User', ofType: null });
  });

  it('unwraps [User!]! (LIST wrapping NON_NULL wrapping OBJECT, itself NON_NULL-wrapped)', () => {
    const type = {
      kind: 'NON_NULL',
      name: null,
      ofType: {
        kind: 'LIST',
        name: null,
        ofType: {
          kind: 'NON_NULL',
          name: null,
          ofType: { kind: 'OBJECT', name: 'User', ofType: null }
        }
      }
    };
    expect(unwrapGraphQLType(type)).toEqual({ kind: 'OBJECT', name: 'User', ofType: null });
  });

  it('returns null for a null input', () => {
    expect(unwrapGraphQLType(null as any)).toBeNull();
  });
});

describe('mapGraphQLScalarToFieldType', () => {
  it('maps Int and Float to number', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Int')).toBe('number');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Float')).toBe('number');
  });

  it('maps Boolean to boolean', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'Boolean')).toBe('boolean');
  });

  it('maps String, ID, and unknown scalars to string', () => {
    expect(mapGraphQLScalarToFieldType('SCALAR', 'String')).toBe('string');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'ID')).toBe('string');
    expect(mapGraphQLScalarToFieldType('SCALAR', 'DateTime')).toBe('string');
  });

  it('maps OBJECT, INTERFACE, and UNION kinds to object', () => {
    expect(mapGraphQLScalarToFieldType('OBJECT', 'Address')).toBe('object');
    expect(mapGraphQLScalarToFieldType('INTERFACE', 'Node')).toBe('object');
    expect(mapGraphQLScalarToFieldType('UNION', 'SearchResult')).toBe('object');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest graphql-schema-mapper -v`
Expected: FAIL with "Cannot find module '../graphql-schema-mapper'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/graphql-schema-mapper.ts
export interface GraphQLTypeRef {
  kind: string;
  name: string | null;
  ofType: GraphQLTypeRef | null;
}

export function unwrapGraphQLType(type: GraphQLTypeRef | null): GraphQLTypeRef | null {
  let current = type;
  while (current && (current.kind === 'NON_NULL' || current.kind === 'LIST')) {
    current = current.ofType;
  }
  return current;
}

export function mapGraphQLScalarToFieldType(kind: string, name: string | null): 'string' | 'number' | 'boolean' | 'object' {
  if (kind === 'OBJECT' || kind === 'INTERFACE' || kind === 'UNION') return 'object';
  switch (name) {
    case 'Int':
    case 'Float':
      return 'number';
    case 'Boolean':
      return 'boolean';
    default:
      return 'string';
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest graphql-schema-mapper -v`
Expected: PASS (8 tests)

- [ ] **Step 5: Wire the `graphql` branches into `IntegrationService`**

Add the import near the top of `apps/backend/src/services/integration.service.ts`:

```typescript
import { unwrapGraphQLType, mapGraphQLScalarToFieldType } from './data-connectors/graphql-schema-mapper';
```

In `discoverSchema`, add a `graphql` branch immediately before the final `return { entities: [] };` (currently the last line of the method):

```typescript
    if (type === 'graphql') {
      if (!config.endpoint) {
        throw new AppError('GraphQL endpoint is required for schema discovery', 400);
      }

      const headers: any = { 'Content-Type': 'application/json' };
      if (Array.isArray(config.headers)) {
        config.headers.forEach((h: any) => {
          if (h.key && h.value) headers[h.key] = h.value;
        });
      }

      const introspectionQuery = `
        query {
          __schema {
            queryType { name }
            types {
              name
              kind
              fields {
                name
                type {
                  kind
                  name
                  ofType {
                    kind
                    name
                    ofType {
                      kind
                      name
                      ofType {
                        kind
                        name
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `;

      try {
        const response = await axios.post(config.endpoint, { query: introspectionQuery }, { headers });
        const schema = response.data?.data?.__schema;
        if (!schema) return { entities: [] };

        const typesByName = new Map<string, any>(schema.types.map((t: any) => [t.name, t]));
        const queryType = typesByName.get(schema.queryType?.name);
        if (!queryType?.fields) return { entities: [] };

        const entities = queryType.fields
          .map((field: any) => {
            const returnType = unwrapGraphQLType(field.type);
            if (!returnType || returnType.kind !== 'OBJECT') return null;

            const objectType = typesByName.get(returnType.name);
            if (!objectType?.fields) return null;

            return {
              name: field.name,
              label: field.name.charAt(0).toUpperCase() + field.name.slice(1).replace(/_/g, ' '),
              type: 'query',
              fields: objectType.fields.map((f: any) => {
                const fieldType = unwrapGraphQLType(f.type);
                return {
                  name: f.name,
                  label: f.name,
                  type: mapGraphQLScalarToFieldType(fieldType?.kind || 'SCALAR', fieldType?.name || null)
                };
              })
            };
          })
          .filter((e: any) => e !== null);

        return { entities };
      } catch (error: any) {
        logger.error('Failed to discover GraphQL schema:', error.message);
        return { entities: [] };
      }
    }

```

In `fetchData`, add a `graphql` branch immediately after the `api` branch added in a prior
session. Find this exact closing sequence (the end of the `if (type === 'api') { ... }` block):

```typescript
        } catch (error: any) {
          logger.error(`API request failed: ${url}`, { error: error.message });
          throw new AppError(`API request failed: ${error.message}`, 502);
        }
      }
```

and insert the new branch immediately after that final `      }` line (same 6-space
indentation level as the `if (type === 'api')` line above it):

```typescript
      if (type === 'graphql') {
        if (!config.endpoint) throw new AppError('GraphQL endpoint is required', 400);
        if (!config.query) throw new AppError('GraphQL query is required', 400);

        const headers: any = { 'Content-Type': 'application/json' };
        if (Array.isArray(config.headers)) {
          config.headers.forEach((h: any) => {
            if (h.key && h.value) headers[h.key] = h.value;
          });
        }

        try {
          const response = await axios.post(config.endpoint, { query: config.query, variables: config.variables }, { headers });
          if (response.data.errors && response.data.errors.length > 0) {
            throw new AppError(`GraphQL error: ${response.data.errors[0].message}`, 502);
          }
          const rootFieldName = Object.keys(response.data.data || {})[0];
          return normalizeRows(rootFieldName ? response.data.data[rootFieldName] : response.data.data);
        } catch (error: any) {
          if (error instanceof AppError) throw error;
          logger.error(`GraphQL request failed: ${config.endpoint}`, { error: error.message });
          throw new AppError(`GraphQL request failed: ${error.message}`, 502);
        }
      }

```

(`config.query` here is the GraphQL operation text authored by the form builder when binding a
field to this data source in query mode — sourced from stored config, not overridable by public
callers, since Task 4's allowlist already excludes `query` from the public execute() path.)

- [ ] **Step 6: Verify end-to-end against a real public GraphQL API**

Run inside the backend container:

```bash
docker exec quokkaforms-backend npx tsx -e "
import('./src/services/integration.service').then(async ({ integrationService }) => {
  const schema = await integrationService.discoverSchema(null, 'verify-script', {
    type: 'graphql',
    endpoint: 'https://countries.trevorblades.com/graphql'
  });
  console.log(JSON.stringify(schema, null, 2));

  const data = await integrationService.fetchData(null, undefined, {}, {
    type: 'graphql',
    endpoint: 'https://countries.trevorblades.com/graphql',
    query: '{ countries { code name } }'
  });
  console.log(JSON.stringify(data.slice(0, 3), null, 2));
});
"
```

Expected: `discoverSchema` returns an `entities` array including a `countries` entity with
`code`/`name`/etc. fields; `fetchData` returns an array of country objects.

- [ ] **Step 7: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/backend/src/services/data-connectors/graphql-schema-mapper.ts apps/backend/src/services/data-connectors/__tests__/graphql-schema-mapper.test.ts apps/backend/src/services/integration.service.ts
git commit -m "feat: add real GraphQL schema discovery and query execution"
```

---

### Task 10: SQL drivers + shared types + parameterized query builder

**Files:**
- Modify: `apps/backend/package.json` (add `pg`, `mysql2`, `mssql`, `@types/pg`)
- Create: `apps/backend/src/services/data-connectors/sql/types.ts`
- Create: `apps/backend/src/services/data-connectors/sql/query-builder.ts`
- Create: `apps/backend/src/services/data-connectors/sql/__tests__/query-builder.test.ts`

**Interfaces:**
- Produces:
  - `SqlDialect = 'postgres' | 'mysql' | 'mssql'` (type)
  - `SchemaField`, `SchemaEntity`, `DiscoveredSchema`, `SqlConnectionConfig`, `TableModeQuery` (interfaces) — all from `types.ts`
  - `buildTableModeQuery(dialect: SqlDialect, query: TableModeQuery): { sql: string; params: any[] }`
  - `substituteQueryTemplate(dialect: SqlDialect, template: string, variables: Record<string, any>): { sql: string; params: any[] }`
  - both from `query-builder.ts`

- [ ] **Step 1: Install the drivers**

Run: `cd apps/backend && npm install pg mysql2 mssql && npm install --save-dev @types/pg @types/mssql`

(`mysql2` ships its own TypeScript types. `pg` and `mssql` both need separate `@types/*`
packages — confirmed empirically in Task 13 after `mssql@12.7.0` failed to compile with
`TS7016: Could not find a declaration file for module 'mssql'`; corrected here after the fact.)

- [ ] **Step 2: Write the shared types**

```typescript
// apps/backend/src/services/data-connectors/sql/types.ts
export type SqlDialect = 'postgres' | 'mysql' | 'mssql';

export interface SchemaField {
  name: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'object';
}

export interface SchemaEntity {
  name: string;
  label: string;
  type: string;
  fields: SchemaField[];
}

export interface DiscoveredSchema {
  entities: SchemaEntity[];
}

export interface SqlConnectionConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
  schema?: string;
}

export interface QueryFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'starts_with' | 'ends_with' | 'greater_than' | 'less_than' | 'is_empty' | 'is_not_empty';
  value: any;
}

export interface TableModeQuery {
  table: string;
  columns?: string[];
  filters?: QueryFilter[];
  distinct?: string | boolean;
  limit?: number;
}
```

- [ ] **Step 3: Write the failing tests for the query builder**

```typescript
// apps/backend/src/services/data-connectors/sql/__tests__/query-builder.test.ts
import { buildTableModeQuery, substituteQueryTemplate } from '../query-builder';

describe('buildTableModeQuery', () => {
  it('builds a plain SELECT * with no filters (postgres)', () => {
    const { sql, params } = buildTableModeQuery('postgres', { table: 'users' });
    expect(sql).toBe('SELECT * FROM "users"');
    expect(params).toEqual([]);
  });

  it('quotes identifiers per dialect', () => {
    expect(buildTableModeQuery('postgres', { table: 'users' }).sql).toContain('"users"');
    expect(buildTableModeQuery('mysql', { table: 'users' }).sql).toContain('`users`');
    expect(buildTableModeQuery('mssql', { table: 'users' }).sql).toContain('[users]');
  });

  it('rejects an unsafe table identifier', () => {
    expect(() => buildTableModeQuery('postgres', { table: 'users; DROP TABLE users;--' }))
      .toThrow('Invalid identifier');
  });

  it('selects specific columns when provided', () => {
    const { sql } = buildTableModeQuery('postgres', { table: 'users', columns: ['id', 'name'] });
    expect(sql).toBe('SELECT "id", "name" FROM "users"');
  });

  it('builds an equals filter as a parameterized WHERE clause (postgres uses $1, $2...)', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [{ field: 'status', operator: 'equals', value: 'active' }]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE "status" = $1');
    expect(params).toEqual(['active']);
  });

  it('builds a contains filter by wrapping the value in % wildcards', () => {
    const { sql, params } = buildTableModeQuery('mysql', {
      table: 'users',
      filters: [{ field: 'name', operator: 'contains', value: 'ali' }]
    });
    expect(sql).toBe('SELECT * FROM `users` WHERE `name` LIKE ?');
    expect(params).toEqual(['%ali%']);
  });

  it('builds is_empty/is_not_empty with no bound parameter', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [{ field: 'email', operator: 'is_empty', value: null }]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE ("email" IS NULL OR "email" = \'\')');
    expect(params).toEqual([]);
  });

  it('combines multiple filters with AND and increments placeholders in order', () => {
    const { sql, params } = buildTableModeQuery('postgres', {
      table: 'users',
      filters: [
        { field: 'status', operator: 'equals', value: 'active' },
        { field: 'age', operator: 'greater_than', value: 18 }
      ]
    });
    expect(sql).toBe('SELECT * FROM "users" WHERE "status" = $1 AND "age" > $2');
    expect(params).toEqual(['active', 18]);
  });

  it('adds DISTINCT when requested', () => {
    const { sql } = buildTableModeQuery('postgres', { table: 'users', distinct: true });
    expect(sql).toBe('SELECT DISTINCT * FROM "users"');
  });

  it('adds LIMIT for postgres/mysql', () => {
    expect(buildTableModeQuery('postgres', { table: 'users', limit: 10 }).sql).toBe('SELECT * FROM "users" LIMIT 10');
    expect(buildTableModeQuery('mysql', { table: 'users', limit: 10 }).sql).toBe('SELECT * FROM `users` LIMIT 10');
  });

  it('uses TOP instead of LIMIT for mssql', () => {
    const { sql } = buildTableModeQuery('mssql', { table: 'users', limit: 10 });
    expect(sql).toBe('SELECT TOP 10 * FROM [users]');
  });

  it('uses @p1, @p2 placeholders for mssql', () => {
    const { sql, params } = buildTableModeQuery('mssql', {
      table: 'users',
      filters: [{ field: 'status', operator: 'equals', value: 'active' }]
    });
    expect(sql).toBe('SELECT * FROM [users] WHERE [status] = @p1');
    expect(params).toEqual(['active']);
  });
});

describe('substituteQueryTemplate', () => {
  it('replaces a single {{variable}} with a positional placeholder and binds its value', () => {
    const { sql, params } = substituteQueryTemplate('postgres', 'SELECT * FROM users WHERE status = {{status}}', { status: 'active' });
    expect(sql).toBe('SELECT * FROM users WHERE status = $1');
    expect(params).toEqual(['active']);
  });

  it('replaces repeated and multiple distinct variables in order of appearance', () => {
    const { sql, params } = substituteQueryTemplate(
      'mysql',
      'SELECT * FROM orders WHERE user_id = {{userId}} AND status = {{status}} OR owner_id = {{userId}}',
      { userId: 42, status: 'shipped' }
    );
    expect(sql).toBe('SELECT * FROM orders WHERE user_id = ? AND status = ? OR owner_id = ?');
    expect(params).toEqual([42, 'shipped', 42]);
  });

  it('leaves a template with no variables unchanged', () => {
    const { sql, params } = substituteQueryTemplate('postgres', 'SELECT * FROM users', {});
    expect(sql).toBe('SELECT * FROM users');
    expect(params).toEqual([]);
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `cd apps/backend && npx jest query-builder -v`
Expected: FAIL with "Cannot find module '../query-builder'"

- [ ] **Step 5: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/sql/query-builder.ts
import { SqlDialect, TableModeQuery } from './types';

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function quoteIdent(dialect: SqlDialect, ident: string): string {
  if (!IDENTIFIER_PATTERN.test(ident)) {
    throw new Error(`Invalid identifier: ${ident}`);
  }
  if (dialect === 'mysql') return `\`${ident}\``;
  if (dialect === 'mssql') return `[${ident}]`;
  return `"${ident}"`;
}

function placeholder(dialect: SqlDialect, index: number): string {
  if (dialect === 'postgres') return `$${index}`;
  if (dialect === 'mssql') return `@p${index}`;
  return '?';
}

type FilterSqlBuilder = (column: string, placeholderText: string) => string;

const OPERATOR_SQL: Record<string, FilterSqlBuilder> = {
  equals: (col, ph) => `${col} = ${ph}`,
  not_equals: (col, ph) => `${col} != ${ph}`,
  contains: (col, ph) => `${col} LIKE ${ph}`,
  starts_with: (col, ph) => `${col} LIKE ${ph}`,
  ends_with: (col, ph) => `${col} LIKE ${ph}`,
  greater_than: (col, ph) => `${col} > ${ph}`,
  less_than: (col, ph) => `${col} < ${ph}`,
  is_empty: (col) => `(${col} IS NULL OR ${col} = '')`,
  is_not_empty: (col) => `(${col} IS NOT NULL AND ${col} != '')`,
};

const NO_PARAM_OPERATORS = new Set(['is_empty', 'is_not_empty']);

export function buildTableModeQuery(dialect: SqlDialect, query: TableModeQuery): { sql: string; params: any[] } {
  const table = quoteIdent(dialect, query.table);
  const distinctKeyword = query.distinct ? 'DISTINCT ' : '';
  const columns = query.columns && query.columns.length > 0
    ? query.columns.map(c => quoteIdent(dialect, c)).join(', ')
    : '*';

  const params: any[] = [];
  const whereClauses: string[] = [];

  for (const filter of query.filters || []) {
    const build = OPERATOR_SQL[filter.operator];
    if (!build) continue;
    const col = quoteIdent(dialect, filter.field);

    if (NO_PARAM_OPERATORS.has(filter.operator)) {
      whereClauses.push(build(col, ''));
      continue;
    }

    let value = filter.value;
    if (filter.operator === 'contains') value = `%${value}%`;
    if (filter.operator === 'starts_with') value = `${value}%`;
    if (filter.operator === 'ends_with') value = `%${value}`;

    params.push(value);
    whereClauses.push(build(col, placeholder(dialect, params.length)));
  }

  const whereSql = whereClauses.length > 0 ? ` WHERE ${whereClauses.join(' AND ')}` : '';
  const limit = query.limit && query.limit > 0 ? Math.floor(query.limit) : undefined;

  if (dialect === 'mssql') {
    const topSql = limit ? `TOP ${limit} ` : '';
    return { sql: `SELECT ${topSql}${distinctKeyword}${columns} FROM ${table}${whereSql}`, params };
  }

  const limitSql = limit ? ` LIMIT ${limit}` : '';
  return { sql: `SELECT ${distinctKeyword}${columns} FROM ${table}${whereSql}${limitSql}`, params };
}

export function substituteQueryTemplate(dialect: SqlDialect, template: string, variables: Record<string, any>): { sql: string; params: any[] } {
  const params: any[] = [];
  const sql = template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, varName) => {
    params.push(variables[varName]);
    return placeholder(dialect, params.length);
  });
  return { sql, params };
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `cd apps/backend && npx jest query-builder -v`
Expected: PASS (14 tests)

- [ ] **Step 7: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/backend/package.json apps/backend/package-lock.json apps/backend/src/services/data-connectors/sql/
git commit -m "feat: add SQL drivers and parameterized query builder"
```

---

### Task 11: Postgres adapter

**Files:**
- Create: `apps/backend/src/services/data-connectors/sql/postgres.adapter.ts`
- Create: `apps/backend/src/services/data-connectors/sql/__tests__/postgres.adapter.test.ts`

**Interfaces:**
- Consumes: `SqlConnectionConfig`, `TableModeQuery`, `DiscoveredSchema` (Task 10 `types.ts`);
  `buildTableModeQuery`, `substituteQueryTemplate` (Task 10 `query-builder.ts`).
- Produces:
  - `mapPostgresType(dataType: string): SchemaField['type']`
  - `testPostgresConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }>`
  - `discoverPostgresSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema>`
  - `executePostgresTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]>`
  - `executePostgresTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]>`

- [ ] **Step 1: Write the failing test for the pure type-mapping function**

```typescript
// apps/backend/src/services/data-connectors/sql/__tests__/postgres.adapter.test.ts
import { mapPostgresType } from '../postgres.adapter';

describe('mapPostgresType', () => {
  it('maps integer/numeric types to number', () => {
    expect(mapPostgresType('integer')).toBe('number');
    expect(mapPostgresType('bigint')).toBe('number');
    expect(mapPostgresType('numeric')).toBe('number');
    expect(mapPostgresType('real')).toBe('number');
    expect(mapPostgresType('double precision')).toBe('number');
  });

  it('maps boolean to boolean', () => {
    expect(mapPostgresType('boolean')).toBe('boolean');
  });

  it('maps date/timestamp types to date', () => {
    expect(mapPostgresType('date')).toBe('date');
    expect(mapPostgresType('timestamp without time zone')).toBe('date');
    expect(mapPostgresType('timestamp with time zone')).toBe('date');
  });

  it('maps json/jsonb to object', () => {
    expect(mapPostgresType('json')).toBe('object');
    expect(mapPostgresType('jsonb')).toBe('object');
  });

  it('maps unknown/text types to string', () => {
    expect(mapPostgresType('text')).toBe('string');
    expect(mapPostgresType('character varying')).toBe('string');
    expect(mapPostgresType('uuid')).toBe('string');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest postgres.adapter -v`
Expected: FAIL with "Cannot find module '../postgres.adapter'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/sql/postgres.adapter.ts
import { Client } from 'pg';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['integer', 'bigint', 'smallint', 'numeric', 'real', 'double precision', 'decimal']);
const DATE_TYPES = new Set(['date', 'timestamp without time zone', 'timestamp with time zone', 'time without time zone']);
const OBJECT_TYPES = new Set(['json', 'jsonb']);

export function mapPostgresType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (t === 'boolean') return 'boolean';
  if (DATE_TYPES.has(t)) return 'date';
  if (OBJECT_TYPES.has(t)) return 'object';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
    connectionTimeoutMillis: 10000,
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function testPostgresConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, client => client.query('SELECT 1'));
    return { success: true, message: 'Connected successfully to PostgreSQL' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverPostgresSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  const schemaName = config.schema || 'public';

  return withConnection(config, async client => {
    const result = await client.query(
      `SELECT table_name, column_name, data_type
       FROM information_schema.columns
       WHERE table_schema = $1
       ORDER BY table_name, ordinal_position`,
      [schemaName]
    );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of result.rows) {
      if (!entities.has(row.table_name)) {
        entities.set(row.table_name, {
          name: row.table_name,
          label: row.table_name.charAt(0).toUpperCase() + row.table_name.slice(1).replace(/_/g, ' '),
          type: 'table',
          fields: []
        });
      }
      entities.get(row.table_name)!.fields.push({
        name: row.column_name,
        label: row.column_name,
        type: mapPostgresType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executePostgresTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql, params } = buildTableModeQuery('postgres', query);
  return withConnection(config, async client => {
    const result = await client.query(sql, params);
    return result.rows;
  });
}

export async function executePostgresTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql, params } = substituteQueryTemplate('postgres', template, variables);
  return withConnection(config, async client => {
    const result = await client.query(sql, params);
    return result.rows;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest postgres.adapter -v`
Expected: PASS (5 tests)

- [ ] **Step 5: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

(Live connection behavior — `testPostgresConnection`, `discoverPostgresSchema`,
`executePostgresTableQuery`, `executePostgresTemplateQuery` — is verified end-to-end in Task 16
against the real `quokkaforms-postgres` container already running in this stack, rather than
mocked here.)

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/services/data-connectors/sql/postgres.adapter.ts apps/backend/src/services/data-connectors/sql/__tests__/postgres.adapter.test.ts
git commit -m "feat: add Postgres adapter (schema discovery + parameterized query execution)"
```

---

### Task 12: MySQL adapter

**Files:**
- Create: `apps/backend/src/services/data-connectors/sql/mysql.adapter.ts`
- Create: `apps/backend/src/services/data-connectors/sql/__tests__/mysql.adapter.test.ts`

**Interfaces:**
- Consumes: same Task 10 types/query-builder as Task 11.
- Produces: `mapMysqlType`, `testMysqlConnection`, `discoverMysqlSchema`, `executeMysqlTableQuery`,
  `executeMysqlTemplateQuery` — same shapes as the Postgres equivalents in Task 11, substituting
  `mysql` for `postgres` in each name.

- [ ] **Step 1: Write the failing test for the pure type-mapping function**

```typescript
// apps/backend/src/services/data-connectors/sql/__tests__/mysql.adapter.test.ts
import { mapMysqlType } from '../mysql.adapter';

describe('mapMysqlType', () => {
  it('maps integer/decimal types to number', () => {
    expect(mapMysqlType('int')).toBe('number');
    expect(mapMysqlType('bigint')).toBe('number');
    expect(mapMysqlType('smallint')).toBe('number');
    expect(mapMysqlType('tinyint')).toBe('number');
    expect(mapMysqlType('decimal')).toBe('number');
    expect(mapMysqlType('float')).toBe('number');
    expect(mapMysqlType('double')).toBe('number');
  });

  it('maps date/datetime/timestamp/time types to date', () => {
    expect(mapMysqlType('date')).toBe('date');
    expect(mapMysqlType('datetime')).toBe('date');
    expect(mapMysqlType('timestamp')).toBe('date');
    expect(mapMysqlType('time')).toBe('date');
  });

  it('maps json to object', () => {
    expect(mapMysqlType('json')).toBe('object');
  });

  it('maps varchar/text/char/enum types to string', () => {
    expect(mapMysqlType('varchar')).toBe('string');
    expect(mapMysqlType('text')).toBe('string');
    expect(mapMysqlType('char')).toBe('string');
    expect(mapMysqlType('enum')).toBe('string');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest mysql.adapter -v`
Expected: FAIL with "Cannot find module '../mysql.adapter'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/sql/mysql.adapter.ts
import mysql from 'mysql2/promise';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['int', 'bigint', 'smallint', 'tinyint', 'mediumint', 'decimal', 'float', 'double']);
const DATE_TYPES = new Set(['date', 'datetime', 'timestamp', 'time']);
const OBJECT_TYPES = new Set(['json']);

export function mapMysqlType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (DATE_TYPES.has(t)) return 'date';
  if (OBJECT_TYPES.has(t)) return 'object';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (connection: mysql.Connection) => Promise<T>): Promise<T> {
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ssl: config.ssl ? {} : undefined,
    connectTimeout: 10000,
  });
  try {
    return await fn(connection);
  } finally {
    await connection.end();
  }
}

export async function testMysqlConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, connection => connection.query('SELECT 1'));
    return { success: true, message: 'Connected successfully to MySQL' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverMysqlSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  return withConnection(config, async connection => {
    const [rows] = await connection.query(
      `SELECT table_name AS table_name, column_name AS column_name, data_type AS data_type
       FROM information_schema.columns
       WHERE table_schema = ?
       ORDER BY table_name, ordinal_position`,
      [config.database]
    );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of rows as any[]) {
      if (!entities.has(row.table_name)) {
        entities.set(row.table_name, {
          name: row.table_name,
          label: row.table_name.charAt(0).toUpperCase() + row.table_name.slice(1).replace(/_/g, ' '),
          type: 'table',
          fields: []
        });
      }
      entities.get(row.table_name)!.fields.push({
        name: row.column_name,
        label: row.column_name,
        type: mapMysqlType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executeMysqlTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql, params } = buildTableModeQuery('mysql', query);
  return withConnection(config, async connection => {
    const [rows] = await connection.execute(sql, params);
    return rows as any[];
  });
}

export async function executeMysqlTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql, params } = substituteQueryTemplate('mysql', template, variables);
  return withConnection(config, async connection => {
    const [rows] = await connection.execute(sql, params);
    return rows as any[];
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest mysql.adapter -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

(Live connection behavior is verified end-to-end in Task 16 against a disposable MySQL
container.)

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/services/data-connectors/sql/mysql.adapter.ts apps/backend/src/services/data-connectors/sql/__tests__/mysql.adapter.test.ts
git commit -m "feat: add MySQL adapter (schema discovery + parameterized query execution)"
```

---

### Task 13: SQL Server adapter

**Files:**
- Create: `apps/backend/src/services/data-connectors/sql/mssql.adapter.ts`
- Create: `apps/backend/src/services/data-connectors/sql/__tests__/mssql.adapter.test.ts`

**Interfaces:**
- Consumes: same Task 10 types/query-builder as Tasks 11-12.
- Produces: `mapMssqlType`, `testMssqlConnection`, `discoverMssqlSchema`, `executeMssqlTableQuery`,
  `executeMssqlTemplateQuery` — same shapes as Tasks 11-12, substituting `mssql`.

Note: unlike `pg`'s `$1, $2` and `mysql2`'s positional `?`, the `mssql` package binds parameters
by **name** via `request.input(name, value)`, referenced in the query text as `@name`. Since
`query-builder.ts`'s mssql placeholders are already named `@p1`, `@p2`, ..., the adapter binds
each array param to `p1`, `p2`, ... in order.

- [ ] **Step 1: Write the failing test for the pure type-mapping function**

```typescript
// apps/backend/src/services/data-connectors/sql/__tests__/mssql.adapter.test.ts
import { mapMssqlType } from '../mssql.adapter';

describe('mapMssqlType', () => {
  it('maps integer/decimal/float types to number', () => {
    expect(mapMssqlType('int')).toBe('number');
    expect(mapMssqlType('bigint')).toBe('number');
    expect(mapMssqlType('smallint')).toBe('number');
    expect(mapMssqlType('tinyint')).toBe('number');
    expect(mapMssqlType('decimal')).toBe('number');
    expect(mapMssqlType('numeric')).toBe('number');
    expect(mapMssqlType('float')).toBe('number');
    expect(mapMssqlType('real')).toBe('number');
  });

  it('maps bit to boolean', () => {
    expect(mapMssqlType('bit')).toBe('boolean');
  });

  it('maps date/datetime family types to date', () => {
    expect(mapMssqlType('date')).toBe('date');
    expect(mapMssqlType('datetime')).toBe('date');
    expect(mapMssqlType('datetime2')).toBe('date');
    expect(mapMssqlType('smalldatetime')).toBe('date');
    expect(mapMssqlType('time')).toBe('date');
  });

  it('maps varchar/nvarchar/char/uniqueidentifier types to string', () => {
    expect(mapMssqlType('varchar')).toBe('string');
    expect(mapMssqlType('nvarchar')).toBe('string');
    expect(mapMssqlType('char')).toBe('string');
    expect(mapMssqlType('uniqueidentifier')).toBe('string');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest mssql.adapter -v`
Expected: FAIL with "Cannot find module '../mssql.adapter'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/sql/mssql.adapter.ts
import sql from 'mssql';
import { SqlConnectionConfig, DiscoveredSchema, TableModeQuery, SchemaField } from './types';
import { buildTableModeQuery, substituteQueryTemplate } from './query-builder';

const NUMBER_TYPES = new Set(['int', 'bigint', 'smallint', 'tinyint', 'decimal', 'numeric', 'float', 'real']);
const DATE_TYPES = new Set(['date', 'datetime', 'datetime2', 'smalldatetime', 'time', 'datetimeoffset']);

export function mapMssqlType(dataType: string): SchemaField['type'] {
  const t = dataType.toLowerCase();
  if (NUMBER_TYPES.has(t)) return 'number';
  if (t === 'bit') return 'boolean';
  if (DATE_TYPES.has(t)) return 'date';
  return 'string';
}

async function withConnection<T>(config: SqlConnectionConfig, fn: (pool: sql.ConnectionPool) => Promise<T>): Promise<T> {
  const pool = new sql.ConnectionPool({
    server: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    options: {
      encrypt: !!config.ssl,
      trustServerCertificate: !config.ssl,
    },
    connectionTimeout: 10000,
  });
  try {
    await pool.connect();
    return await fn(pool);
  } finally {
    await pool.close().catch(() => {});
  }
}

function bindParams(request: sql.Request, params: any[]): void {
  params.forEach((value, index) => {
    request.input(`p${index + 1}`, value);
  });
}

export async function testMssqlConnection(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }> {
  try {
    await withConnection(config, pool => pool.request().query('SELECT 1'));
    return { success: true, message: 'Connected successfully to SQL Server' };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function discoverMssqlSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema> {
  const schemaName = config.schema || 'dbo';

  return withConnection(config, async pool => {
    const result = await pool.request()
      .input('schema', schemaName)
      .query(
        `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name, DATA_TYPE AS data_type
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = @schema
         ORDER BY TABLE_NAME, ORDINAL_POSITION`
      );

    const entities = new Map<string, DiscoveredSchema['entities'][number]>();
    for (const row of result.recordset) {
      if (!entities.has(row.table_name)) {
        entities.set(row.table_name, {
          name: row.table_name,
          label: row.table_name.charAt(0).toUpperCase() + row.table_name.slice(1).replace(/_/g, ' '),
          type: 'table',
          fields: []
        });
      }
      entities.get(row.table_name)!.fields.push({
        name: row.column_name,
        label: row.column_name,
        type: mapMssqlType(row.data_type)
      });
    }

    return { entities: Array.from(entities.values()) };
  });
}

export async function executeMssqlTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]> {
  const { sql: sqlText, params } = buildTableModeQuery('mssql', query);
  return withConnection(config, async pool => {
    const request = pool.request();
    bindParams(request, params);
    const result = await request.query(sqlText);
    return result.recordset;
  });
}

export async function executeMssqlTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]> {
  const { sql: sqlText, params } = substituteQueryTemplate('mssql', template, variables);
  return withConnection(config, async pool => {
    const request = pool.request();
    bindParams(request, params);
    const result = await request.query(sqlText);
    return result.recordset;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest mssql.adapter -v`
Expected: PASS (4 tests)

- [ ] **Step 5: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

(Live connection behavior is verified end-to-end in Task 16 against a disposable SQL Server
container.)

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/services/data-connectors/sql/mssql.adapter.ts apps/backend/src/services/data-connectors/sql/__tests__/mssql.adapter.test.ts
git commit -m "feat: add SQL Server adapter (schema discovery + parameterized query execution)"
```

---

### Task 14: Wire SQL adapters into IntegrationService, replacing the mocks

**Files:**
- Create: `apps/backend/src/services/data-connectors/sql/dispatch.ts`
- Create: `apps/backend/src/services/data-connectors/sql/__tests__/dispatch.test.ts`
- Modify: `apps/backend/src/services/integration.service.ts` (replace the three existing mock
  blocks in `fetchData`, `discoverSchema`, and `testConnection`)

**Interfaces:**
- Consumes: Tasks 11-13's adapter functions; `SqlDialect`, `SqlConnectionConfig` from Task 10.
- Produces:
  - `SQL_ADAPTERS: Record<SqlDialect, SqlAdapter>` (a lookup table with `test`,
    `discoverSchema`, `executeTableQuery`, `executeTemplateQuery` per dialect)
  - `toSqlConnectionConfig(config: any): SqlConnectionConfig`

- [ ] **Step 1: Write the failing test for `toSqlConnectionConfig`**

```typescript
// apps/backend/src/services/data-connectors/sql/__tests__/dispatch.test.ts
import { toSqlConnectionConfig, SQL_ADAPTERS } from '../dispatch';

describe('toSqlConnectionConfig', () => {
  it('extracts and coerces connection fields from a raw config object', () => {
    const result = toSqlConnectionConfig({
      host: 'db.example.com',
      port: '5432',
      database: 'mydb',
      username: 'admin',
      password: 'secret',
      ssl: true,
      schema: 'public',
      unrelatedField: 'ignored'
    });

    expect(result).toEqual({
      host: 'db.example.com',
      port: 5432,
      database: 'mydb',
      username: 'admin',
      password: 'secret',
      ssl: true,
      schema: 'public'
    });
  });
});

describe('SQL_ADAPTERS', () => {
  it('has an entry for each supported dialect with all four operations', () => {
    for (const dialect of ['postgres', 'mysql', 'mssql'] as const) {
      expect(typeof SQL_ADAPTERS[dialect].test).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].discoverSchema).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].executeTableQuery).toBe('function');
      expect(typeof SQL_ADAPTERS[dialect].executeTemplateQuery).toBe('function');
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest data-connectors/sql/__tests__/dispatch -v`
Expected: FAIL with "Cannot find module '../dispatch'"

- [ ] **Step 3: Write the implementation**

```typescript
// apps/backend/src/services/data-connectors/sql/dispatch.ts
import { SqlDialect, SqlConnectionConfig, DiscoveredSchema, TableModeQuery } from './types';
import * as postgresAdapter from './postgres.adapter';
import * as mysqlAdapter from './mysql.adapter';
import * as mssqlAdapter from './mssql.adapter';

export interface SqlAdapter {
  test(config: SqlConnectionConfig): Promise<{ success: boolean; message?: string }>;
  discoverSchema(config: SqlConnectionConfig): Promise<DiscoveredSchema>;
  executeTableQuery(config: SqlConnectionConfig, query: TableModeQuery): Promise<any[]>;
  executeTemplateQuery(config: SqlConnectionConfig, template: string, variables: Record<string, any>): Promise<any[]>;
}

export const SQL_ADAPTERS: Record<SqlDialect, SqlAdapter> = {
  postgres: {
    test: postgresAdapter.testPostgresConnection,
    discoverSchema: postgresAdapter.discoverPostgresSchema,
    executeTableQuery: postgresAdapter.executePostgresTableQuery,
    executeTemplateQuery: postgresAdapter.executePostgresTemplateQuery,
  },
  mysql: {
    test: mysqlAdapter.testMysqlConnection,
    discoverSchema: mysqlAdapter.discoverMysqlSchema,
    executeTableQuery: mysqlAdapter.executeMysqlTableQuery,
    executeTemplateQuery: mysqlAdapter.executeMysqlTemplateQuery,
  },
  mssql: {
    test: mssqlAdapter.testMssqlConnection,
    discoverSchema: mssqlAdapter.discoverMssqlSchema,
    executeTableQuery: mssqlAdapter.executeMssqlTableQuery,
    executeTemplateQuery: mssqlAdapter.executeMssqlTemplateQuery,
  },
};

export function toSqlConnectionConfig(config: any): SqlConnectionConfig {
  return {
    host: config.host,
    port: Number(config.port),
    database: config.database,
    username: config.username,
    password: config.password,
    ssl: !!config.ssl,
    schema: config.schema,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest data-connectors/sql/__tests__/dispatch -v`
Expected: PASS (2 tests)

- [ ] **Step 5: Replace the mock `testConnection` branch**

In `apps/backend/src/services/integration.service.ts`, add the imports near the top:

```typescript
import { SQL_ADAPTERS, toSqlConnectionConfig } from './data-connectors/sql/dispatch';
import { SqlDialect } from './data-connectors/sql/types';
```

Find this exact block inside `testConnection`:

```typescript
      } else if (['postgres', 'mysql', 'mssql'].includes(activeType)) {
        // Mock test since we don't have db drivers installed
        // We validate that the required fields are present
        if (config.host && config.port && config.database && config.username) {
             return { success: true, message: `Configuration valid (Connection test requires ${activeType} driver)` };
        }
        return { success: false, message: 'Missing required connection details (host, port, database, username)' };
```

Replace with:

```typescript
      } else if (['postgres', 'mysql', 'mssql'].includes(activeType)) {
        if (!config.host || !config.port || !config.database || !config.username) {
          return { success: false, message: 'Missing required connection details (host, port, database, username)' };
        }
        return SQL_ADAPTERS[activeType as SqlDialect].test(toSqlConnectionConfig(config));
```

(leave the following `} else if (activeType === 'google_sheets') {` and everything after it
untouched.)

- [ ] **Step 6: Replace the mock `discoverSchema` branch**

Find this exact block inside `discoverSchema`:

```typescript
    // Fallback or other types (mock for now for DBs as we don't have drivers)
    if (['postgres', 'mysql', 'mssql'].includes(type)) {
      // Return mock schema for demonstration
      return {
        entities: [
          {
            name: 'users',
            label: 'Users',
            type: 'table',
            fields: [
              { name: 'id', label: 'ID', type: 'number' },
              { name: 'email', label: 'Email', type: 'string' },
              { name: 'created_at', label: 'Created At', type: 'date' }
            ]
          },
          {
            name: 'orders',
            label: 'Orders',
            type: 'table',
            fields: [
              { name: 'id', label: 'ID', type: 'number' },
              { name: 'user_id', label: 'User ID', type: 'number' },
              { name: 'total', label: 'Total', type: 'number' }
            ]
          }
        ]
      };
    }
```

Replace with:

```typescript
    if (['postgres', 'mysql', 'mssql'].includes(type)) {
      try {
        return await SQL_ADAPTERS[type as SqlDialect].discoverSchema(toSqlConnectionConfig(config));
      } catch (error: any) {
        logger.error(`Failed to discover ${type} schema:`, error.message);
        return { entities: [] };
      }
    }
```

- [ ] **Step 7: Replace the mock `fetchData` branch**

Find this exact block inside `fetchData`:

```typescript
      // Mock DB support
      if (['postgres', 'mysql', 'mssql'].includes(type)) {
         // Mock data for demo purposes since we don't have drivers
         if (config.objectName === 'users' || (params?.query && params.query.includes('users'))) {
            return [
               { id: 1, email: 'alice@example.com', name: 'Alice', created_at: '2023-01-01' },
               { id: 2, email: 'bob@example.com', name: 'Bob', created_at: '2023-01-02' }
            ];
         }
         if (config.objectName === 'orders' || (params?.query && params.query.includes('orders'))) {
            return [
               { id: 101, user_id: 1, total: 50.00 },
               { id: 102, user_id: 2, total: 120.50 }
            ];
         }
         return [];
      }
```

Replace with:

```typescript
      if (['postgres', 'mysql', 'mssql'].includes(type)) {
        const dialect = type as SqlDialect;
        const sqlConfig = toSqlConnectionConfig(config);

        if (config.query) {
          return SQL_ADAPTERS[dialect].executeTemplateQuery(sqlConfig, config.query, config.variables || {});
        }

        const table = config.table || config.tableName || config.objectName;
        if (table) {
          return SQL_ADAPTERS[dialect].executeTableQuery(sqlConfig, {
            table,
            columns: config.columns,
            filters: config.filters,
            distinct: config.distinct,
            limit: config.limit
          });
        }

        throw new AppError('Either a table or a query must be configured for this data source', 400);
      }
```

- [ ] **Step 8: Run the full backend test suite**

Run: `cd apps/backend && npx jest -v`
Expected: PASS

(Live end-to-end verification of these three replaced branches against real Postgres/MySQL/SQL
Server happens in Task 16.)

- [ ] **Step 9: Commit**

```bash
git add apps/backend/src/services/data-connectors/sql/dispatch.ts apps/backend/src/services/data-connectors/sql/__tests__/dispatch.test.ts apps/backend/src/services/integration.service.ts
git commit -m "feat: replace mocked SQL database connectors with real driver dispatch"
```

---

### Amendment (post-Task-14 review): authorize the legacy `/integrations/:id/fetch-data` route before letting it reach real SQL

Task 14's review found that `POST /integrations/:id/fetch-data` (`apps/backend/src/routes/integration.routes.ts:9`, registered *before* `authenticateToken` — fully public, no ownership check) sends the client's raw `query` string only via `fetchData`'s 3rd parameter (`params`), the same convention the pre-existing `api` branch already reads via `params?.query` (`integration.service.ts:553`) as a deliberate public-override escape hatch. The new SQL branch (Task 14) only reads the trusted `config.query`, so today it correctly throws a 400 for this call path instead of executing anything — but simply adding the same `params?.query` fallback (to restore parity with the sibling branches) would let an **unauthenticated, unowned** request execute arbitrary client-supplied SQL against a real Postgres/MySQL/SQL Server database for any Integration ID in the system. This is a materially different — and much worse — risk than existed before Task 14 (when this endpoint only ever touched mocked or CSV data).

Decision: authorize this endpoint the same way `/data-sources/:id/execute` already is, *then* it's safe to add the `params?.query` fallback for SQL types.

**Files:**
- Modify: `apps/backend/src/services/form.service.ts` (widen `findDataSourceField`'s match condition)
- Modify: `apps/backend/src/controllers/integration.controller.ts` (`fetchData`, add the auth gate)
- Modify: `apps/frontend/src/hooks/useDataSource.ts` (send form context on the `csv`/`database` branch)
- Modify: `apps/backend/src/services/integration.service.ts` (SQL branch, add the `params?.query` fallback)
- Create: `apps/backend/src/services/__tests__/form.service.test.ts` additions (new test), `apps/backend/src/controllers/__tests__/integration.controller.test.ts` (new file, if one doesn't already exist — check first)

**Step 1: Widen `FormService.findDataSourceField` to also match the legacy `connectionId` field shape**

The legacy `DataSourceSettings.tsx` builder stores an Integration ID as `field.properties.dataSource.connectionId` (distinct from the newer `DataSourceBinding.tsx`, which stores `field.properties.dataSource.dataSourceId`). Find this block in `findDataSourceField` (added in Task 15's own `form.service.ts` refactor — if Task 15 hasn't run yet in your execution order, this same block currently lives inside `validateDataSourceAccess`'s `checkField` closure instead; adapt to whichever currently exists):

```typescript
      if (field.properties?.dataSource === dataSourceId || field.properties?.dataSource?.dataSourceId === dataSourceId) {
        return field;
      }
```

Replace with:

```typescript
      if (
        field.properties?.dataSource === dataSourceId ||
        field.properties?.dataSource?.dataSourceId === dataSourceId ||
        field.properties?.dataSource?.connectionId === dataSourceId
      ) {
        return field;
      }
```

(DataSource IDs and Integration IDs are both `cuid`s from disjoint tables, so there's no realistic collision risk in matching both ID spaces with the same lookup.)

**Step 2: Add the auth gate to `IntegrationController.fetchData`**

Replace the existing method:

```typescript
  async fetchData(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;

      const { id } = req.params;
      const { query, filters, distinct, limit } = req.body; 

      let data = await integrationService.fetchData(id, userId, { query });
      
      // Apply post-processing (filters, distinct, limit)
      data = applyDataProcessing(data, { filters, distinct, limit });
      
      res.json(data);
    } catch (error) {
      logger.error('Error fetching data:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }
```

with:

```typescript
  async fetchData(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { query, filters, distinct, limit, _formId, _versionId, _password } = req.body;

      if (!userId) {
        if (!_formId) {
          res.status(401).json({ error: 'Unauthorized: Authentication or Form Context required' });
          return;
        }

        const formService = new FormService();
        const form = await formService.getPublicForm(_formId, _versionId, _password);
        if (!form) {
          res.status(403).json({ error: 'Access denied: Invalid form or credentials' });
          return;
        }

        const isAuthorized = formService.validateDataSourceAccess(form, id);
        if (!isAuthorized) {
          res.status(403).json({ error: 'Access denied: Integration not authorized for this form' });
          return;
        }
      }

      let data = await integrationService.fetchData(id, userId, { query });

      // Apply post-processing (filters, distinct, limit)
      data = applyDataProcessing(data, { filters, distinct, limit });

      res.json(data);
    } catch (error) {
      logger.error('Error fetching data:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }
```

Add the `FormService` import at the top of the file if not already present (check first — `data-source.controller.ts` imports it as `import { FormService } from '../services/form.service';`).

**Step 3: Send form context from the frontend's legacy `csv`/`database` branch**

In `apps/frontend/src/hooks/useDataSource.ts`, find:

```typescript
        } else if (stableConfig.type === 'csv' || stableConfig.type === 'database') {
          if (!stableConfig.connectionId) return { options: [], raw: [] };
          
          // Use integrationService directly but pass config for backend filtering
          const params: any = {
             query: processedConfig.query
          };
          
          if (processedConfig.filters) params.filters = processedConfig.filters;
          if (processedConfig.distinct) params.distinct = processedConfig.distinct;
          if (processedConfig.limit) params.limit = processedConfig.limit;

          const data = await integrationService.fetchData(stableConfig.connectionId, params, { skipAuthRedirect: true });
```

Replace with (adds the same `_formId`/`_versionId`/`_password` triple the `global` branch a few lines above already sends):

```typescript
        } else if (stableConfig.type === 'csv' || stableConfig.type === 'database') {
          if (!stableConfig.connectionId) return { options: [], raw: [] };
          
          // Use integrationService directly but pass config for backend filtering
          const params: any = {
             query: processedConfig.query,
             _formId: formId,
             _versionId: versionId,
             _password: password
          };
          
          if (processedConfig.filters) params.filters = processedConfig.filters;
          if (processedConfig.distinct) params.distinct = processedConfig.distinct;
          if (processedConfig.limit) params.limit = processedConfig.limit;

          const data = await integrationService.fetchData(stableConfig.connectionId, params, { skipAuthRedirect: true });
```

**Step 4: Add the `params?.query` fallback to the SQL branch in `fetchData`**

Now that the endpoint is authorized, find the SQL branch in `apps/backend/src/services/integration.service.ts`:

```typescript
      if (['postgres', 'mysql', 'mssql'].includes(type)) {
        const dialect = type as SqlDialect;
        const sqlConfig = toSqlConnectionConfig(config);

        if (config.query) {
          return SQL_ADAPTERS[dialect].executeTemplateQuery(sqlConfig, config.query, config.variables || {});
        }
```

Replace the `if (config.query)` line with:

```typescript
      if (['postgres', 'mysql', 'mssql'].includes(type)) {
        const dialect = type as SqlDialect;
        const sqlConfig = toSqlConnectionConfig(config);

        const queryText = config.query || params?.query;
        if (queryText) {
          return SQL_ADAPTERS[dialect].executeTemplateQuery(sqlConfig, queryText, config.variables || {});
        }
```

- [ ] **Step 5: Write tests**

For `FormService`: add a test confirming `findDataSourceField`/`validateDataSourceAccess` also matches on `properties.dataSource.connectionId`.

For `IntegrationController.fetchData`: add tests (mocking `integrationService`/`FormService`) confirming: (a) an unauthenticated request with no `_formId` gets 401; (b) an unauthenticated request with a `_formId` whose form doesn't reference this integration gets 403; (c) an unauthenticated request with a `_formId` whose form DOES reference this integration (via `connectionId`) succeeds; (d) an authenticated request (has `userId`) succeeds without needing `_formId` at all, matching today's admin/builder behavior.

- [ ] **Step 6: Verify live**

Run the full backend suite. Then, using the running dev stack, confirm via a real HTTP call (e.g. `curl -X POST http://localhost:3001/api/integrations/<id>/fetch-data` with no auth header and no `_formId` in the body) that it now returns 401 instead of silently executing, and that a request with a valid `_formId`/matching form still works.

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/services/form.service.ts apps/backend/src/controllers/integration.controller.ts apps/frontend/src/hooks/useDataSource.ts apps/backend/src/services/integration.service.ts
git commit -m "fix: authorize the legacy /integrations/:id/fetch-data route before allowing SQL query passthrough"
```

---

### Task 15: Query-mode security split (public path never trusts client SQL text)

**Already done (via an earlier amendment to Task 14):** `FormService.findDataSourceField`,
`validateDataSourceAccess` (refactored to use it), and `getDataSourceQueryTemplate` already exist
in `apps/backend/src/services/form.service.ts` — they were built early, during a Task 14 review
fix, to close an equivalent SQL-injection-adjacent hole on the older
`/integrations/:id/fetch-data` route. Their signatures and behavior match exactly what this task
originally specified below (verify this against the live file before starting — don't recreate
them). `apps/backend/src/services/__tests__/form.service.test.ts` also already has
`describe('validateDataSourceAccess', ...)` and `describe('getDataSourceQueryTemplate', ...)`
blocks covering them (using a `connectionId`-shaped fixture, not the `dataSourceId`-shaped one
originally planned below — both shapes are matched by the live `findDataSourceField`, so this is
fine; add the `dataSourceId`-shaped cases from the original Step 1 test below only if you want
extra belt-and-suspenders coverage for that specific shape, it's not required).

**Files:**
- Modify: `apps/backend/src/controllers/data-source.controller.ts:110-155` (`execute`)
- Modify: `apps/backend/src/services/data-source.service.ts` (`execute`, extending Task 4's version)
- Modify: `apps/backend/src/services/__tests__/data-source.service.test.ts` (new tests, extending Task 4's file)

**Interfaces:**
- Produces:
  - `DataSourceService.execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean, authoritativeQueryTemplate?: string): Promise<any[]>` — adds the 5th
    parameter to Task 4's signature.
- Consumes (already exist, do not recreate):
  - `FormService.validateDataSourceAccess(form: any, dataSourceId: string): boolean`
  - `FormService.getDataSourceQueryTemplate(form: any, dataSourceId: string): string | null`

- [ ] **Step 1: Write the failing test**

Add to `apps/backend/src/services/__tests__/data-source.service.test.ts` (the file created in
Task 4), a new test in the existing `describe('DataSourceService.execute', ...)` block:

```typescript
  it('forces config.query to the server-provided authoritative template for database sources, ignoring anything the client could have supplied', async () => {
    (prisma.dataSource.findUnique as jest.Mock).mockResolvedValue({
      id: 'ds1',
      integrationId: null,
      config: { type: 'database', host: 'db.internal', port: 5432, database: 'app', username: 'reader', password: 'secret' }
    });

    await service.execute(
      'ds1',
      undefined,
      { variables: { status: 'active' } },
      false,
      'SELECT id, name FROM users WHERE status = {{status}}'
    );

    const configPassedToFetchData = mockFetchData.mock.calls[0][3];
    expect(configPassedToFetchData.query).toBe('SELECT id, name FROM users WHERE status = {{status}}');
    expect(configPassedToFetchData.variables).toEqual({ status: 'active' });
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest data-source.service --verbose`
Expected: FAIL — `DataSourceService.execute` doesn't accept a 5th parameter yet.

- [ ] **Step 3: Update `DataSourceController.execute`**

Replace the `execute` method in `apps/backend/src/controllers/data-source.controller.ts`:

```typescript
  execute = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      // Allow passing runtime parameters (e.g. query params for filtering)
      const params = req.query as any;

      let authoritativeQueryTemplate: string | undefined;

      // Access Control Logic
      if (!userId) {
        // Public access requires valid form context
        const formId = params._formId;
        const versionId = params._versionId;
        const password = params._password;

        if (!formId) {
          throw new AppError('Unauthorized: Authentication or Form Context required', 401);
        }

        // Validate Form Access
        const formService = new FormService();
        const form = await formService.getPublicForm(formId, versionId, password);

        if (!form) {
          throw new AppError('Access denied: Invalid form or credentials', 403);
        }

        // Validate Data Source Usage in Form
        const isAuthorized = formService.validateDataSourceAccess(form, id);
        if (!isAuthorized) {
          throw new AppError('Access denied: Data source not authorized for this form', 403);
        }

        // For a database query-mode source, the SQL text must come from this server-loaded,
        // published form schema — never from the client request — so a tampered request can't
        // smuggle in different SQL. Non-database types and table-mode bindings are unaffected
        // (this resolves to null for them).
        authoritativeQueryTemplate = formService.getDataSourceQueryTemplate(form, id) || undefined;
      }

      const data = await this.dataSourceService.execute(id, userId, params, !!userId, authoritativeQueryTemplate);
      res.json(data);
    } catch (error: any) {
      logger.error('Error executing data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        // Return actual error message for debugging purposes
        res.status(500).json({ message: error.message || 'Internal server error' });
      }
    }
  };
```

- [ ] **Step 4: Update `DataSourceService.execute`**

Replace the `execute` method (as written in Task 4) in `apps/backend/src/services/data-source.service.ts`:

```typescript
  async execute(id: string, userId: string | undefined, params: any, isAuthenticated: boolean, authoritativeQueryTemplate?: string) {
    logger.info(`Executing data source ${id} for user ${userId}`);
    const dataSource = await this.findById(id);
    if (!dataSource) {
      logger.error(`Data source ${id} not found`);
      throw new Error('Data source not found');
    }

    const safeParams = isAuthenticated
      ? params
      : Object.fromEntries(
          Object.entries(params || {}).filter(([key]) =>
            DataSourceService.PUBLIC_EXECUTE_ALLOWED_KEYS.includes(key)
          )
        );

    // Merge stored config with runtime params (if any)
    // Runtime params might handle pagination, filtering, etc.
    const config: any = {
      ...dataSource.config as object,
      ...safeParams
    };

    if (authoritativeQueryTemplate && (dataSource.config as any)?.type === 'database') {
      config.query = authoritativeQueryTemplate;
    }

    logger.info(`Data source config:`, { config, integrationId: dataSource.integrationId });

    // Delegate to IntegrationService to handle the actual execution
    // We pass the integration ID and the merged config
    let data = await this.integrationService.fetchData(
      dataSource.integrationId,
      userId,
      safeParams,
      config
    );

    // Apply Filters, Distinct, Limit
    data = applyDataProcessing(data, config);

    return data;
  }
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/backend && npx jest data-source.service --verbose`
Expected: PASS (all `DataSourceService` tests in that file, including the new one)

- [ ] **Step 6: Run the full backend test suite**

Run: `cd apps/backend && npx jest --verbose`
Expected: PASS (same pre-existing unrelated failures as every prior task — no new ones)

- [ ] **Step 7: Commit**

```bash
git add apps/backend/src/controllers/data-source.controller.ts apps/backend/src/services/data-source.service.ts apps/backend/src/services/__tests__/data-source.service.test.ts
git commit -m "fix: source database query-mode SQL text from the server-loaded form schema on the public path"
```

---

### Task 16: End-to-end verification against real Postgres, MySQL, and SQL Server

**Files:** none (verification only — no code changes)

**Interfaces:** none — this task exercises the adapters built in Tasks 11-14 against real
database instances to prove they work, the same way the REST API fix was verified in a prior
session.

- [ ] **Step 1: Verify Postgres using the already-running `quokkaforms-postgres` container**

Create a scratch table with test data:

```bash
docker exec quokkaforms-postgres psql -U postgres -d quokkaforms -c "
CREATE TABLE IF NOT EXISTS _e2e_test_users (id SERIAL PRIMARY KEY, name TEXT, status TEXT, created_at TIMESTAMP DEFAULT now());
INSERT INTO _e2e_test_users (name, status) VALUES ('Alice','active'), ('Bob','inactive'), ('Carol','active');
"
```

Run the verification script inside the backend container (connects to the `postgres` service by
its docker-compose name, matching how `apps/backend/.env`'s `DATABASE_URL` already reaches it):

```bash
docker exec quokkaforms-backend npx tsx -e "
import('./src/services/data-connectors/sql/postgres.adapter').then(async (adapter) => {
  const config = { host: 'postgres', port: 5432, database: 'quokkaforms', username: 'postgres', password: 'password', ssl: false };
  console.log('test:', JSON.stringify(await adapter.testPostgresConnection(config)));
  const schema = await adapter.discoverPostgresSchema(config);
  console.log('schema entity for _e2e_test_users:', JSON.stringify(schema.entities.find(e => e.name === '_e2e_test_users'), null, 2));
  console.log('table query (status=active):', JSON.stringify(await adapter.executePostgresTableQuery(config, { table: '_e2e_test_users', filters: [{ field: 'status', operator: 'equals', value: 'active' }] })));
  console.log('template query:', JSON.stringify(await adapter.executePostgresTemplateQuery(config, 'SELECT name FROM _e2e_test_users WHERE status = {{status}}', { status: 'active' })));
});
"
```

Expected: `test` reports success; the schema entity lists `id` (number), `name` (string),
`status` (string), `created_at` (date); both query results return exactly Alice and Carol.

Clean up the scratch table:

```bash
docker exec quokkaforms-postgres psql -U postgres -d quokkaforms -c "DROP TABLE IF EXISTS _e2e_test_users;"
```

- [ ] **Step 2: Verify MySQL using a disposable container**

```bash
docker run --rm -d --name e2e-test-mysql --network forms-builder-first-class-workflows_default -e MYSQL_ROOT_PASSWORD=testpass -e MYSQL_DATABASE=testdb mysql:8
```

Wait for it to be ready, then seed test data:

```bash
until docker exec e2e-test-mysql mysqladmin ping -h localhost -uroot -ptestpass --silent 2>/dev/null; do sleep 2; done
docker exec e2e-test-mysql mysql -uroot -ptestpass testdb -e "
CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255), status VARCHAR(50));
INSERT INTO users (name, status) VALUES ('Alice','active'), ('Bob','inactive'), ('Carol','active');
"
```

Run the verification script inside the backend container (reaches the test container by name
over the shared docker-compose network):

```bash
docker exec quokkaforms-backend npx tsx -e "
import('./src/services/data-connectors/sql/mysql.adapter').then(async (adapter) => {
  const config = { host: 'e2e-test-mysql', port: 3306, database: 'testdb', username: 'root', password: 'testpass' };
  console.log('test:', JSON.stringify(await adapter.testMysqlConnection(config)));
  const schema = await adapter.discoverMysqlSchema(config);
  console.log('schema:', JSON.stringify(schema, null, 2));
  console.log('table query (status=active):', JSON.stringify(await adapter.executeMysqlTableQuery(config, { table: 'users', filters: [{ field: 'status', operator: 'equals', value: 'active' }] })));
  console.log('template query:', JSON.stringify(await adapter.executeMysqlTemplateQuery(config, 'SELECT name FROM users WHERE status = {{status}}', { status: 'active' })));
});
"
```

Expected: same shape of results as the Postgres check — success, a `users` entity with correctly
mapped column types, and both queries returning Alice and Carol only.

Remove the disposable container:

```bash
docker rm -f e2e-test-mysql
```

- [ ] **Step 3: Verify SQL Server using a disposable container**

```bash
docker run --rm -d --name e2e-test-mssql --network forms-builder-first-class-workflows_default -e "ACCEPT_EULA=Y" -e "MSSQL_SA_PASSWORD=TestPass123!" mcr.microsoft.com/mssql/server:2022-latest
```

Wait for it to be ready (SQL Server takes longer to initialize than MySQL/Postgres — typically
15-30 seconds), then create the database and seed test data. If `/opt/mssql-tools18/bin/sqlcmd`
isn't found on this image tag, use `/opt/mssql-tools/bin/sqlcmd` without the `-C` flag instead:

```bash
until docker exec e2e-test-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'TestPass123!' -C -Q "SELECT 1" >/dev/null 2>&1; do sleep 3; done

docker exec e2e-test-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'TestPass123!' -C -Q "CREATE DATABASE testdb;"

docker exec e2e-test-mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'TestPass123!' -C -d testdb -Q "
CREATE TABLE users (id INT IDENTITY PRIMARY KEY, name NVARCHAR(255), status NVARCHAR(50));
INSERT INTO users (name, status) VALUES ('Alice','active'), ('Bob','inactive'), ('Carol','active');
"
```

Run the verification script inside the backend container:

```bash
docker exec quokkaforms-backend npx tsx -e "
import('./src/services/data-connectors/sql/mssql.adapter').then(async (adapter) => {
  const config = { host: 'e2e-test-mssql', port: 1433, database: 'testdb', username: 'sa', password: 'TestPass123!', ssl: false };
  console.log('test:', JSON.stringify(await adapter.testMssqlConnection(config)));
  const schema = await adapter.discoverMssqlSchema(config);
  console.log('schema:', JSON.stringify(schema, null, 2));
  console.log('table query (status=active):', JSON.stringify(await adapter.executeMssqlTableQuery(config, { table: 'users', filters: [{ field: 'status', operator: 'equals', value: 'active' }] })));
  console.log('template query:', JSON.stringify(await adapter.executeMssqlTemplateQuery(config, 'SELECT name FROM users WHERE status = {{status}}', { status: 'active' })));
});
"
```

Expected: same shape of results as the previous two checks.

Remove the disposable container:

```bash
docker rm -f e2e-test-mssql
```

- [ ] **Step 4: Final full-suite check**

Run: `cd apps/backend && npx jest -v`
Expected: PASS (every test added across all 16 tasks)

- [ ] **Step 5: Update the design doc's status**

No commit needed for this task (verification only) — but note in your final report to the user
that all three SQL engines, GraphQL, and JSON/XML file sources have been verified against real
targets, not just mocks.

---

## Self-Review Notes

- **Spec coverage:** File formats (Tasks 1-3), GraphQL (Tasks 8-9), SQL databases (Tasks 10-14),
  encryption (Tasks 5-7), public execute() allowlist (Task 4), query-mode security split (Task
  15), and end-to-end verification (Task 16) — every section of the design doc has a
  corresponding task.
- **Type consistency:** `SqlDialect`, `SqlConnectionConfig`, `TableModeQuery`, `DiscoveredSchema`,
  `SchemaField`/`SchemaEntity` (Task 10) are used identically by name across Tasks 11-14.
  `normalizeRows` (Task 1) is reused as-is by Tasks 2 and 9 with no signature drift.
  `isAuthenticated`/`authoritativeQueryTemplate` parameter names match between the controller
  (Task 15, Step 4) and service (Task 15, Step 5).
- **No placeholders:** every step above contains complete, runnable code or exact shell commands
  with expected output — no "add appropriate handling" or "similar to Task N" shortcuts.
