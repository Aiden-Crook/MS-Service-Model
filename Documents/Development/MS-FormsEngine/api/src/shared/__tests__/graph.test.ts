import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

process.env.AZURE_TENANT_ID = "tenant-id";
process.env.AZURE_CLIENT_ID = "client-id";
process.env.AZURE_CLIENT_SECRET = "client-secret";

vi.mock("@azure/identity", () => ({
  ClientSecretCredential: class {
    getToken() {
      return Promise.resolve({ token: "mock-graph-token" });
    }
  },
}));

const { graphFetch, isGraphConfigured } = await import("../graph");

beforeEach(() => mockFetch.mockReset());

describe("isGraphConfigured", () => {
  it("returns true when all three env vars are set", () => {
    expect(isGraphConfigured()).toBe(true);
  });
});

describe("graphFetch", () => {
  it("prepends graph.microsoft.com/v1.0 and sets Authorization header", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 200 });
    await graphFetch("/me");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://graph.microsoft.com/v1.0/me",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer mock-graph-token",
        }),
      })
    );
  });

  it("merges method and body from caller options", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 202 });
    await graphFetch("/me/sendMail", { method: "POST", body: '{"test":true}' });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ method: "POST", body: '{"test":true}' })
    );
  });
});
