import type { BytePlusClient } from "../../src/clients/byteplus.js";
import type { FalError, FalResult, FalStatus } from "../../src/clients/fal.js";

type Method = keyof BytePlusClient;

export class FakeBytePlus implements BytePlusClient {
  calls: Array<{ method: Method; args: unknown[] }> = [];
  statuses = new Map<string, FalStatus>();
  results = new Map<string, FalResult>();
  /** What `generateImages` returns; a fresh URL per call when unset. */
  imageUrls: string[] | undefined;
  private counter = 0;
  private imageCounter = 0;
  private failures = new Map<Method, { error: FalError; times: number }>();

  failNext(method: Method, error: FalError, times = 1): void {
    this.failures.set(method, { error, times });
  }

  private enter(method: Method, args: unknown[]): void {
    this.calls.push({ method, args });
    const f = this.failures.get(method);
    if (f && f.times > 0) {
      f.times -= 1;
      throw f.error;
    }
  }

  async createTask(
    body: Record<string, unknown>,
  ): Promise<{ requestId: string }> {
    this.enter("createTask", [body]);
    this.counter += 1;
    return { requestId: `task_${this.counter}` };
  }

  async taskStatus(taskId: string): Promise<FalStatus> {
    this.enter("taskStatus", [taskId]);
    return this.statuses.get(taskId) ?? "IN_PROGRESS";
  }

  async taskResult(taskId: string): Promise<FalResult> {
    this.enter("taskResult", [taskId]);
    const r = this.results.get(taskId);
    if (!r) throw new Error("FakeBytePlus: no result configured");
    return r;
  }

  async cancelTask(taskId: string): Promise<void> {
    this.enter("cancelTask", [taskId]);
  }

  async generateImages(body: Record<string, unknown>): Promise<string[]> {
    this.enter("generateImages", [body]);
    this.imageCounter += 1;
    return this.imageUrls ?? [`https://cdn.test/img_${this.imageCounter}.jpg`];
  }
}
