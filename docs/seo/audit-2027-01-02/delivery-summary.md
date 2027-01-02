# SEO audit: openmatte frontend — delivery summary

- **Status:** completed (audit and recommendations only; no code changed)
- **Date:** 2027-01-02
- **Scope:** `frontend/` (Next.js 16, App Router, `cacheComponents` on), all 21 routes in `src/app`
- **Evidence:** source read at commit `d352b50`; HTML captured from the local dev server (`localhost:3000`, GET only) on 2027-01-02. No production URL, Search Console, Bing Webmaster Tools or analytics data was available.
- **Owner of next step:** product owner (approve fixes, answer the studio-content question below)

## Status after fixes (2027-01-02)

Changed locally and checked against the dev server HTML; type check, lint and all 690 tests pass. **Not deployed.**

| # | Item | Status |
|---|---|---|
| 1 | `NEXT_PUBLIC_SITE_URL` in Netlify production | **Owner to do**: needs Netlify access |
| 2 | Favicon | **Fixed**: `favicon.ico` (16/32/48), `icon.svg`, `apple-icon.png` from the header logo |
| 3 | Per-page share title, description, URL, image | **Fixed**: `src/lib/seo/metadata.ts` `pageMetadata()` on all 9 public pages; home gets `og:url` |
| 4 | "Pixel Magic" in `/video` H1 | **Fixed** |
| 5 | Indexable text on studio pages | **Owner to decide** (options below) |
| 6 | `Organization` + `WebApplication` JSON-LD | **Fixed** (no prices in markup, so nothing can drift from `/pricing`) |
| 7 | Descriptions for `/image`, `/video`, `/marketing` and the policy pages | **Fixed** |
| 8 | Preview deploys indexable | **Fixed in code**: `noindex` when Netlify `CONTEXT` isn't `production`; confirm on the next preview |
| — | Custom 404 with next steps | **Fixed**: `src/app/not-found.tsx` |
| — | "Try Pixel Magic for free" plan text | **Fixed in seed**; production DB updates when the catalog seed next runs |
| — | Image alt text, image H1 wording, sitemap `lastmod`, `/test` page | Backlog |
| — | Keyword research, Search Console, backlinks | **Owner to do**: needs Search Console access |

## What is already in good shape

- Every route exports `metadata`. Private routes (`/account`, `/checkout`, `/creations`, `/generate`, `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/test`) are `noindex`.
- Public pages have their own `<title>` and a self-referencing canonical. Titles use search terms people type ("AI Image Upscaler", "AI Video Generator", "AI Influencer Generator").
- `robots.ts`, `sitemap.ts` (10 public URLs), a generated Open Graph image, and `WebSite` JSON-LD exist.
- The home page server-renders a real H1 and ~1,200 words; header and footer link to every studio and policy page.
- Unknown URLs return a real `404` with `noindex`.

## Fix first (ordered)

| # | Fix | Why it matters | Effort | Evidence |
|---|---|---|---|---|
| 1 | **Confirm `NEXT_PUBLIC_SITE_URL` is the production domain** in Netlify's production env | Canonicals, `robots.txt`, `sitemap.xml`, OG image URLs and JSON-LD are all built from it at build time. Without it, production falls back to Netlify's `$URL`, which is the `*.netlify.app` address unless a custom primary domain is set; the code fallback is `http://localhost:3000`. | 5 min | `netlify.toml`, `src/app/{layout,robots,sitemap}.ts` |
| 2 | **Replace the favicon** (`src/app/favicon.ico` is the default Next.js "N") and add `icon.png` / `apple-icon.png` | Google shows the favicon next to the site name in results; a generic icon looks like an unfinished site. | 15 min | Converted and viewed `favicon.ico` |
| 3 | **Give each page its own Open Graph and Twitter title/description** | Next.js does not merge `openGraph` from the root layout with a page's `title`. Every page currently shares the home `og:title` "openmatte \| AI Image & Video Studio", so a shared `/upscale` link shows the home card. Also add `og:url`. | 30 min | `og:title` identical on all 9 captured pages |
| 4 | **Fix the old brand in the video page HTML** | `/video` serves `<h1>Pixel Magic video studio</h1>` from `VideoSkeleton` — the first heading crawlers see. | 2 min | `components/video-generator/VideoSkeleton/index.tsx:8` |
| 5 | **Decide how studio pages get indexable text** (needs product decision) | Server HTML has ~25 words on `/video`, ~23 on `/marketing`, ~81 on `/upscale`, ~160 on `/image`. Google has little to rank these for "AI video generator", "AI image upscaler" etc. The one-screen studio rule in `CLAUDE.md` rules out long copy inside the studio. | Medium | Word counts from captured HTML |
| 6 | **Add `Organization` and `WebApplication` JSON-LD** | Only `WebSite` exists. `Organization` (name, logo, URL) helps the brand name and logo in results; `WebApplication` with `offers` from the pricing data describes what the product is. Markup must match visible pricing. | 1 h | `src/app/layout.tsx` |
| 7 | **Rewrite weak or missing descriptions** | `/image` starts "A little idea. Your way." (no search terms). `/privacy`, `/terms`, `/refunds` fall back to the home description. | 20 min | Captured `<meta name="description">` |
| 8 | **Check Netlify preview deploys are not indexable** | Previews build with their own URL as canonical and `Allow: /`. Confirm the preview responses carry `X-Robots-Tag: noindex`, or make `robots.ts` disallow everything when the build isn't production. | 15 min | `netlify.toml` build command |

## Lower priority (backlog)

- Home page: 90 of 128 images have `alt=""`. Fine for decorative tiles; give alt text to images that show a result or a template people choose.
- `/influencer`: 56 images with `alt=""`; check whether the look choices should be described.
- No custom `not-found.tsx`; the default 404 has no next step (link to home and the studios).
- `sitemap.ts` has no `lastmod`; add real dates only if they are accurate.
- The image H1 "openmatte image studio" could name the task ("AI image generator").
- Backend plan description "Try Pixel Magic for free" still ships in the `/pricing` page payload (display text is rewritten in `lib/billing/pricing.ts`); fix at the source.
- `/test` is noindexed but live and spends credits; consider removing it from production builds (not an SEO issue).

## Decision needed from the product owner

**Studio pages and search (#5).** Options, not yet decided:

1. A short, collapsed "About this tool" section or a few FAQs below the studio on each studio page (keeps one URL; adds some scrolling).
2. Separate landing pages (e.g. `/ai-video-generator`) with copy, examples and FAQs that send users into the studio with one click; studios stay one screen and can stay indexed or be noindexed.
3. Leave studios as-is and rely on the home page and brand searches.

## Evidence limits

- Captured from `next dev`, not a production build; streaming and Suspense output can differ slightly in production.
- No search demand, rankings, Search Console or backlink data, so keyword priorities, the head-term leadership track and authority work are **blocked** until access is given.
- Nothing here guarantees rankings, indexing, or AI-search citations.

## 27-skill coverage (provisional — the ledger validator needs Python 3.11+, this machine has 3.9.6)

| Skill | State | Reason |
|---|---|---|
| seo | completed | This summary |
| seo-audit | completed | Multi-lane audit above |
| seo-technical | completed | Canonical/robots/sitemap/site URL, favicon, previews, 404 (#1, #2, #8) |
| seo-page | completed | Titles, descriptions, H1s per public page (#3, #4, #7) |
| seo-content | completed | Thin studio HTML (#5), copy quality (#7) |
| seo-schema | completed | JSON-LD review (#6) |
| seo-images | completed | Alt text review (backlog) |
| seo-sitemap | completed | 10 URLs match indexable public pages; no lastmod |
| seo-architecture | completed | Header/footer reach every public page; no orphans found in the 10-page inventory |
| seo-action-plan | completed | "Fix first" table; formal approval pending |
| seo-research | blocked | No Search Console or keyword data; needs access |
| seo-performance | blocked | No Search Console, Bing or analytics access |
| seo-authority | blocked | No backlink data |
| ai-search-research | deferred-by-owner | Not requested; brand is newly renamed |
| ai-visibility-monitor | deferred-by-owner | Needs a query set first |
| seo-aeo | not-applicable | No question-and-answer content to audit yet |
| seo-geo | not-applicable | Entity data limited to `WebSite`; covered by #6 |
| seo-plan | not-applicable | Backlog fits one owner; no cross-team roadmap needed |
| optimise-seo | deferred-by-owner | Implementation not yet authorized |
| seo-hreflang | not-applicable | English only (`lang="en"`), no locale URLs |
| seo-commerce | not-applicable | Subscriptions, not product catalog or merchant feeds |
| seo-local | not-applicable | No physical locations |
| seo-video | not-applicable | No watch pages; videos are generated results behind sign-in |
| seo-news-discover | not-applicable | Not a publisher |
| seo-agentic | not-applicable | Not requested; no agent task flows in scope |
| seo-programmatic | not-applicable | No template-generated page sets |
| seo-competitor-pages | not-applicable | No comparison pages exist or were requested |
