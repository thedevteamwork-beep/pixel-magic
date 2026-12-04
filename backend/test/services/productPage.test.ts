import { describe, expect, it } from "vitest";
import { readProductPage } from "../../src/services/marketing/productPage.js";

const pageUrl = "https://shop.test/p/1";

function jsonLd(data: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

function page(head: string, body = ""): string {
  return `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
}

describe("readProductPage", () => {
  it("reads a JSON-LD Product with an image array", () => {
    const html = page(
      jsonLd({
        "@context": "https://schema.org",
        "@type": "Product",
        name: "Trail Shoe",
        description: "Light and grippy.",
        image: ["https://cdn.shop.test/a.jpg", "https://cdn.shop.test/b.jpg"],
      }),
    );
    expect(readProductPage(html, pageUrl)).toEqual({
      name: "Trail Shoe",
      description: "Light and grippy.",
      imageUrls: ["https://cdn.shop.test/a.jpg", "https://cdn.shop.test/b.jpg"],
    });
  });

  it("finds a Product inside @graph with @type as an array", () => {
    const html = page(
      jsonLd({
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "WebPage", name: "Shop page" },
          {
            "@type": ["Product"],
            name: "Mug",
            image: {
              "@type": "ImageObject",
              url: "https://cdn.shop.test/m.jpg",
            },
          },
        ],
      }),
    );
    const product = readProductPage(html, pageUrl);
    expect(product.name).toBe("Mug");
    expect(product.imageUrls).toEqual(["https://cdn.shop.test/m.jpg"]);
  });

  it("skips an invalid JSON-LD block and reads the next one", () => {
    const html = page(
      `<script type="application/ld+json">{ not json </script>` +
        jsonLd([{ "@type": "Product", name: "Lamp" }]),
    );
    expect(readProductPage(html, pageUrl).name).toBe("Lamp");
  });

  it("reads Open Graph tags only, in either attribute order", () => {
    const html = page(`
      <meta property="og:title" content="Desk Chair">
      <meta content="Sits well." property="og:description">
      <meta property="og:image" content="https://cdn.shop.test/c.jpg">
      <meta property="og:image:secure_url" content="https://cdn.shop.test/c2.jpg">
    `);
    expect(readProductPage(html, pageUrl)).toEqual({
      name: "Desk Chair",
      description: "Sits well.",
      imageUrls: [
        "https://cdn.shop.test/c.jpg",
        "https://cdn.shop.test/c2.jpg",
      ],
    });
  });

  it("resolves a relative og:image against the page URL", () => {
    const html = page(`<meta property="og:image" content="/img/p.jpg">`);
    expect(readProductPage(html, pageUrl).imageUrls).toEqual([
      "https://shop.test/img/p.jpg",
    ]);
  });

  it("falls back to Twitter tags", () => {
    const html = page(`
      <meta name="twitter:title" content="Bottle">
      <meta name="twitter:description" content="Keeps cold.">
      <meta name="twitter:image" content="https://cdn.shop.test/t.jpg">
    `);
    expect(readProductPage(html, pageUrl)).toEqual({
      name: "Bottle",
      description: "Keeps cold.",
      imageUrls: ["https://cdn.shop.test/t.jpg"],
    });
  });

  it("falls back to <title> and the meta description", () => {
    const html = page(`
      <title> Garden Hose | Shop </title>
      <meta name="description" content="Twenty metres.">
    `);
    expect(readProductPage(html, pageUrl)).toEqual({
      name: "Garden Hose | Shop",
      description: "Twenty metres.",
      imageUrls: [],
    });
  });

  it("prefers JSON-LD over Open Graph and fills gaps from the next source", () => {
    const html = page(
      `<meta property="og:title" content="OG name">
       <meta property="og:description" content="OG description">
       <meta property="og:image" content="https://cdn.shop.test/og.jpg">` +
        jsonLd({
          "@type": "Product",
          name: "LD name",
          image: "https://cdn.shop.test/ld.jpg",
        }),
    );
    expect(readProductPage(html, pageUrl)).toEqual({
      name: "LD name",
      description: "OG description",
      imageUrls: [
        "https://cdn.shop.test/ld.jpg",
        "https://cdn.shop.test/og.jpg",
      ],
    });
  });

  it("decodes entities", () => {
    const html = page(`
      <meta property="og:title" content="Salt &amp; Pepper &quot;Set&quot; &#39;Mini&#39; &lt;2&gt; &#233;&#x2014;">
      <meta property="og:image" content="https://cdn.shop.test/a.jpg?w=1&amp;h=2">
    `);
    const product = readProductPage(html, pageUrl);
    expect(product.name).toBe(`Salt & Pepper "Set" 'Mini' <2> é—`);
    expect(product.imageUrls).toEqual(["https://cdn.shop.test/a.jpg?w=1&h=2"]);
  });

  it("returns nothing for a page without product data", () =>
    expect(readProductPage(page("", "<p>Hi</p>"), pageUrl)).toEqual({
      name: null,
      description: null,
      imageUrls: [],
    }));

  it("keeps http(s) images only, deduped, at most 8", () => {
    const images = Array.from(
      { length: 12 },
      (_, i) => `https://cdn.shop.test/${i}.jpg`,
    );
    const html = page(
      jsonLd({
        "@type": "Product",
        name: "Many",
        image: ["data:image/png;base64,AAAA", "javascript:alert(1)", ...images],
      }) + `<meta property="og:image" content="https://cdn.shop.test/0.jpg">`,
    );
    expect(readProductPage(html, pageUrl).imageUrls).toEqual(
      images.slice(0, 8),
    );
  });

  it("cuts the name to 120 and the description to 800 at a word boundary", () => {
    const words = (n: number) =>
      Array.from({ length: n }, () => "word").join(" ");
    const product = readProductPage(
      page(
        jsonLd({
          "@type": "Product",
          name: words(40),
          description: words(300),
        }),
      ),
      pageUrl,
    );
    // "word " is 5 characters: 24 words end at 119, 160 words at 799.
    expect(product.name).toBe(words(24));
    expect(product.description).toBe(words(160));
  });
});
