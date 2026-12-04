import {
  StorageError,
  type StorageClient,
  type StorageObjectInfo,
} from "../../src/clients/storage.js";

type Method = keyof StorageClient;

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

  put(bucket: string, path: string, info: StorageObjectInfo): void {
    this.objects.set(`${bucket}/${path}`, info);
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
