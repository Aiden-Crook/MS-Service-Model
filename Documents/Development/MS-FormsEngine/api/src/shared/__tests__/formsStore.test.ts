import { describe, it, expect, vi, beforeEach } from "vitest";

const mockReadFile = vi.fn();
vi.mock("node:fs", () => ({
  promises: { readFile: mockReadFile },
}));

const { getForm } = await import("../formsStore");

beforeEach(() => {
  mockReadFile.mockReset();
});

describe("getForm", () => {
  it("returns null for ids containing path traversal characters", async () => {
    const result = await getForm("../etc/passwd");
    expect(result).toBeNull();
    expect(mockReadFile).not.toHaveBeenCalled();
  });

  it("returns null for ids with slashes", async () => {
    expect(await getForm("foo/bar")).toBeNull();
    expect(await getForm("foo\\bar")).toBeNull();
  });

  it("returns null when file does not exist", async () => {
    mockReadFile.mockRejectedValue(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
    const result = await getForm("nonexistent-form");
    expect(result).toBeNull();
  });

  it("returns parsed form definition for a valid id", async () => {
    const fixture = {
      id: "test-form",
      title: "Test Form",
      pages: [{ id: "p1", fields: [] }],
    };
    mockReadFile.mockResolvedValue(JSON.stringify(fixture));
    const result = await getForm("test-form");
    expect(result).toEqual(fixture);
  });

  it("accepts ids with hyphens and underscores", async () => {
    mockReadFile.mockResolvedValue(JSON.stringify({ id: "a", title: "A", pages: [] }));
    const result = await getForm("my-form_v2");
    expect(result).not.toBeNull();
  });
});
