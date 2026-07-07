import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest, InvocationContext } from "@azure/functions";

vi.mock("../../shared/documentIntelligence", () => ({
  extractTextFromBuffer: vi.fn(),
  isSupportedContentType: vi.fn().mockReturnValue(true),
}));
vi.mock("../../shared/formGenerator", () => ({
  generateFormDefinition: vi.fn(),
}));

const { extractTextFromBuffer, isSupportedContentType } = await import("../../shared/documentIntelligence");
const { generateFormDefinition } = await import("../../shared/formGenerator");
const { importForm } = await import("../importForm");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

function makeRequest(body: ArrayBuffer | null, contentType = "application/pdf"): HttpRequest {
  return {
    arrayBuffer: async () => body ?? new ArrayBuffer(0),
    headers: { get: (h: string) => (h === "content-type" ? contentType : null) },
    params: {},
    query: new URLSearchParams(),
    json: async () => ({}),
  } as unknown as HttpRequest;
}

beforeEach(() => vi.clearAllMocks());

describe("importForm", () => {
  it("returns 400 for unsupported content type", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(false);
    const res = await importForm(makeRequest(null, "text/plain"), mockCtx);
    expect(res.status).toBe(400);
    expect((res.jsonBody as { error: string }).error).toContain("Unsupported");
  });

  it("returns 200 with generated FormDefinition for PDF", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockResolvedValue("Name: ___\nEmail: ___");
    vi.mocked(generateFormDefinition).mockResolvedValue({
      id: "imported-form",
      title: "Imported Form",
      pages: [{ id: "p1", title: "Page 1", fields: [] }],
    } as never);

    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(200);
    expect((res.jsonBody as { id: string }).id).toBe("imported-form");
    expect(extractTextFromBuffer).toHaveBeenCalledWith(new ArrayBuffer(8), "application/pdf");
  });

  it("returns 502 when Document Intelligence fails", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockRejectedValue(new Error("DI unavailable"));
    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(502);
    expect((res.jsonBody as { error: string }).error).toContain("extraction failed");
  });

  it("returns 422 when form generation fails", async () => {
    vi.mocked(isSupportedContentType).mockReturnValue(true);
    vi.mocked(extractTextFromBuffer).mockResolvedValue("some text");
    vi.mocked(generateFormDefinition).mockRejectedValue(new Error("OpenAI error"));
    const res = await importForm(makeRequest(new ArrayBuffer(8), "application/pdf"), mockCtx);
    expect(res.status).toBe(422);
    expect((res.jsonBody as { error: string }).error).toContain("generation failed");
  });
});
