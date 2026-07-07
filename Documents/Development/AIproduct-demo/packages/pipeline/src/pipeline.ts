import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inspectDocument } from './inspect.js';
import { mergeMapping, MockMapper } from './llm/mockMapper.js';
import type { SlotMapper } from './llm/types.js';
import { buildFullMappingFromSource } from './mapping/buildMappingFromSource.js';
import { normalizeMappingForSlots } from './mapping/normalizeForSlot.js';
import { parseBodyRegionContent } from './mapping/parseBodyBlocks.js';
import { parseMappingFile } from './mapping/parseMappingFile.js';
import type { BodyBlock } from './mapping/types.js';
import type { FullDocumentMapping } from './mapping/types.js';
import type { PipelineOptions, PipelineResult, SlotMapping } from './pipelineTypes.js';
import { extractSource } from './source/extractor.js';
import { detectBodyRegions } from './template/regionDetector.js';
import { normalizeTemplate } from './template/normalizer.js';
import { finalizeDocxPackage } from './ooxml/finalizeDocx.js';
import { enforceUniformCapsOnPolicyTitle } from './ooxml/titleCaps.js';
import { renderDocx } from './writers/docxWriter.js';
import { applyBodiesAndSignature } from './writers/xmlParagraphWriter.js';

export async function runPipeline(
  options: PipelineOptions,
  mapper?: SlotMapper,
): Promise<PipelineResult> {
  const outputPath = path.resolve(options.outputPath);
  const outDir = path.dirname(outputPath);
  await mkdir(outDir, { recursive: true });

  const intermediatePath = path.join(outDir, '_normalized_template.docx');
  const normalized = await normalizeTemplate(options.templatePath, {
    saveIntermediate: intermediatePath,
  });

  const source = await extractSource(options.sourcePath);
  const templateInspection = await inspectDocument(intermediatePath);
  const bodyRegions = detectBodyRegions(templateInspection.paragraphs, normalized.slots);

  const slotMapper = mapper ?? new MockMapper();
  let slotMapping = await slotMapper.map(source, normalized.slots);

  let fullMapping: FullDocumentMapping;

  if (options.mappingData) {
    fullMapping = options.mappingData;
    slotMapping = mergeMapping(slotMapping, fullMapping.slots);
  } else if (options.mappingPath) {
    const raw = JSON.parse(await readFile(options.mappingPath, 'utf8')) as unknown;
    fullMapping = parseMappingFile(raw);
    slotMapping = mergeMapping(slotMapping, fullMapping.slots);
  } else if (options.useFullSourceMapping) {
    fullMapping = await buildFullMappingFromSource(options.sourcePath, normalized.slots);
    slotMapping = mergeMapping(slotMapping, fullMapping.slots);
  } else {
    fullMapping = { slots: slotMapping };
  }

  slotMapping = normalizeMappingForSlots(slotMapping, normalized.slots);
  fullMapping = { ...fullMapping, slots: slotMapping };

  const bodyBlocks: Record<string, BodyBlock[]> | undefined = fullMapping.bodies
    ? Object.fromEntries(
        Object.entries(fullMapping.bodies).map(([id, content]) => [
          id,
          parseBodyRegionContent(content),
        ]),
      )
    : undefined;

  // Bodies must be applied on the normalized template *before* docxtemplater —
  // slot render changes paragraph indices and would leave Lorem in wrong places.
  const withBodies = await applyBodiesAndSignature(
    normalized.buffer,
    templateInspection.paragraphs,
    bodyRegions,
    normalized.slots,
    bodyBlocks,
    fullMapping.signature,
    options.sourcePath,
  );

  const render = options.renderFn ?? ((buf: Buffer, map: SlotMapping) => Promise.resolve(renderDocx(buf, map)));
  let outputBuffer = await render(withBodies, slotMapping);
  outputBuffer = enforceUniformCapsOnPolicyTitle(outputBuffer);
  outputBuffer = finalizeDocxPackage(outputBuffer);

  await writeFile(outputPath, outputBuffer);

  const mappingReportPath = outputPath.replace(/\.docx$/i, '.mapping.json');
  const mapperLabel = options.mappingPath
    ? path.basename(options.mappingPath, '.json')
    : options.useFullSourceMapping
      ? 'SourceExtract'
      : mapper
        ? mapper.constructor.name
        : 'MockMapper';

  await writeFile(
    mappingReportPath,
    JSON.stringify(
      {
        source: source.path,
        template: normalized.originalPath,
        title: source.title,
        outline: source.outline,
        slots: normalized.slots,
        bodyRegions,
        mapping: fullMapping,
        mapper: mapperLabel,
      },
      null,
      2,
    ),
    'utf8',
  );

  return {
    outputPath,
    slots: normalized.slots,
    mapping: slotMapping,
    fullMapping,
    normalizedTemplatePath: intermediatePath,
  };
}
