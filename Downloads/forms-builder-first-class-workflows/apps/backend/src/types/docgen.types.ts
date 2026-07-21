export type DocGenFormat = 'docx' | 'pdf' | 'html' | 'txt' | 'json' | 'xml' | 'md';

export interface DocGenTemplate {
  name: string;
  buffer: Buffer;
  format: DocGenFormat;
}

export interface DocGenOptions {
  tenantId?: string;
  userId?: string;
  submissionId?: string;
  filename?: string;
  engine?: 'kernel' | 'aspose';
}

export interface DocGenResult {
  id: string;
  filename: string;
  url: string;
  key: string;
  size: number;
  mimeType: string;
}

/**
 * Image data structure for document embedding.
 */
export interface DocGenImage {
  data: Buffer | string; // Buffer or Base64 string
  width?: number; // In pixels for PDF, or EMUs for DOCX
  height?: number;
  format?: 'png' | 'jpeg' | 'jpg';
  altText?: string;
}

export interface DocGenKernelInterface {
  generate(
    template: DocGenTemplate,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult>;

  /**
   * Discovers all variable placeholders in the template.
   * Useful for mapping UI or validation.
   */
  discoverVariables(template: DocGenTemplate): Promise<string[]>;
}
