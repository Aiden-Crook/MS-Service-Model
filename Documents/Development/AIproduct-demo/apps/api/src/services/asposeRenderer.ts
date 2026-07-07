import type { RenderFn, SlotMapping } from '@aiproduct/pipeline';

const RENDER_TIMEOUT_MS = Number(process.env.ASPOSE_RENDER_TIMEOUT_MS ?? 60_000);

export function createAsposeRenderer(renderServiceUrl: string): RenderFn {
  const baseUrl = renderServiceUrl.replace(/\/$/, '');

  return async (templateBuffer: Buffer, mapping: SlotMapping): Promise<Buffer> => {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(RENDER_TIMEOUT_MS),
        body: JSON.stringify({
          templateFileBase64: templateBuffer.toString('base64'),
          documentFileName: 'output.docx',
          model: mapping,
          htmlFields: [],
        }),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`Aspose render failed: ${reason}`);
    }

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
