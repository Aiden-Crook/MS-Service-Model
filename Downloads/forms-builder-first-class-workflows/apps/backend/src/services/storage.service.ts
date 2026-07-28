import fs from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { Readable } from 'stream';

export interface IStorageService {
  upload(buffer: Buffer, filename: string, mimeType: string): Promise<{ url: string; key: string }>;
  delete(key: string): Promise<void>;
  getUrl(key: string): string;
  getStream(key: string): Promise<Readable>;
}

export class LocalStorageService implements IStorageService {
  private uploadDir: string;
  private baseUrl: string;

  constructor() {
    this.uploadDir = path.join(process.cwd(), 'uploads');
    this.baseUrl = '/uploads';
    this.ensureUploadDirExists();
  }

  private async ensureUploadDirExists(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }
  }

  // path.join() does not stop a key/filename containing "../" from escaping uploadDir - e.g.
  // path.join(uploadDir, '../../etc/passwd') resolves outside it entirely. Every current
  // caller happens to pass a randomly-generated filename (only the extension comes from user
  // input, and path.extname() can't contain a separator), but that safety lives in the
  // *callers*, not this class - a future caller passing a less-sanitized key would silently
  // reopen arbitrary file read/write/delete. Confining it here protects every caller at once.
  private resolveSafePath(key: string): string {
    const resolvedDir = path.resolve(this.uploadDir);
    const resolvedPath = path.resolve(resolvedDir, key);
    if (resolvedPath !== resolvedDir && !resolvedPath.startsWith(resolvedDir + path.sep)) {
      throw new Error(`Refusing to access a path outside the upload directory: ${key}`);
    }
    return resolvedPath;
  }

  async upload(buffer: Buffer, filename: string, mimeType: string): Promise<{ url: string; key: string }> {
    const filePath = this.resolveSafePath(filename);

    // Ensure directory exists for nested files
    const dir = path.dirname(filePath);
    try {
      await fs.access(dir);
    } catch {
      await fs.mkdir(dir, { recursive: true });
    }

    await fs.writeFile(filePath, buffer);
    
    return {
      url: `${this.baseUrl}/${filename}`,
      key: filename
    };
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      logger.error(`Failed to delete file ${key}`, error);
      // We don't throw here to avoid breaking flows if file is already gone
    }
  }

  getUrl(key: string): string {
    return `${this.baseUrl}/${key}`;
  }

  async getStream(key: string): Promise<Readable> {
    const filePath = this.resolveSafePath(key);
    try {
      await fs.access(filePath);
      return createReadStream(filePath);
    } catch (error) {
      logger.error(`Failed to access file for streaming: ${key}`, error);
      throw new Error('File not found');
    }
  }
}

// To enable S3, ensure @aws-sdk/client-s3 is installed and set STORAGE_DRIVER=s3 in .env

import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

export class S3StorageService implements IStorageService {
  private s3Client: S3Client;
  private bucket: string;
  private region: string;
  private baseUrl: string;

  constructor() {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.bucket = process.env.AWS_BUCKET_NAME || '';
    this.baseUrl = process.env.AWS_CLOUDFRONT_URL || `https://${this.bucket}.s3.${this.region}.amazonaws.com`;
    
    this.s3Client = new S3Client({ 
      region: this.region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      }
    });
  }

  async upload(buffer: Buffer, filename: string, mimeType: string): Promise<{ url: string; key: string }> {
    const key = `uploads/${Date.now()}-${filename}`;
    
    await this.s3Client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      // ACL: 'public-read' // ACLs are often disabled in modern S3 buckets, rely on bucket policy or CloudFront
    }));

    return {
      url: `${this.baseUrl}/${key}`,
      key: key
    };
  }

  async delete(key: string): Promise<void> {
    try {
      await this.s3Client.send(new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key
      }));
    } catch (error) {
      logger.error(`Failed to delete S3 file ${key}`, error);
    }
  }

  getUrl(key: string): string {
    if (key.startsWith('http')) return key;
    return `${this.baseUrl}/${key}`;
  }

  async getStream(key: string): Promise<Readable> {
    const response = await this.s3Client.send(new GetObjectCommand({
      Bucket: this.bucket,
      Key: key
    }));

    if (!response.Body) {
      throw new Error('File not found in S3');
    }

    return response.Body as Readable;
  }
}

// Factory to get storage service based on env
export const getStorageService = (): IStorageService => {
  const driver = process.env.STORAGE_DRIVER || 'local';
  
  if (driver === 's3') {
    return new S3StorageService();
  }
  
  return new LocalStorageService();
};
