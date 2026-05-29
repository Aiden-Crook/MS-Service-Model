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
