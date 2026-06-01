import { describe, it, expect, vi, beforeEach } from "vitest";
import * as store from "../../shared/workflowTemplateStore";

vi.mock("../../shared/workflowTemplateStore");

import { listTemplates, getTemplate, createTemplate, updateTemplate } from "../workflowAdmin";
import type { HttpRequest, InvocationContext } from "@azure/functions";

const ctx = {} as InvocationContext;

function makeReq(params: Record<string, string> = {}, body?: unknown): HttpRequest {
  return {
    params,
    json: async () => body,
  } as unknown as HttpRequest;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("listTemplates handler", () => {
  it("returns 200 with template list", async () => {
    vi.mocked(store.listTemplates).mockResolvedValue([{ id: "t1", name: "Template 1" }]);
    const res = await listTemplates(makeReq(), ctx);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual([{ id: "t1", name: "Template 1" }]);
  });

  it("returns 500 on store error", async () => {
    vi.mocked(store.listTemplates).mockRejectedValue(new Error("disk error"));
    const res = await listTemplates(makeReq(), ctx);
    expect(res.status).toBe(500);
    expect((res.jsonBody as { error: string }).error).toMatch(/list/i);
  });
});

describe("getTemplate handler", () => {
  it("returns 200 with template when found", async () => {
    const tpl = { id: "t1", name: "Template 1", graph: { startNodeId: "n1", nodes: {} } };
    vi.mocked(store.getTemplate).mockResolvedValue(tpl);
    const res = await getTemplate(makeReq({ id: "t1" }), ctx);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual(tpl);
  });

  it("returns 404 when template not found", async () => {
    vi.mocked(store.getTemplate).mockResolvedValue(null);
    const res = await getTemplate(makeReq({ id: "missing" }), ctx);
    expect(res.status).toBe(404);
  });

  it("returns 500 on store error", async () => {
    vi.mocked(store.getTemplate).mockRejectedValue(new Error("read error"));
    const res = await getTemplate(makeReq({ id: "t1" }), ctx);
    expect(res.status).toBe(500);
    expect((res.jsonBody as { error: string }).error).toMatch(/get template/i);
  });
});

describe("createTemplate handler", () => {
  it("returns 201 and normalizes id from URL", async () => {
    vi.mocked(store.saveTemplate).mockResolvedValue(undefined);
    const body = { name: "New Template", graph: { startNodeId: "n1", nodes: {} } };
    const res = await createTemplate(makeReq({ id: "new-tpl" }, body), ctx);
    expect(res.status).toBe(201);
    expect((res.jsonBody as { id: string }).id).toBe("new-tpl");
    expect(store.saveTemplate).toHaveBeenCalledWith(
      "new-tpl",
      expect.objectContaining({ id: "new-tpl", name: "New Template" })
    );
  });

  it("returns 400 when body is not valid JSON", async () => {
    const req = { params: { id: "t1" }, json: async () => { throw new Error("bad json"); } } as unknown as HttpRequest;
    const res = await createTemplate(req, ctx);
    expect(res.status).toBe(400);
  });

  it("returns 500 on save error", async () => {
    vi.mocked(store.saveTemplate).mockRejectedValue(new Error("write error"));
    const body = { name: "Bad", graph: { startNodeId: "n1", nodes: {} } };
    const res = await createTemplate(makeReq({ id: "bad" }, body), ctx);
    expect(res.status).toBe(500);
  });
});

describe("updateTemplate handler", () => {
  it("returns 200 and normalizes id from URL", async () => {
    vi.mocked(store.saveTemplate).mockResolvedValue(undefined);
    const body = { id: "old-id", name: "Updated", graph: { startNodeId: "n1", nodes: {} } };
    const res = await updateTemplate(makeReq({ id: "t1" }, body), ctx);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { id: string }).id).toBe("t1");
    expect(store.saveTemplate).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ id: "t1" })
    );
  });

  it("returns 400 on invalid body", async () => {
    const req = { params: { id: "t1" }, json: async () => { throw new Error("bad json"); } } as unknown as HttpRequest;
    const res = await updateTemplate(req, ctx);
    expect(res.status).toBe(400);
  });

  it("returns 500 on store error", async () => {
    vi.mocked(store.saveTemplate).mockRejectedValue(new Error("write error"));
    const body = { name: "Updated", graph: { startNodeId: "n1", nodes: {} } };
    const res = await updateTemplate(makeReq({ id: "t1" }, body), ctx);
    expect(res.status).toBe(500);
    expect((res.jsonBody as { error: string }).error).toMatch(/save workflow template/i);
  });
});
