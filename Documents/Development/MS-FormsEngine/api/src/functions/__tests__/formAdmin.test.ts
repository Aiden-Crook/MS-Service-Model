import { describe, it, expect, vi, beforeEach } from "vitest";
import type { HttpRequest } from "@azure/functions";

vi.mock("../../shared/formsStore", () => ({
  listForms: vi.fn(),
  getForm: vi.fn(),
  saveForm: vi.fn(),
}));

function makeReq(params: Record<string, string> = {}, body: unknown = null): HttpRequest {
  return {
    params,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as HttpRequest;
}

describe("formAdmin", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it("listFormsHandler returns 200 with form list", async () => {
    const { listForms } = await import("../../shared/formsStore");
    vi.mocked(listForms).mockResolvedValue([{ id: "f1", title: "Form 1" }]);
    const { listFormsHandler } = await import("../formAdmin");
    const res = await listFormsHandler(makeReq(), {} as never);
    expect(res.status).toBe(200);
    expect(res.jsonBody).toEqual([{ id: "f1", title: "Form 1" }]);
  });

  it("getFormAdminHandler returns 404 when form not found", async () => {
    const { getForm } = await import("../../shared/formsStore");
    vi.mocked(getForm).mockResolvedValue(null);
    const { getFormAdminHandler } = await import("../formAdmin");
    const res = await getFormAdminHandler(makeReq({ id: "missing" }), {} as never);
    expect(res.status).toBe(404);
  });

  it("getFormAdminHandler returns 200 with form data", async () => {
    const { getForm } = await import("../../shared/formsStore");
    vi.mocked(getForm).mockResolvedValue({ title: "My Form" } as never);
    const { getFormAdminHandler } = await import("../formAdmin");
    const res = await getFormAdminHandler(makeReq({ id: "my-form" }), {} as never);
    expect(res.status).toBe(200);
    expect((res.jsonBody as Record<string, unknown>).title).toBe("My Form");
  });

  it("createFormHandler returns 201 and calls saveForm", async () => {
    const { saveForm } = await import("../../shared/formsStore");
    vi.mocked(saveForm).mockResolvedValue(undefined);
    const { createFormHandler } = await import("../formAdmin");
    const res = await createFormHandler(makeReq({ id: "new-form" }, { title: "New" }), {} as never);
    expect(res.status).toBe(201);
    expect(saveForm).toHaveBeenCalledWith("new-form", { id: "new-form", title: "New" });
  });

  it("updateFormHandler returns 200 and calls saveForm", async () => {
    const { saveForm } = await import("../../shared/formsStore");
    vi.mocked(saveForm).mockResolvedValue(undefined);
    const { updateFormHandler } = await import("../formAdmin");
    const res = await updateFormHandler(makeReq({ id: "existing" }, { title: "Updated" }), {} as never);
    expect(res.status).toBe(200);
    expect(saveForm).toHaveBeenCalledWith("existing", { id: "existing", title: "Updated" });
  });

  it("createFormHandler returns 400 when body is invalid", async () => {
    const { createFormHandler } = await import("../formAdmin");
    const req = { params: { id: "f1" }, json: vi.fn().mockRejectedValue(new Error("bad json")) } as unknown as HttpRequest;
    const res = await createFormHandler(req, {} as never);
    expect(res.status).toBe(400);
  });
});
