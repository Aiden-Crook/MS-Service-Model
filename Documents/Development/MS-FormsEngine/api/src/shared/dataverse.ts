// Dataverse Web API client. Authenticates as the Entra application user via
// client-credentials so anonymous form submitters never hold credentials.
// When DATAVERSE_URL is unset (local dev), isConfigured() is false and callers
// fall back to mock behaviour.
import { ClientSecretCredential } from "@azure/identity";

const url = process.env.DATAVERSE_URL?.replace(/\/$/, "");
const tenantId = process.env.AZURE_TENANT_ID;
const clientId = process.env.AZURE_CLIENT_ID;
const clientSecret = process.env.AZURE_CLIENT_SECRET;

export function isConfigured(): boolean {
  return Boolean(url && tenantId && clientId && clientSecret);
}

let credential: ClientSecretCredential | null = null;
let cachedToken: { token: string; expiresOnTimestamp: number } | null = null;

async function getToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresOnTimestamp - Date.now() > 60_000) {
    return cachedToken.token;
  }
  if (!credential) {
    credential = new ClientSecretCredential(tenantId!, clientId!, clientSecret!);
  }
  const scope = `${url}/.default`;
  const result = await credential.getToken(scope);
  if (!result) throw new Error("Failed to acquire Dataverse token");
  cachedToken = result;
  return result.token;
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  return fetch(`${url}/api/data/v9.2/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "OData-MaxVersion": "4.0",
      "OData-Version": "4.0",
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

/** Create a row in `entitySet` (plural logical name). Returns the new GUID. */
export async function createRecord(
  entitySet: string,
  record: Record<string, unknown>
): Promise<string> {
  const res = await apiFetch(entitySet, {
    method: "POST",
    body: JSON.stringify(record),
    headers: { Prefer: "return=representation" },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Dataverse create failed (HTTP ${res.status}): ${text}`);
  }
  const body = (await res.json()) as Record<string, unknown>;
  // primary id column is "<entity>id"; fall back to OData-EntityId header
  const idKey = Object.keys(body).find((k) => k.endsWith("id") && typeof body[k] === "string");
  return (idKey ? String(body[idKey]) : res.headers.get("OData-EntityId")) ?? "";
}

/** Query rows. `query` is the OData query string after the entity set. */
export async function queryRecords(
  entitySet: string,
  query: string
): Promise<Array<Record<string, unknown>>> {
  const res = await apiFetch(`${entitySet}?${query}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Dataverse query failed (HTTP ${res.status}): ${text}`);
  }
  const body = (await res.json()) as { value: Array<Record<string, unknown>> };
  return body.value ?? [];
}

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

/** Update specific fields on an existing record by GUID. */
export async function updateRecord(
  entitySet: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  const res = await apiFetch(`${entitySet}(${id})`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Dataverse update failed (HTTP ${res.status}): ${text}`);
  }
}
