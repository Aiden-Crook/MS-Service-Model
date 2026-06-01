export { inspectDocument } from './inspect.js';
export { runPipeline } from './pipeline.js';
export { readDocx } from './parsers/docxReader.js';
export { parseDocumentXml } from './parsers/docxParser.js';
export { detectPlaceholders, BRACKET_REGEX } from './parsers/placeholderDetector.js';
export { normalizeTemplate } from './template/normalizer.js';
export { extractSource } from './source/extractor.js';
export { MockMapper, mergeMapping } from './llm/mockMapper.js';
export {
  normalizeMappingForSlots,
  normalizeTextForSlot,
  toTitleCase,
} from './mapping/normalizeForSlot.js';
export { parseMappingFile } from './mapping/parseMappingFile.js';
export { buildFullMappingFromSource } from './mapping/buildMappingFromSource.js';
export { extractSourceContent } from './source/sectionExtractor.js';
export { TEMPLATE_CATALOG, getTemplateById } from './extractor/templateCatalog.js';
export { sourceToMarkdown, payloadToMarkdown } from './extractor/markdownFormat.js';
export { sourceToPayload } from './extractor/sourceToPayload.js';
export { markdownToPayload, payloadToJson, jsonToPayload } from './extractor/markdownToPayload.js';
export { payloadToMapping } from './extractor/payloadToMapping.js';
export { buildMappingFromPayload, buildMappingFromReviewedPayload, normalizePolicyTitle } from './extractor/buildMappingFromPayload.js';
export { buildClaudeDesktopPrompt, buildClaudeDesktopPromptFromPayload } from './extractor/claudeDesktopPrompt.js';
export type { TemplateLayoutSummary, ClaudeDesktopPromptInput } from './extractor/claudeDesktopPrompt.js';
export { inspectTemplateLayout } from './extractor/inspectTemplateLayout.js';
export { finalizeDocxPackage } from './ooxml/finalizeDocx.js';
export { buildDocumentMergePlan, mergePlanToMapping } from './extractor/documentMergePlan.js';
export type { DocumentMergePlan } from './extractor/documentMergePlan.js';
export { bodyRegionOrder } from './template/regionDetector.js';
export { validatePayload } from './extractor/validatePayload.js';
export { validateMapping } from './extractor/validateMapping.js';
export type { MappingValidationResult } from './extractor/validateMapping.js';
export { runPreflightCheck } from './extractor/preflightTransform.js';
export type { PreflightResult, RegionCapacitySummary } from './extractor/preflightTransform.js';
export type {
  PolicyPayload,
  PolicySection,
  TemplateDefinition,
  ValidationCheck,
  PayloadValidationResult,
  ExtractResult,
} from './extractor/types.js';
export type { FullDocumentMapping, SignatureMapping, BodyRegion } from './mapping/types.js';
export { renderDocx } from './writers/docxWriter.js';
export type { SlotMapper } from './llm/types.js';
export type {
  DocumentInspection,
  ParagraphInfo,
  PlaceholderHit,
  ContentControlInfo,
} from './types.js';
export type {
  TemplateSlot,
  NormalizedTemplate,
  SourceDocument,
  SourceSection,
  SlotMapping,
  PipelineOptions,
  PipelineResult,
  RenderFn,
} from './pipelineTypes.js';
