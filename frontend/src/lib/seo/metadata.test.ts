import { describe, expect, it } from "vitest";
import { pageMetadata } from "@/lib/seo/metadata";

describe("pageMetadata", () => {
  const metadata = pageMetadata({ title: "AI Image Upscaler", description: "Sharper images.", path: "/upscale" });

  it("sets the page's own canonical, title and description", () => {
    expect(metadata.title).toBe("AI Image Upscaler");
    expect(metadata.description).toBe("Sharper images.");
    expect(metadata.alternates?.canonical).toBe("/upscale");
  });

  it("gives the link preview the page's title, address and picture instead of the home page's", () => {
    expect(metadata.openGraph).toMatchObject({
      title: "AI Image Upscaler — openmatte",
      description: "Sharper images.",
      url: "/upscale",
      images: [expect.objectContaining({ url: "/opengraph-image" })],
    });
    expect(metadata.twitter).toMatchObject({
      title: "AI Image Upscaler — openmatte",
      images: [expect.objectContaining({ url: "/opengraph-image" })],
    });
  });
});
