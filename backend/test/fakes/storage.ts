import {
  StorageError,
  type StorageClient,
  type StorageObjectInfo,
} from "../../src/clients/storage.js";

type Method = keyof StorageClient;

/** The first 33 bytes of a PNG: its signature and the IHDR chunk with the size. */
function pngHeader(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

export class FakeStorage implements StorageClient {
  objects = new Map<string, StorageObjectInfo>();
  /** File bytes, for objects a test reads (an image's header). */
  contents = new Map<string, Buffer>();
  copies: Array<{
    bucket: string;
    path: string;
    sourceUrl: string;
    mimeType: string;
  }> = [];
  calls: Array<{ method: string; args: unknown[] }> = [];
  private failures = new Map<Method, number>();

  /**
   * Registers an object. A PNG with no bytes of its own gets a 1024 x 1024
   * header, so a test that only cares about size still passes a model's pixel
   * limits (Kling and others read each image's size).
   */
  put(bucket: string, path: string, info: StorageObjectInfo): void {
    const key = `${bucket}/${path}`;
    this.objects.set(key, info);
    if (info.mimeType === "image/png" && !this.contents.has(key)) {
      this.contents.set(key, pngHeader(1024, 1024));
    }
  }

  /** Stores an object with its bytes. */
  putBytes(
    bucket: string,
    path: string,
    bytes: Buffer,
    mimeType: string,
  ): void {
    this.put(bucket, path, { sizeBytes: bytes.length, mimeType });
    this.contents.set(`${bucket}/${path}`, bytes);
  }

  failNext(method: Method, times = 1): void {
    this.failures.set(method, times);
  }

  private enter(method: Method, args: unknown[]): void {
    this.calls.push({ method, args });
    const remaining = this.failures.get(method) ?? 0;
    if (remaining > 0) {
      this.failures.set(method, remaining - 1);
      throw new StorageError(`fake storage ${method} failure`);
    }
  }

  async createSignedUploadUrl(
    bucket: string,
    path: string,
  ): Promise<{ signedUrl: string; token: string }> {
    this.enter("createSignedUploadUrl", [bucket, path]);
    return {
      signedUrl: `https://storage.test/${bucket}/${path}?mode=upload`,
      token: "tok-" + path,
    };
  }

  async getObjectInfo(
    bucket: string,
    path: string,
  ): Promise<StorageObjectInfo | null> {
    this.enter("getObjectInfo", [bucket, path]);
    return this.objects.get(`${bucket}/${path}`) ?? null;
  }

  async createSignedUrl(
    bucket: string,
    path: string,
    expiresInSeconds: number,
  ): Promise<string> {
    this.enter("createSignedUrl", [bucket, path, expiresInSeconds]);
    return `https://storage.test/${bucket}/${path}?mode=read&expires=${expiresInSeconds}`;
  }

  async createSignedUrls(
    bucket: string,
    paths: string[],
    expiresInSeconds: number,
  ): Promise<string[]> {
    this.enter("createSignedUrls", [bucket, paths, expiresInSeconds]);
    return paths.map(
      (path) =>
        `https://storage.test/${bucket}/${path}?mode=read&expires=${expiresInSeconds}`,
    );
  }

  async readObjectStart(
    bucket: string,
    path: string,
    maxBytes: number,
  ): Promise<Buffer | null> {
    this.enter("readObjectStart", [bucket, path, maxBytes]);
    if (!this.objects.has(`${bucket}/${path}`)) return null;
    return (this.contents.get(`${bucket}/${path}`) ?? Buffer.alloc(0)).subarray(
      0,
      maxBytes,
    );
  }

  async readObjectEnd(
    bucket: string,
    path: string,
    maxBytes: number,
  ): Promise<Buffer | null> {
    this.enter("readObjectEnd", [bucket, path, maxBytes]);
    if (!this.objects.has(`${bucket}/${path}`)) return null;
    return (this.contents.get(`${bucket}/${path}`) ?? Buffer.alloc(0)).subarray(
      -maxBytes,
    );
  }

  async putObject(
    bucket: string,
    path: string,
    body: Buffer,
    mimeType: string,
  ): Promise<void> {
    this.enter("putObject", [bucket, path, body.length, mimeType]);
    this.putBytes(bucket, path, body, mimeType);
  }

  async deleteObjects(bucket: string, paths: string[]): Promise<void> {
    this.enter("deleteObjects", [bucket, paths]);
    for (const path of paths) {
      this.objects.delete(`${bucket}/${path}`);
      this.contents.delete(`${bucket}/${path}`);
    }
  }

  async copyFromUrl(
    bucket: string,
    path: string,
    sourceUrl: string,
    mimeType: string,
  ): Promise<void> {
    this.enter("copyFromUrl", [bucket, path, sourceUrl, mimeType]);
    this.copies.push({ bucket, path, sourceUrl, mimeType });
    this.put(bucket, path, { sizeBytes: 1, mimeType });
  }
}
