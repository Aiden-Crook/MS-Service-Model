import type { RenderFn } from '@aiproduct/pipeline';

export function createAsposeRenderer(renderServiceUrl: string): RenderFn {
  return async (templateBuffer: Buffer, mapping: Record<string, string>): Promise<Buffer> => {
    const response = await fetch(`${renderServiceUrl}/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        templateFileBase64: templateBuffer.toString('base64'),
        documentFileName: 'output.docx',
        model: mapping,
        htmlFields: [],
      }),
    });

    if (!response.ok) {
      let message: string;
      try {
        const body = await response.json() as { message?: string };
        message = body.message ?? `Render service returned ${response.status}`;
      } catch {
        message = `Render service returned ${response.status}`;
      }
      throw new Error(`Aspose render failed: ${message}`);
    }

    return Buffer.from(await response.arrayBuffer());
  };
}
