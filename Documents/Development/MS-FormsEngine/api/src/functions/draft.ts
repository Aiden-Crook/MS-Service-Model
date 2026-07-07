import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { isConfigured, queryRecords, createRecord, upsertRecord } from "../shared/dataverse";
import { getPrincipal } from "../shared/principal";

const DRAFT_EXPIRY_DAYS = 30;

function draftExpiresAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + DRAFT_EXPIRY_DAYS);
  return d.toISOString();
}

export async function getDraft(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const formId = req.params.formId;
  const principal = getPrincipal(req);
  const userId = principal?.userId ?? "anonymous";

  if (!isConfigured()) {
    ctx.log(`[mock] getDraft formId=${formId} userId=${userId}`);
    return { status: 404, jsonBody: { error: "No draft found" } };
  }

  try {
    const rows = await queryRecords(
      "fp_formdrafts",
      `$filter=fp_formdefinitionid eq '${formId}' and fp_assignedto eq '${userId}' and fp_status eq 1&$orderby=fp_lastsavedat desc&$top=1`
    );
    if (!rows.length) return { status: 404, jsonBody: { error: "No draft found" } };

    const draft = rows[0];
    return {
      status: 200,
      jsonBody: {
        id: draft.fp_formdraftid,
        pageIndex: draft.fp_currentpageindex,
        values: JSON.parse(String(draft.fp_valuesjson ?? "{}")),
        lastSavedAt: draft.fp_lastsavedat,
      },
    };
  } catch (err) {
    ctx.error(err);
    return { status: 502, jsonBody: { error: "Failed to retrieve draft" } };
  }
}

export async function saveDraft(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const formId = req.params.formId;
  const principal = getPrincipal(req);
  const userId = principal?.userId ?? "anonymous";

  let body: { pageIndex: number; values: Record<string, unknown> };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  }

  if (!isConfigured()) {
    ctx.log(`[mock] saveDraft formId=${formId} page=${body.pageIndex}`);
    return { status: 200, jsonBody: { id: `mock-draft-${formId}` } };
  }

  try {
    const existing = await queryRecords(
      "fp_formdrafts",
      `$filter=fp_formdefinitionid eq '${formId}' and fp_assignedto eq '${userId}' and fp_status eq 1&$top=1`
    );

    const record = {
      fp_formdefinitionid: formId,
      fp_assignedto: userId,
      fp_currentpageindex: body.pageIndex,
      fp_valuesjson: JSON.stringify(body.values),
      fp_lastsavedat: new Date().toISOString(),
      fp_expiresat: draftExpiresAt(),
      fp_status: 1,
    };

    let draftId: string;
    if (existing.length) {
      draftId = String(existing[0].fp_formdraftid);
      await upsertRecord("fp_formdrafts", draftId, record);
    } else {
      draftId = await createRecord("fp_formdrafts", record);
    }

    return { status: 200, jsonBody: { id: draftId } };
  } catch (err) {
    ctx.error(err);
    return { status: 502, jsonBody: { error: "Failed to save draft" } };
  }
}

app.http("getDraft", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "drafts/{formId}",
  handler: getDraft,
});

app.http("saveDraft", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "drafts/{formId}",
  handler: saveDraft,
});
