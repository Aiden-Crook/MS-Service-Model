import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WorkflowTemplate } from "../types";

const mockTemplate: WorkflowTemplate = {
  id: "template-1",
  name: "Test Template",
  graph: {
    startNodeId: "n1",
    nodes: {
      n1: { id: "n1", type: "sendEmail", config: { to: "a@b.com", subject: "s", body: "b" } },
    },
  },
};

vi.mock("fs", () => ({
  existsSync: vi.fn().mockReturnValue(true),
  readFileSync: vi.fn().mockReturnValue(JSON.stringify(mockTemplate)),
}));

vi.mock("../dataverse", () => ({
  isConfigured: vi.fn().mockReturnValue(false),
  getRecord: vi.fn(),
}));

const { getWorkflowTemplate } = await import("../workflowStore");
const { isConfigured, getRecord } = await import("../dataverse");
const fs = await import("fs");

beforeEach(() => {
  vi.mocked(isConfigured).mockReturnValue(false);
  vi.mocked(fs.existsSync).mockReturnValue(true);
  vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify(mockTemplate));
});

describe("getWorkflowTemplate (local dev mode)", () => {
  it("reads from filesystem when Dataverse not configured", async () => {
    const result = await getWorkflowTemplate("template-1");
    expect(result).toEqual(mockTemplate);
    expect(getRecord).not.toHaveBeenCalled();
  });

  it("returns null when fixture file does not exist", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const result = await getWorkflowTemplate("nonexistent");
    expect(result).toBeNull();
  });
});

describe("getWorkflowTemplate (Dataverse mode)", () => {
  it("calls getRecord and parses fp_graphjson", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(getRecord).mockResolvedValue({
      fp_workflowtemplateid: "template-1",
      fp_name: "Test Template",
      fp_graphjson: JSON.stringify(mockTemplate.graph),
    });

    const result = await getWorkflowTemplate("template-1");
    expect(result?.id).toBe("template-1");
    expect(result?.graph.startNodeId).toBe("n1");
  });

  it("returns null when Dataverse record not found", async () => {
    vi.mocked(isConfigured).mockReturnValue(true);
    vi.mocked(getRecord).mockResolvedValue(null);
    const result = await getWorkflowTemplate("missing");
    expect(result).toBeNull();
  });
});
