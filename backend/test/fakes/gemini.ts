import type { GeminiClient, GeminiPart } from "../../src/clients/gemini.js";

export class FakeGemini implements GeminiClient {
  calls: GeminiPart[][] = [];
  /** One reply per call, in order; an Error is thrown. Empty queue replies "ok". */
  replies: Array<string | Error> = [];

  async generateText(parts: GeminiPart[]): Promise<string> {
    this.calls.push(parts);
    const reply = this.replies.shift() ?? "ok";
    if (reply instanceof Error) throw reply;
    return reply;
  }
}
