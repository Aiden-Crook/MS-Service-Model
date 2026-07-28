// multer's fileFilter only ever sees the client-supplied Content-Type header for the upload
// part, which is trivially spoofable (e.g. an attacker can label an HTML file "image/png").
// This verifies the actual file bytes against an allowlist via magic-byte/signature detection,
// independent of whatever the client claims.
//
// Some allowed types (plain text, CSV, JSON) have no reliable magic-byte signature - file-type
// correctly returns undefined for these, and that is not itself suspicious.

// file-type is ESM-only; dynamic import works from this CommonJS backend.
async function detectFileType(buffer: Buffer) {
  const { fileTypeFromBuffer } = await import('file-type');
  return fileTypeFromBuffer(buffer);
}

// Mime types with no reliable magic-byte signature - accepted as long as the client-declared
// mimetype is itself in the caller's allowlist (checked separately before this runs).
const NO_SIGNATURE_MIME_TYPES = new Set([
  'text/plain',
  'text/csv',
  'application/json',
]);

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
  detectedMimeType?: string;
}

export async function verifyFileContent(
  buffer: Buffer,
  claimedMimeType: string,
  allowedMimeTypes: string[]
): Promise<FileValidationResult> {
  if (NO_SIGNATURE_MIME_TYPES.has(claimedMimeType)) {
    return { valid: true };
  }

  const detected = await detectFileType(buffer);

  if (!detected) {
    // No recognizable binary signature at all for a type that should have one (e.g. a claimed
    // PDF/image/zip that isn't actually one) - reject rather than trust the claimed mimetype blind.
    return { valid: false, reason: `Could not verify file content for claimed type ${claimedMimeType}` };
  }

  if (!allowedMimeTypes.includes(detected.mime)) {
    return { valid: false, reason: `Detected file type ${detected.mime} is not permitted`, detectedMimeType: detected.mime };
  }

  return { valid: true, detectedMimeType: detected.mime };
}
