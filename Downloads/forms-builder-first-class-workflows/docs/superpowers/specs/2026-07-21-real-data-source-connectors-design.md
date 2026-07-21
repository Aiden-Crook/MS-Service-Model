# Real Data Source Connectors — Design

## Context

The Form Data Source feature (`/admin/datasources`, bound to Select/Lookup/Data Grid fields
via `DataSourceBinding.tsx`) currently only has real, working implementations for the `api`
(REST, fixed in a prior session), `supabase`, and `csv` connector types. `discoverSchema()` and
`testConnection()` in `apps/backend/src/services/integration.service.ts` either fall through to
an empty/no-op result or return hardcoded mock rows for `postgres`/`mysql`/`mssql`, and have no
branch at all for `graphql`, `json`, or `xml`. There is no SQL driver installed
(`pg`/`mysql2`/`mssql` are all absent from `package.json`).

Goal: make every connector type in the admin's Type/Connector picker
(PostgreSQL, MySQL, SQL Server, Supabase, API, GraphQL, File→CSV/JSON/XML) actually connect,
discover schema, and execute for real.

## Phasing

Three ordered phases, plus one cross-cutting piece (encryption) that touches all of them:

1. File formats (JSON, XML, CSV test-connection)
2. GraphQL
3. Real SQL databases (Postgres, MySQL, SQL Server) — largest and most security-sensitive
4. (Cross-cutting) Encryption at rest for all connector configs

## Phase 1: File formats

Extend the existing `csv`-only branches in `IntegrationService.fetchData()` and
`.discoverSchema()` (currently gated on `type === 'csv' || (type === 'file' && config.subType
=== 'csv')`) to also handle `config.subType === 'json'` and `config.subType === 'xml'`:

- **JSON**: fetch the configured URL/upload, `JSON.parse()`, then apply the same
  array/wrapped-object normalization already built for the REST API fix (bare array → rows;
  first array-valued property of a wrapped object, e.g. `{ items: [...] }` → rows; otherwise the
  object itself → one row).
- **XML**: fetch the URL/upload, parse with `fast-xml-parser` (already a dependency, used
  elsewhere in this codebase), then apply the same row-normalization.
- **CSV test-connection**: `testConnection()`'s `activeType === 'csv'` branch currently always
  returns `{ success: true }` with no check. Change it to actually fetch the configured
  URL/upload and confirm it parses into at least a header row.

No new dependencies required.

## Phase 2: GraphQL

Currently `type === 'api'`, `subType === 'graphql'` reuses the REST tab's fields (`baseUrl`,
`authType`, `authKey`/`authValue`/`authToken`) with no GraphQL-specific UI, and
`discoverSchema()`/`fetchData()` have no `graphql` branch at all — only `testConnection()` has a
real introspection check, and it expects different field names (`config.endpoint`,
`config.headers[]` as an array of `{key, value}`) than what the REST UI produces.

- **`DataSourceDialog.tsx`**: when `type === 'api' && subType === 'graphql'`, render a distinct
  config section: **Endpoint** (maps to `config.endpoint`) and an optional **Headers** key/value
  list (maps to `config.headers[]`), matching what `testConnection`'s existing branch expects.
- **`discoverSchema()`**: add a `graphql` branch — run a real introspection query
  (`{ __schema { types { name kind fields { name type { name kind ofType { name kind } } } } } }`),
  filter out GraphQL's built-in/meta types (names starting with `__`, and the `Query`/`Mutation`/
  `Subscription` root types unless they're the only thing selectable), and map each object type →
  entity, each field → column, GraphQL scalar kinds mapped to the same
  `string`/`number`/`boolean`/`date`/`object` family used by every other connector.
- **`fetchData()`**: add a `graphql` branch — execute the configured operation
  (`config.query`/`config.variables`) via `axios.post(endpoint, { query, variables }, { headers })`
  and normalize the result the same way as REST/JSON (unwrap `data.<field>` before applying the
  array/object row normalization).

## Phase 3: Real SQL databases (Postgres, MySQL, SQL Server)

### Drivers

Add `pg` (Postgres), `mysql2` (MySQL), `mssql` (SQL Server) as backend dependencies — the
standard, actively maintained driver for each engine.

### Connection lifecycle

Short-lived, per request: open a connection, run the query/introspection, close it. No pooling
in this phase. Simpler and safer resource cleanup; acceptable latency for admin-configured
reference data. (Pooling can be a later optimization if this becomes a bottleneck.)

### Schema introspection (`discoverSchema`)

Query `information_schema.columns` — supported across all three engines — scoped to the
configured database/schema:
- Postgres: `table_schema = config.schema || 'public'`
- MySQL: `table_schema = config.database`
- SQL Server: `table_catalog = config.database` (default schema `dbo` unless overridden)

Group by table into the existing `{ entities: [{ name, label, type: 'table', fields: [{name,
label, type}] }] }` shape, mapping each engine's native column type string to the shared
`string`/`number`/`boolean`/`date`/`object` family (a small per-engine type-map lookup table).

`DataSourceDialog.tsx`'s database config section gets one addition: an optional **Schema**
field (Postgres/SQL Server only; MySQL has no separate schema concept beyond the database
name), defaulting to `public`/`dbo` when left blank.

### "Table" mode execution

Build a parameterized `SELECT <selected columns> FROM <table> WHERE ... [DISTINCT] LIMIT n`
using each driver's native placeholder syntax (`$1, $2, ...` for pg; `?` for mysql2; `@p1, @p2,
...` for mssql), pushing the existing Filters/Distinct/Limit builder (from
`DataSourceBinding.tsx`'s Advanced Options) down as real SQL rather than fetching everything and
filtering in Node. Table/column identifiers are validated against the admin-discovered schema
(never string-concatenated from arbitrary client input); only filter *values* are bound as
parameters.

### "Query" mode execution — security-critical

Naively binding the client-submitted query string as a parameterized statement does **not**
close the SQL-injection hole, because the query *text* still originates from the request body,
which an attacker can tamper with via devtools regardless of how it's later bound. The fix
depends on who's asking:

- **Authenticated request** (an admin/form-author testing the binding in
  `DataSourceBinding.tsx`'s "Test & Fetch Fields", or a logged-in internal user filling the form)
  — already gated by `protect()`/a valid session, so the submitted query text is trusted as
  today; only the `{{field}}` values change from string-splicing to real bound parameters.
- **Public, unauthenticated form-fill** (`optionalAuthenticateToken`, no user) — the backend
  already loads the published form's schema server-side for the existing
  `FormService.validateDataSourceAccess()` check. Extend that same lookup to pull the
  **authoritative query template** from that server-loaded schema (by field ID), and ignore
  whatever query text arrives in the request body for this case. The client can only ever supply
  the current *values* of the referenced fields, bound as parameters — never SQL text. This
  holds regardless of what the request body claims, because the text driving the query never
  comes from the request at all in the public path.

### Stored Procedure mode

Call the named procedure with parameters bound the same way (values only, never concatenated
into the call).

## Cross-cutting: Public `execute()` parameter allowlisting

Found while detailing the SQL query-mode security design: `DataSourceService.execute()`
(`apps/backend/src/services/data-source.service.ts`) currently does
`const config = { ...dataSource.config, ...params }`, where `params` is the raw, unvalidated
`req.query` from the public, unauthenticated `GET /data-sources/:id/execute` endpoint. Every key
in the request's query string is spread over the stored connection config with the client's
value winning, with no allowlist — so a caller can override `host`, `baseUrl`, `password`,
`authToken`, etc. on an existing data source purely via the URL, redirecting the backend's next
request (including its real stored credentials) to an attacker-controlled host. This is a
superset of the SQL query-text injection this plan already addresses (it lets a public caller
override the *connection*, not just supply values into a trusted query template), affects every
connector type today (not just the new ones), and is a prerequisite for the query-mode security
design to actually hold.

Fix: for the unauthenticated path specifically, replace the wildcard spread with an explicit
allowlist of legitimate runtime keys only (`filters`, `distinct`, `limit`, and the `{{field}}`
substitution `variables` map) — never connection/credential fields. Authenticated requests
(admin/builder preview) keep today's full-config behavior, since the caller is already a
permissioned actor.

## Cross-cutting: Encryption at rest

`Integration.config` and `DataSource.config` currently store credentials (passwords, tokens, API
keys) as plaintext JSON. Add:

- A `CONFIG_ENCRYPTION_KEY` env var (documented in `.env.example`; generated for the local dev
  `.env` as part of this work).
- A small util built on the encryption helper that already exists in this codebase
  (`src/utils/encryption-utils.ts`, `EncryptionUtils.encryptWithPassword`/`decryptWithPassword`,
  AES-GCM) — `encryptSensitiveFields(config)` / `decryptSensitiveFields(config)` — walking a
  fixed list of known sensitive keys (`password`, `authToken`, `authValue`, `authKey`,
  `secretKey`, `serviceRoleSecret`, `token`, `keyValue`, `accessToken`, `botToken`,
  `access_token`, `refresh_token`, `clientSecret`) across **every** connector type's config, not
  just the new DB ones.
- Applied transparently: encrypt in `IntegrationService`/`DataSourceService` create/update paths
  before persisting; decrypt immediately after reading from Prisma in every path that uses the
  config to actually make a connection (`fetchData`, `discoverSchema`, `testConnection`, the
  data-source `execute` endpoint) as well as in the admin edit-load path (matches today's
  behavior of preloading real values into the edit form — no masking added in this pass).
- If `CONFIG_ENCRYPTION_KEY` is unset: log a warning once and skip encryption (dev-friendly
  fallback), documented as required for production.
- A one-time idempotent backfill script (`apps/backend/scripts/`, matching the existing script
  convention in that directory) to encrypt the small number of data sources already created in
  plaintext during earlier testing.

Explicitly out of scope: masking secrets in the admin edit UI (partial-update semantics for
"unchanged" secret fields) — a separate, non-trivial UX change from "encrypt at rest."

## Testing / verification plan

- Jest unit tests for pure logic: JSON/XML row-normalization, GraphQL introspection → entity
  mapping, the per-driver parameterized query builders, and the encryption round-trip.
- End-to-end verification via a throwaway script run inside the backend container against a
  real target (the same method used to verify the REST API fix):
  - Postgres: reuse the `quokkaforms-postgres` container already running in this stack.
  - MySQL and SQL Server: spin up short-lived, disposable Docker containers (not added to the
    permanent `docker-compose.yml`) purely to prove the driver/introspection/query code works,
    then remove them.

## Out of scope for this work

- Connection pooling (short-lived connections only, this pass).
- Host/IP allowlisting for admin-configured connections (this is an admin-only, already-gated
  feature; revisit if the trust model changes).
- Masking secrets in the edit UI.
- **Separately tracked, not fixed here:** `POST /integrations/:id/fetch-data`
  (`apps/backend/src/routes/integration.routes.ts:9`) sits before the `authenticateToken`
  middleware with no form-ownership check at all — narrower than the `execute()` allowlist issue
  (only `query` gets merged, not arbitrary keys) but reachable via the older
  `DataSourceSettings.tsx` binding path with zero authorization. Different, older code path,
  not a prerequisite for this plan's phases — flagged for its own follow-up fix.
