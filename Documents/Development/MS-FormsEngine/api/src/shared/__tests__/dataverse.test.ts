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
vi.mock("@azure/identity", () => {
  const getToken = vi.fn().mockResolvedValue({ token: "mock-token", expiresOnTimestamp: Date.now() + 3600_000 });
  function ClientSecretCredential() {}
  ClientSecretCredential.prototype.getToken = getToken;
  return { ClientSecretCredential };
});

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
      expect.objectContaining({
        method: "PATCH",
        headers: expect.objectContaining({ "If-Match": "*" }),
      })
    );
  });

  it("resolves with undefined on 204", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
    await expect(upsertRecord("fp_formdrafts", "id", { fp_test: true })).resolves.toBeUndefined();
  });

  it("throws on non-ok response", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 400, text: async () => "Bad Request" });
    await expect(upsertRecord("fp_formdrafts", "id", {})).rejects.toThrow("HTTP 400");
  });
});
