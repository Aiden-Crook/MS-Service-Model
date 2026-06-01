import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { isSupportedContentType, extractTextFromBuffer } from "../shared/documentIntelligence";
import { generateFormDefinition } from "../shared/formGenerator";

export async function importForm(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const contentType = req.headers.get("content-type") ?? "";

  if (!isSupportedContentType(contentType)) {
    return {
      status: 400,
      jsonBody: {
        error: `Unsupported content type "${contentType}". Supported: PDF, DOCX, DOC, PNG, JPEG`,
      },
    };
  }

  const buffer = await req.arrayBuffer();

  let extractedText: string;
  try {
    extractedText = await extractTextFromBuffer(buffer, contentType);
    ctx.log(`Extracted ${extractedText.length} chars from document`);
  } catch (err) {
    ctx.error("Document Intelligence extraction failed:", err);
    return { status: 502, jsonBody: { error: "Document extraction failed" } };
  }

  try {
    const form = await generateFormDefinition(extractedText);
    ctx.log(`Generated form "${form.id}" with ${form.pages.length} pages`);
    return { status: 200, jsonBody: form };
  } catch (err) {
    ctx.error("Form generation failed:", err);
    return { status: 422, jsonBody: { error: "Form generation failed" } };
  }
}

app.http("importForm", {
  methods: ["POST"],
  authLevel: "function",
  route: "import-form",
  handler: importForm,
});
