import { DocumentAnalysisClient, AzureKeyCredential } from "@azure/ai-form-recognizer";

const SUPPORTED_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "image/png",
  "image/jpeg",
]);

export function isSupportedContentType(contentType: string): boolean {
  return SUPPORTED_TYPES.has(contentType.split(";")[0].trim());
}

export async function extractTextFromBuffer(
  buffer: ArrayBuffer,
  contentType: string
): Promise<string> {
  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT;
  const key = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

  if (!endpoint || !key) {
    throw new Error("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and KEY are not configured");
  }

  const client = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(key));
  const poller = await client.beginAnalyzeDocument("prebuilt-read", Buffer.from(buffer), {
    contentType: contentType as "application/pdf",
  });
  const result = await poller.pollUntilDone();
  return result.content ?? "";
}
