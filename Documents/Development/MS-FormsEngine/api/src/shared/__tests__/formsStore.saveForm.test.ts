import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("node:fs", () => ({
  promises: {
    readdir: vi.fn(),
    readFile: vi.fn(),
    writeFile: vi.fn(),
    mkdir: vi.fn(),
  },
}));

describe("formsStore — admin methods", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it("listForms returns empty array when directory does not exist", async () => {
    const { promises: fs } = await import("node:fs");
    vi.mocked(fs.readdir).mockRejectedValueOnce(Object.assign(new Error("ENOENT"), { code: "ENOENT" }));
    const { listForms } = await import("../formsStore");
    const result = await listForms();
    expect(result).toEqual([]);
  });

  it("listForms returns meta for valid json files", async () => {
    const { promises: fs } = await import("node:fs");
    vi.mocked(fs.readdir).mockResolvedValueOnce(["form-a.json", "form-b.json"] as unknown as Awaited<ReturnType<typeof fs.readdir>>);
    vi.mocked(fs.readFile)
      .mockResolvedValueOnce(JSON.stringify({ title: "Form A" }) as unknown as Buffer)
      .mockResolvedValueOnce(JSON.stringify({ title: "Form B" }) as unknown as Buffer);
    const { listForms } = await import("../formsStore");
    const result = await listForms();
    expect(result).toEqual([{ id: "form-a", title: "Form A" }, { id: "form-b", title: "Form B" }]);
  });

  it("saveForm writes JSON to disk", async () => {
    const { promises: fs } = await import("node:fs");
    vi.mocked(fs.mkdir).mockResolvedValueOnce(undefined);
    vi.mocked(fs.writeFile).mockResolvedValueOnce(undefined);
    const { saveForm } = await import("../formsStore");
    await saveForm("my-form", { title: "My Form" });
    expect(fs.writeFile).toHaveBeenCalledWith(expect.stringContaining("my-form.json"), expect.stringContaining('"title": "My Form"'), "utf-8");
  });

  it("saveForm throws for unsafe ID", async () => {
    const { saveForm } = await import("../formsStore");
    await expect(saveForm("../etc/passwd", {})).rejects.toThrow("Invalid form ID");
  });
});
