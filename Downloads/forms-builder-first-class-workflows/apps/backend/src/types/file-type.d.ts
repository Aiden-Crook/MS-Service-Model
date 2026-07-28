// file-type ships types behind its package.json "exports" map, which TS can only
// resolve under moduleResolution "node16"/"nodenext"/"bundler" - this project uses
// "node" (classic) resolution project-wide, so `tsc` can't see them even though the
// package itself resolves fine at runtime via dynamic import(). This local ambient
// declaration covers the one export file-validation.ts actually uses.
declare module 'file-type' {
  export interface FileTypeResult {
    ext: string;
    mime: string;
  }

  export function fileTypeFromBuffer(input: Uint8Array | ArrayBuffer): Promise<FileTypeResult | undefined>;
}
