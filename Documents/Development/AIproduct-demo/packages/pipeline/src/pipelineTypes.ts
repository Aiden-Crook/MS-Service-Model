export interface TemplateSlot {
  id: string;
  instruction: string;
  raw: string;
  paragraphIndex: number;
}

export interface NormalizedTemplate {
  buffer: Buffer;
  slots: TemplateSlot[];
  originalPath: string;
}

export interface SourceSection {
  level: number;
  title: string;
  paragraphIndex: number;
}

export interface SourceDocument {
  path: string;
  title: string;
  markdown: string;
  outline: SourceSection[];
}

export interface SlotMapping {
  [slotId: string]: string;
}

/** Async-safe renderer called with the final template buffer and slot mapping. */
export type RenderFn = (templateBuffer: Buffer, mapping: SlotMapping) => Buffer | Promise<Buffer>;

export interface PipelineOptions {
  sourcePath: string;
  templatePath: string;
  outputPath: string;
  /** Claude Desktop / hand-authored full mapping JSON */
  mappingPath?: string;
  /** Inline mapping object (overrides mappingPath when set) */
  mappingData?: import('./mapping/types.js').FullDocumentMapping;
  /** When true and no mappingPath, auto-build bodies + signature from source */
  useFullSourceMapping?: boolean;
  useMockMapper?: boolean;
  /** When set, replaces docxtemplater. Injected from the API layer. */
  renderFn?: RenderFn;
}

export interface PipelineResult {
  outputPath: string;
  slots: TemplateSlot[];
  mapping: SlotMapping;
  fullMapping?: import('./mapping/types.js').FullDocumentMapping;
  normalizedTemplatePath?: string;
}
