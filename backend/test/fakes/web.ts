import {
  WebFetchError,
  type WebFetcher,
  type WebResponse,
} from "../../src/clients/web.js";

export class FakeWeb implements WebFetcher {
  calls: Array<{ url: string; maxBytes: number; accept: string }> = [];
  /** By exact URL; an error is thrown. A URL without a route throws `http_status`, like a 404. */
  routes = new Map<string, WebResponse | WebFetchError>();

  async get(
    url: string,
    p: { maxBytes: number; accept: string },
  ): Promise<WebResponse> {
    this.calls.push({ url, ...p });
    const route = this.routes.get(url);
    if (route === undefined) throw new WebFetchError("http_status");
    if (route instanceof WebFetchError) throw route;
    if (route.body.length > p.maxBytes) throw new WebFetchError("too_large");
    return route;
  }
}
