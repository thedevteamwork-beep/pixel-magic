import type {
  VertexClient,
  VertexGeneratedImage,
} from "../../src/clients/vertex.js";

type ImageRequest = Parameters<VertexClient["generateImages"]>[0];

export const FAKE_OUTPUT_URI = "gs://bucket/pixel-magic/abc/";

/** A Vertex client that records image requests and answers with fixed images. */
export class FakeVertex implements VertexClient {
  imageRequests: ImageRequest[] = [];
  generated: VertexGeneratedImage[] = [
    { gcsUri: `${FAKE_OUTPUT_URI}0.png`, mimeType: "image/png" },
  ];
  downloaded: string[] = [];

  outputUri(): string {
    return FAKE_OUTPUT_URI;
  }

  async generateImages(input: ImageRequest): Promise<VertexGeneratedImage[]> {
    this.imageRequests.push(input);
    return this.generated;
  }

  /** Every `generateText` call, in order. */
  textCalls: Parameters<VertexClient["generateText"]>[0][] = [];
  /** One reply per call, in order; an Error is thrown. Empty queue replies "ok". */
  textReplies: Array<string | Error> = [];

  async generateText(
    input: Parameters<VertexClient["generateText"]>[0],
  ): Promise<string> {
    this.textCalls.push(input);
    const reply = this.textReplies.shift() ?? "ok";
    if (reply instanceof Error) throw reply;
    return reply;
  }

  async downloadGcsUri(uri: string): Promise<Buffer> {
    this.downloaded.push(uri);
    return Buffer.from(`bytes of ${uri}`);
  }

  async generateVideo(): Promise<never> {
    throw new Error("FakeVertex: generateVideo is not configured");
  }
  async getVideoOperation(): Promise<never> {
    throw new Error("FakeVertex: getVideoOperation is not configured");
  }
  async generateOmniVideo(): Promise<never> {
    throw new Error("FakeVertex: generateOmniVideo is not configured");
  }
  async getInteraction(): Promise<never> {
    throw new Error("FakeVertex: getInteraction is not configured");
  }
}

/** Stubs `fetch` so a reference image's URL answers with bytes made from the URL itself. */
export function imageBytesFor(url: string): string {
  return Buffer.from(url).toString("base64");
}
