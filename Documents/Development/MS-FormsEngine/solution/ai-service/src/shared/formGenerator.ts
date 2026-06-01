import OpenAI from "openai";
import type { FormDefinition } from "../../../../src/engine/schema";

const SYSTEM_PROMPT = `You are a forms architect. Given extracted text from a government form or document, produce a valid FormDefinition JSON object.

Rules:
- id: kebab-case slug derived from the form title
- title: the form's full title
- pages: array of pages, each with id, title, fields array
- fields: each field has id (camelCase), label, type (one of: text, email, phone, number, date, textarea, choice, checkbox, file, section)
- For choice fields include options array with value and label
- Mark clearly required fields with validation: { required: true }
- Group related fields into logical pages
- Return ONLY valid JSON, no markdown, no explanation`;

export async function generateFormDefinition(extractedText: string): Promise<FormDefinition> {
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT ?? "gpt-4o";

  if (!apiKey || !endpoint) {
    throw new Error("AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT are not configured");
  }

  const client = new OpenAI({
    apiKey,
    baseURL: `${endpoint}/openai/deployments/${deployment}`,
    defaultQuery: { "api-version": "2024-02-01" },
    defaultHeaders: { "api-key": apiKey },
  });

  const response = await client.chat.completions.create({
    model: deployment,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Convert this form to FormDefinition JSON:\n\n${extractedText}` },
    ],
    temperature: 0.2,
    response_format: { type: "json_object" },
  });

  const json = response.choices[0]?.message?.content;
  if (!json) throw new Error("Empty response from OpenAI");
  return JSON.parse(json) as FormDefinition;
}
