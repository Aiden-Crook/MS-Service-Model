import { z } from 'zod';

export const ChartTypeEnum = z.enum(['column', 'bar', 'pie', 'line', 'area']);
export type ChartType = z.infer<typeof ChartTypeEnum>;

export const TextFormattingSchema = z.object({
  bold: z.boolean().optional().default(false),
  italic: z.boolean().optional().default(false),
  underline: z.boolean().optional().default(false),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  size: z.number().min(6).max(72).optional(),
  fontFamily: z.string().optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
});

export type TextFormatting = z.infer<typeof TextFormattingSchema>;

export const ChartSeriesSchema = z.object({
  name: z.string().min(1),
  values: z.array(z.number()).min(1),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const ChartDataSchema = z.object({
  type: ChartTypeEnum.optional().default('column'),
  title: z.string().optional(),
  categories: z.array(z.string()).min(1),
  series: z.array(ChartSeriesSchema).min(1),
  width: z.number().min(100).max(2000).optional().default(500),
  height: z.number().min(100).max(2000).optional().default(300),
  style: z.object({
    colors: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).optional(),
    showLegend: z.boolean().optional(),
    showGridlines: z.boolean().optional(),
  }).optional(),
});

export type ChartData = z.infer<typeof ChartDataSchema>;

export const TableColumnSchema = z.object({
  header: z.string().min(1),
  width: z.number().min(20).max(500),
  format: TextFormattingSchema.optional(),
});

export const TableRowSchema = z.array(z.union([z.string(), z.number()]));

export const TableSchema = z.object({
  columns: z.array(TableColumnSchema).min(1),
  rows: z.array(TableRowSchema).min(1),
  headerBackground: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  alternateRows: z.boolean().optional().default(true),
  borders: z.boolean().optional().default(true),
  borderColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export type TableData = z.infer<typeof TableSchema>;

export const ImageSchema = z.object({
  data: z.union([z.string().base64(), z.instanceof(Buffer)]),
  width: z.number().min(1).max(2000).optional(),
  height: z.number().min(1).max(2000).optional(),
  format: z.enum(['png', 'jpeg', 'jpg']).optional(),
  altText: z.string().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export type ImageData = z.infer<typeof ImageSchema>;

export const HeaderFooterSchema = z.object({
  left: z.string().optional(),
  center: z.string().optional(),
  right: z.string().optional(),
  font: TextFormattingSchema.optional(),
  separator: z.boolean().optional().default(true),
});

export type HeaderFooter = z.infer<typeof HeaderFooterSchema>;

export const DocumentSectionSchema = z.object({
  type: z.enum(['text', 'table', 'chart', 'image', 'pageBreak']),
  content: z.union([
    z.string(),
    TableSchema,
    ChartDataSchema,
    ImageSchema,
    z.null(),
  ]),
  formatting: TextFormattingSchema.optional(),
  spacing: z.object({
    before: z.number().optional(),
    after: z.number().optional(),
  }).optional(),
});

export type DocumentSection = z.infer<typeof DocumentSectionSchema>;

export const DocumentOptionsSchema = z.object({
  filename: z.string().min(1).optional(),
  pageSize: z.enum(['A4', 'Letter', 'Legal']).optional().default('A4'),
  orientation: z.enum(['portrait', 'landscape']).optional().default('portrait'),
  margins: z.object({
    top: z.number().optional().default(50),
    bottom: z.number().optional().default(50),
    left: z.number().optional().default(50),
    right: z.number().optional().default(50),
  }).optional(),
  header: HeaderFooterSchema.optional(),
  footer: HeaderFooterSchema.optional(),
  watermark: z.object({
    text: z.string().optional(),
    image: ImageSchema.optional(),
    opacity: z.number().min(0).max(1).optional().default(0.1),
    position: z.enum(['center', 'diagonal']).optional().default('diagonal'),
  }).optional(),
  backgroundColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  sections: z.array(DocumentSectionSchema).optional(),
});

export type DocumentOptions = z.infer<typeof DocumentOptionsSchema>;

export const GenerateDocumentRequestSchema = z.object({
  format: z.enum(['pdf', 'docx']),
  data: z.object({
    title: z.string().optional(),
    subtitle: z.string().optional(),
    date: z.string().optional(),
    customerName: z.string().optional(),
    address: z.string().optional(),
    tables: z.array(TableSchema).optional(),
    charts: z.array(z.object({
      title: z.string().optional(),
      data: ChartDataSchema,
      width: z.number().min(100).max(2000).optional(),
      height: z.number().min(100).max(2000).optional(),
    })).optional(),
    items: z.array(z.any()).optional(),
    signature: z.string().optional(),
  }).optional(),
  options: DocumentOptionsSchema.optional(),
});

export type GenerateDocumentRequest = z.infer<typeof GenerateDocumentRequestSchema>;

export const GenerateDocumentResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    id: z.string(),
    filename: z.string(),
    url: z.string(),
    key: z.string(),
    size: z.number(),
    mimeType: z.string(),
  }).optional(),
  error: z.string().optional(),
});

export type GenerateDocumentResponse = z.infer<typeof GenerateDocumentResponseSchema>;

export const ValidateTemplateRequestSchema = z.object({
  template: z.object({
    format: z.enum(['pdf', 'docx']),
    content: z.string().min(1),
  }),
  data: z.record(z.any()).optional(),
});

export type ValidateTemplateRequest = z.infer<typeof ValidateTemplateRequestSchema>;

export const ValidateTemplateResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    variables: z.array(z.string()),
    isValid: z.boolean(),
    errors: z.array(z.string()).optional(),
  }).optional(),
  error: z.string().optional(),
});

export type ValidateTemplateResponse = z.infer<typeof ValidateTemplateResponseSchema>;
