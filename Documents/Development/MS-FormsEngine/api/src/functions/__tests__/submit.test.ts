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

  it("returns 200 when form has no dataverse config", async () => {
    vi.mocked(getForm).mockResolvedValue({
      id: "test", title: "Test",
      pages: [{ id: "p1", fields: [] }],
    } as never);
    const res = await submit(makeRequest({}, { id: "test" }), mockCtx);
    expect(res.status).toBe(200);
  });
});
