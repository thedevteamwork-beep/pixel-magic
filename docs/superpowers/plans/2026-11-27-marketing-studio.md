# Marketing Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/marketing` studio that turns a product (photo or link) plus an optional avatar, template, format, hook and setting into a short video ad, with Gemini writing the video prompt first.

**Architecture:** Backend: a Gemini REST client, a guarded web fetcher, five new project types, a per-user request limit, two marketing routes (`POST /v1/marketing/prompt`, `POST /v1/marketing/products/import`) and the media library endpoints (`GET /v1/uploads`, new `GET /v1/jobs` filters); the video itself is a normal job on a reference-to-video model. A shared media library modal serves the marketing slots and the AI influencer's photo and style pickers. Frontend: Pixelbin's templates, token scheme and brief builder ported into `lib/marketing` and `components/marketing`, a Higgsfield-style page (full-width canvas, composer pinned at the bottom) and a My ads view built on projects and jobs.

**Tech Stack:** Backend Express 5 + Knex + Zod v4, vitest against Postgres on `localhost:54329`. Frontend Next.js 16 + React 19, CSS modules, vitest (node environment, no React testing library).

**Spec:** `docs/superpowers/specs/2026-11-27-marketing-studio-design.md`

## Global Constraints

- Node 22 for every command: `export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"`.
- Work on a local branch `feature/marketing-studio`; never commit on `main`; never `git push`.
- Pixelbin sources (port from these exact files; wording of prompts, headings and directives unchanged):
  - `~/Desktop/AzureRepo/Pixelbin/services/jiraiya/app/predictionBackends/plugins/prompt/advertisement/{utils,requests}.js`
  - `~/Desktop/AzureRepo/Pixelbin/services/jiraiya/app/predictionBackends/plugins/prompt/adapt/{utils,requests}.js`
  - `~/Desktop/AzureRepo/Pixelbin/services/hinata/src/pages/Studio/MarketingStudio/constants.js`, `services/promptBuilder.service.js`, `services/templateGallery.service.js`, `utils/imageToken.utils.js`, and their tests in `hinata/src/__test__/pages/Studio/MarketingStudio/`.
- Backend style: Pixelbin/jiraiya (plain Zod `strictObject`, numbered checks), see `backend/AGENTS.md`. Frontend: `frontend/AGENTS.md` (Next 16 differs from older docs). Helpers that are pure and area-specific go in `src/lib/marketing/`.
- Gemini: model from `MARKETING_PROMPT_MODEL` (default `gemini-3.1-flash-lite`), key `GEMINI_API_KEY` (never logged), thinking level `medium`, text only, the four harm categories `OFF`.
- Template CDN prefix accepted for `templateVideoUrl`: `https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/`.
- Saved items use the project title as their name (product/avatar name ≤ 120, hook/setting title ≤ 80). Product description ≤ 800, hook/setting description ≤ 300, hook/setting prompt ≤ 2000.
- Defaults: model `seedance25_generate` first, duration `"8"`, aspect ratio `9:16`; one video per Generate.
- Copy (exact):
  - "Couldn't load this product. Upload a photo instead."
  - "Couldn't write the ad prompt. Try again."
  - "Ad prompts aren't available right now."
  - "Too many requests. Try again in a few minutes."
  - "Add your product first."
  - "Couldn't use this avatar. Upload one instead."
- Sample mode: `?sample=1` on `/marketing`, any environment; no Gemini call, no job, no credits, nothing saved; results labelled "Sample".

## Review Focus

- A product page whose image is a relative URL (`<meta property="og:image" content="/img/p.jpg">`) imports with the image resolved against the page URL. Test in Task 5.
- Removing the avatar after the prompt mentions `@Image3` renumbers it to `@Image2`, so the prompt still points at the same photo. Test in Task 10.
- Pressing Generate while a template is still being adapted waits instead of sending the demo product's prompt. Test in Task 12 (`generateBlocker`).
- Switching from Seedance 2.5 (prompt ≤ 5000) to Kling O3 Reference (≤ 2500) lowers the written-prompt limit to 2300. Test in Task 11 (`promptLimit`).
- A refresh while an ad renders still shows its loader. Test in Task 18 (`adCards`).
- A pending upload whose file never reached storage must not show in the library as a broken tile. Test in Task 8 (pending without a file is not listed).

---

### Task 1: Gemini client, config and error codes

**Files:**
- Modify: `backend/src/config.ts`, `backend/src/lib/errors.ts`, `backend/src/deps.ts`, `backend/test/helpers/app.ts`, `infra/setup.sh` (secret list), `backend/README.md` (env table)
- Create: `backend/src/clients/gemini.ts`, `backend/test/fakes/gemini.ts`, `backend/test/clients/gemini.test.ts`

**Interfaces:**
- Produces:
  - config `GEMINI_API_KEY?: string`, `MARKETING_PROMPT_MODEL: string` (default `"gemini-3.1-flash-lite"`), `MARKETING_PROMPTS_PER_HOUR: number` (default 120), `MARKETING_IMPORTS_PER_HOUR: number` (default 30).
  - `ErrorCode` gains `"RATE_LIMITED" | "MARKETING_UNAVAILABLE" | "PROMPT_FAILED" | "PRODUCT_IMPORT_FAILED"`.
  - `type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }`
  - `interface GeminiClient { generateText(parts: GeminiPart[]): Promise<string> }`
  - `class GeminiError extends Error`
  - `createGeminiClient(config: Pick<Config, "GEMINI_API_KEY" | "MARKETING_PROMPT_MODEL">, fetchFn?: typeof fetch): GeminiClient | null` (null without a key)
  - `Deps.gemini: GeminiClient | null`
  - test fake `FakeGemini implements GeminiClient` with `calls: GeminiPart[][]` and `replies: Array<string | Error>` (shifted per call; empty queue → `"ok"`).

- [ ] **Step 1: Write the failing tests** in `test/clients/gemini.test.ts`:
  - `returns null without a key`: `createGeminiClient({ MARKETING_PROMPT_MODEL: "m" })` is `null`.
  - `posts to generateContent with the key header`: with a stub `fetchFn`, the URL is `https://generativelanguage.googleapis.com/v1beta/models/m:generateContent`, header `x-goog-api-key` is the key, body `contents[0].parts` equals the given parts, `generationConfig.thinkingConfig.thinkingLevel === "medium"`, `generationConfig.responseModalities` is `["TEXT"]`, `safetySettings` has the 4 categories `HARM_CATEGORY_HATE_SPEECH`, `HARM_CATEGORY_DANGEROUS_CONTENT`, `HARM_CATEGORY_SEXUALLY_EXPLICIT`, `HARM_CATEGORY_HARASSMENT`, each `threshold: "OFF"`.
  - `returns the first text part`: response `{ candidates: [{ content: { parts: [{ text: "hi" }] } }] }` → `"hi"`.
  - `throws GeminiError on a non-200 or no text`: status 500 → rejects `GeminiError`; `{ candidates: [] }` → rejects `GeminiError`.
  - In `test/config.test.ts`: the three marketing defaults (`gemini-3.1-flash-lite`, 120, 30) and `GEMINI_API_KEY` undefined when unset.
- [ ] **Step 2: Run** `cd backend && npx vitest run test/clients/gemini.test.ts test/config.test.ts`. Expected: FAIL (module missing, defaults missing).
- [ ] **Step 3: Implement** the config fields, error codes, `clients/gemini.ts` (timeout 120 s via `AbortSignal.timeout`; never include the key in errors or logs), `Deps.gemini = createGeminiClient(config)`, `FakeGemini`, and `makeDeps` defaults (`gemini: new FakeGemini()`, the three config values). Treat `GEMINI_API_KEY` like `FAL_KEY` wherever secrets are listed or redacted. Add `"GEMINI_API_KEY:pm-gemini-api-key"` to `infra/setup.sh`'s secret list (do not run it) and a README env row.
- [ ] **Step 4: Run** the same command, then `npx tsc --noEmit` and `npm run lint`. Expected: PASS, clean.
- [ ] **Step 5: Commit** `feat(backend): gemini client and marketing config`.

### Task 2: Marketing project types

**Files:**
- Create: `backend/src/projects/types/marketing.ts`
- Modify: `backend/src/projects/registry.ts`
- Test: `backend/test/projects/registry.test.ts`, `backend/test/api/projects.marketing.test.ts`

**Interfaces:**
- Produces `ProjectTypeDefinition`s:
  - `marketingProduct` — type `"marketing-product"`, data `{ description: string ≤ 800 (default ""), uploadId: uuid, sourceUrl?: url ≤ 2048 }`, `modelKinds: []`, `uploadField: "uploadId"`.
  - `marketingAvatar` — `"marketing-avatar"`, `{ description ≤ 800 (default ""), uploadId: uuid }`, `modelKinds: []`, `uploadField: "uploadId"`.
  - `marketingHook` / `marketingSetting` — `"marketing-hook"` / `"marketing-setting"`, `{ description ≤ 300 (default ""), prompt: 1..2000, sourceTitle?: ≤ 120 }`, `modelKinds: []`.
  - `marketingAd` — `"marketing-ad"`, `modelKinds: ["video"]`, data:
    `{ templateKey?: ≤ 80, format?: ≤ 120, hook?: { title ≤ 120, prompt ≤ 2000 }, setting?: { title ≤ 120, prompt ≤ 2000 }, productProjectId: uuid, productUploadId: uuid, avatar?: { name ≤ 120, uploadId: uuid, source: "upload" | "influencer" | "preset" | "template" }, referenceUploadIds: uuid[] ≤ 4 (default []), userPrompt: ≤ 5000 (default ""), model: ≤ 80, duration?: ≤ 10, aspectRatio?: ≤ 10, resolution?: ≤ 10, audio?: boolean }` (all objects strict).

- [ ] **Step 1: Write the failing tests**: in `registry.test.ts`, `describe("marketing types")`: each type parses a full and a minimal valid `data`; each rejects an unknown key; product rejects `description` of 801 characters; hook rejects an empty `prompt`; ad rejects 5 `referenceUploadIds` and `avatar.source: "other"`; `getProjectType("marketing-ad")!.modelKinds` equals `["video"]`. In `projects.marketing.test.ts`: `POST /v1/projects` with type `marketing-product` and another user's upload id → 422 `UPLOAD_NOT_READY`; with the user's ready upload → 201 and `upload.url` signed.
- [ ] **Step 2: Run** `npx vitest run test/projects/registry.test.ts test/api/projects.marketing.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `marketing.ts` and register the five types.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): marketing project types`.

### Task 3: Per-user request limit

**Files:**
- Create: `backend/src/db/migrations/20261127000800_marketing_requests.ts`, `backend/src/db/repositories/marketingRequests.repo.ts`, `backend/src/services/marketing/limits.ts`, `backend/test/services/marketingLimits.test.ts`
- Modify: `backend/src/db/migrations/index.ts`

**Interfaces:**
- Produces:
  - table `app.marketing_requests (id uuid pk default gen_random_uuid(), user_id uuid not null (same FK style as app.uploads.user_id), kind text not null check (kind in ('prompt','import')), created_at timestamptz not null)`, index `(user_id, kind, created_at)`.
  - `countRecentRequests(db: Knex, userId: string, kind: MarketingRequestKind, since: Date): Promise<number>`
  - `recordRequest(db: Knex, userId: string, kind: MarketingRequestKind, now: Date): Promise<void>`
  - `type MarketingRequestKind = "prompt" | "import"`
  - `useMarketingAllowance(deps: Deps, userId: string, kind: MarketingRequestKind): Promise<void>`: counts the last hour (`deps.clock`); at or over `MARKETING_PROMPTS_PER_HOUR` / `MARKETING_IMPORTS_PER_HOUR` throws `AppError(429, "RATE_LIMITED", "Too many requests. Try again in a few minutes.")`, else records one.

- [ ] **Step 1: Write the failing tests**: with limit 2: two calls pass, the third rejects with status 429 code `RATE_LIMITED`; after `clock.advance(60 * 60_000 + 1)` it passes again; `"prompt"` and `"import"` count separately; another user is unaffected.
- [ ] **Step 2: Run** `npx vitest run test/services/marketingLimits.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the migration (follow `20261114000700_projects.ts`'s style and register it), the repo and `useMarketingAllowance`.
- [ ] **Step 4: Run** the test again (the test global setup recreates and migrates the database). Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): per-user marketing request limit`.

### Task 4: Ported prompt instructions

**Files:**
- Create: `backend/src/services/marketing/prompts/advertisement.ts`, `backend/src/services/marketing/prompts/adapt.ts`, `backend/test/services/marketingPrompts.test.ts`

**Interfaces:**
- Produces (verbatim ports, JS → TS, no wording changes):
  - `getAdvertisementPrompt(p: { prompt: string; duration: string; hasAvatarImage: boolean; charactersLimit: number }): string`
  - `getAdvertisementShorteningPrompt(p: { prompt: string; originalPrompt: string; charactersLimit: number }): string`
  - `getAdaptPrompt(p: { prompt: string; productName?: string; productDescription?: string; avatarName?: string; avatarDescription?: string; hasProductImage: boolean; hasAvatarImage: boolean; charactersLimit: number }): string`

- [ ] **Step 1: Write the failing tests** by porting the prompt-text assertions of `jiraiya/spec/app/predictionBackends/plugins/prompt/advertisement/utils.spec.js` and the `getAdaptPrompt` assertions of `adapt/index.spec.js`. Add: `getAdvertisementPrompt({ …, charactersLimit: 3000 })` mentions `2500` (limit − 500 buffer); `getAdaptPrompt` wraps names as `<<<PRODUCT_NAME_START>>>`…`<<<PRODUCT_NAME_END>>>` and uses limit − 200.
- [ ] **Step 2: Run** `npx vitest run test/services/marketingPrompts.test.ts`. Expected: FAIL.
- [ ] **Step 3: Port** the three functions and their helpers.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): port pixelbin ad prompt instructions`.

### Task 5: Guarded web fetcher and product page reader

**Files:**
- Create: `backend/src/clients/web.ts`, `backend/src/services/marketing/productPage.ts`, `backend/test/fakes/web.ts`, `backend/test/clients/web.test.ts`, `backend/test/services/productPage.test.ts`
- Modify: `backend/src/deps.ts`, `backend/test/helpers/app.ts`

**Interfaces:**
- Produces:
  - `type WebResponse = { url: string; contentType: string; body: Buffer }`
  - `interface WebFetcher { get(url: string, p: { maxBytes: number; accept: string }): Promise<WebResponse> }`
  - `class WebFetchError extends Error { reason: "bad_url" | "blocked_address" | "too_large" | "http_status" | "timeout" | "too_many_redirects" }`
  - `isBlockedAddress(ip: string): boolean`
  - `createWebFetcher(o?: { lookup?: typeof dns.lookup; isBlocked?: (ip: string) => boolean; timeoutMs?: number; allowedPorts?: number[] }): WebFetcher` (defaults: `dns.lookup`, `isBlockedAddress`, 10 000 ms, `[80, 443]`)
  - `Deps.web: WebFetcher`; fake `FakeWeb` with `routes: Map<string, WebResponse | WebFetchError>`
  - `readProductPage(html: string, pageUrl: string): { name: string | null; description: string | null; imageUrls: string[] }`
- Fetcher rules: only `http:`/`https:`; port in `allowedPorts`; requests through `node:http`/`node:https` with a `lookup` option that rejects blocked addresses at connect time (so DNS rebinding can't slip through); redirects followed by hand, at most 5, each re-checked; stops reading past `maxBytes`; non-2xx → `http_status`.
- Blocked ranges: IPv4 `0.0.0.0/8, 10/8, 100.64/10, 127/8, 169.254/16, 172.16/12, 192.0.0/24, 192.168/16, 198.18/15, 224/4, 240/4`; IPv6 `::/128, ::1/128, fc00::/7, fe80::/10, ff00::/8`, and IPv4-mapped (`::ffff:a.b.c.d`) checked as IPv4.
- Reader order: JSON-LD `Product` (also inside `@graph` and when `@type` is an array; `image` as string, array or `ImageObject.url`), then `og:title`/`og:description`/`og:image` (+ `og:image:secure_url`), then `twitter:*`, then `<title>` and `<meta name="description">`. Decode entities (`&amp; &quot; &#39; &lt; &gt;` and numeric), resolve relative image URLs against `pageUrl`, keep http(s) only, dedupe, at most 8. Name cut to 120, description to 800 at a word boundary.

- [ ] **Step 1: Write the failing tests**:
  - `web.test.ts`: `isBlockedAddress` is true for `127.0.0.1, 10.1.2.3, 169.254.169.254, 192.168.0.1, 172.20.0.1, 100.64.0.1, ::1, fd00::1, fe80::1, ::ffff:127.0.0.1` and false for `93.184.216.34, 2606:4700::1111`. With a local `http.createServer` and `createWebFetcher({ lookup: map "shop.test" → 127.0.0.1, isBlocked: ip => ip === "10.9.9.9", allowedPorts: [serverPort] })`: a 200 page returns its body and final URL; `ftp://shop.test/` and `file:///etc/passwd` → `bad_url`; a host the lookup maps to `10.9.9.9` → `blocked_address`; a redirect to that host → `blocked_address`; 6 redirects → `too_many_redirects`; a body over `maxBytes` → `too_large`; 404 → `http_status`.
  - `productPage.test.ts`: JSON-LD Product with an image array → name, description, 2 images; `@graph` with `@type: ["Product"]`; Open Graph only; **relative `og:image` `/img/p.jpg` on `https://shop.test/p/1` → `https://shop.test/img/p.jpg`** (Review Focus); title + meta description fallback; `&amp;` decoded; a page with none of these → `{ name: null, description: null, imageUrls: [] }`; 12 images → 8.
- [ ] **Step 2: Run** `npx vitest run test/clients/web.test.ts test/services/productPage.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the fetcher, the reader (regex/string parsing; no new dependency), `Deps.web` and `FakeWeb`.
- [ ] **Step 4: Run** it, then `npx tsc --noEmit`. Expected: PASS, clean.
- [ ] **Step 5: Commit** `feat(backend): guarded web fetcher and product page reader`.

### Task 6: `POST /v1/marketing/prompt`

**Files:**
- Create: `backend/src/services/marketing/writePrompt.ts`, `backend/src/api/routes/panel/marketing.routes.ts`, `backend/test/api/marketing.prompt.test.ts`
- Modify: `backend/src/api/routes/panel/index.ts` (guard `/marketing`, mount `marketingRoutes`), `backend/README.md` (API row)

**Interfaces:**
- Consumes: `GeminiClient` (Task 1), `useMarketingAllowance` (Task 3), Task 4's prompt functions, `Deps.web` (Task 5), `resolveUploads` (existing).
- Produces:
  - `TEMPLATE_MEDIA_PREFIX` (the CDN prefix in Global Constraints), `MAX_TEMPLATE_VIDEO_BYTES = 15 * 1024 * 1024`.
  - `writeAdvertisementPrompt(deps, userId, input: AdvertisementInput): Promise<string>`, `adaptTemplatePrompt(deps, userId, input: AdaptInput): Promise<string>` (input types = the route bodies below, `z.infer`).
  - Route `POST /marketing/prompt`, JSON ≤ 100 kb, body `z.discriminatedUnion("mode", [...])`:
    - `{ mode: "advertisement", brief: 1..30000, duration: /^\d{1,3}$/, charactersLimit: int 1..5000, productUploadId: uuid, avatarUploadId?: uuid, referenceUploadIds: uuid[] ≤ 4 (default []), templateVideoUrl?: url ≤ 2048 starting with TEMPLATE_MEDIA_PREFIX }`
    - `{ mode: "adapt", prompt: 1..5000, charactersLimit: int 1..2000, productUploadId?, productName? ≤ 120, productDescription? ≤ 800, avatarUploadId?, avatarName? ≤ 120, avatarDescription? ≤ 800 }`
    - 200 `{ prompt: string }`.
- Behaviour, in order: `deps.gemini` null → 503 `MARKETING_UNAVAILABLE` "Ad prompts aren't available right now."; uploads resolved (another user's → 422 `UPLOAD_NOT_READY`); `useMarketingAllowance("prompt")`; parts = `[{ text: instructions }, ...media]`, each media as `{ text: "<label>: use this media as visual reference." }` then `{ inlineData }` (bytes from `storage.readObjectStart(bucket, path, config.UPLOAD_MAX_BYTES)`), labels: product `@Image1`, avatar `@Image2`, references `@Image{i + (avatar ? 3 : 2)}`, template video `Reference video 1` (fetched with `deps.web` ≤ `MAX_TEMPLATE_VIDEO_BYTES`; on failure it is left out and a warning logged). The reply is read as JSON `enhanced_prompt` / `text` when it parses, else used as is. Over `charactersLimit` → one call with `getAdvertisementShorteningPrompt` (text only); still over, or any `GeminiError` → 502 `PROMPT_FAILED` "Couldn't write the ad prompt. Try again.". Adapt uses the same media labels for product and avatar and no shortening.

- [ ] **Step 1: Write the failing tests** (`FakeGemini` and `FakeWeb` from `makeDeps`): 401 without a token; 503 with `gemini: null`; 422 `VALIDATION_FAILED` for an unknown field, `templateVideoUrl: "https://evil.test/a.mp4"`, and 5 references; 422 `UPLOAD_NOT_READY` for another user's product; advertisement 200 → `{ prompt: "ok" }`, `FakeGemini.calls[0][0].text === getAdvertisementPrompt({ prompt: brief, duration: "8", hasAvatarImage: true, charactersLimit: 4800 })`, and the label texts in order `@Image1`, `@Image2`, `@Image3`, `Reference video 1`; without an avatar the first reference is `@Image2`; a reply of `JSON.stringify({ enhanced_prompt: "short" })` → `"short"`; a 5000-character reply with limit 3000 → a second call whose text starts like `getAdvertisementShorteningPrompt(...)`, response = second reply; still too long → 502 `PROMPT_FAILED`; adapt 200 with `getAdaptPrompt` text including the product name; 429 `RATE_LIMITED` with `MARKETING_PROMPTS_PER_HOUR: 1` on the second call.
- [ ] **Step 2: Run** `npx vitest run test/api/marketing.prompt.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the service and route.
- [ ] **Step 4: Run** it and the whole backend suite `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(backend): marketing prompt route`.

### Task 7: `POST /v1/marketing/products/import`

**Files:**
- Create: `backend/src/services/marketing/importProduct.ts`, `backend/test/api/marketing.import.test.ts`
- Modify: `backend/src/clients/storage.ts` (+ `putObject`), `backend/test/fakes/storage.ts`, `backend/src/api/routes/panel/marketing.routes.ts`, `backend/README.md`

**Interfaces:**
- Consumes: `WebFetcher`, `readProductPage` (Task 5), `useMarketingAllowance` (Task 3), `createProject`/`projectViews` (existing), `insertUpload`/`markUploadReady` (existing repo).
- Produces:
  - `StorageClient.putObject(bucket: string, path: string, body: Buffer, mimeType: string): Promise<void>` (Supabase `upload` with `upsert: true`).
  - `importProduct(deps: Deps, userId: string, url: string): Promise<ProjectRow>`
  - Route `POST /marketing/products/import`, body `z.strictObject({ url: z.string().trim().url().max(2048) })`, 201 project view.
- Steps inside `importProduct`: allowance `"import"`; page = `web.get(url, { maxBytes: 3 MB, accept: "text/html,application/xhtml+xml" })`, content type must contain `html`; `readProductPage`; try up to 3 image URLs with `web.get(img, { maxBytes: config.UPLOAD_MAX_BYTES, accept: "image/*" })`, the first whose content type (without parameters) is in `config.UPLOAD_MIME_TYPES` wins; store at `${userId}/${uploadId}` in `STORAGE_BUCKET_INPUTS`, insert the upload as ready; create `marketing-product` with title `name ?? hostname`, data `{ description: description ?? "", uploadId, sourceUrl: page.url }`. Any failure → 422 `PRODUCT_IMPORT_FAILED` "Couldn't load this product. Upload a photo instead." with `meta.reason` one of `"blocked_address" | "unreachable" | "not_a_page" | "no_photo"`.

- [ ] **Step 1: Write the failing tests** (FakeWeb): success → 201, `title` from JSON-LD name, `data.sourceUrl`, `upload.url` present, the stored object exists in `FakeStorage`; first image `text/html`, second `image/jpeg` → uses the second; page without images → 422 reason `no_photo`; `application/json` page → `not_a_page`; `WebFetchError("blocked_address")` → reason `blocked_address`; `"notaurl"` → 422 `VALIDATION_FAILED`; second import with `MARKETING_IMPORTS_PER_HOUR: 1` → 429.
- [ ] **Step 2: Run** `npx vitest run test/api/marketing.import.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `putObject`, the service and the route.
- [ ] **Step 4: Run** it and the backend suite. Expected: PASS. `npm run lint` clean.
- [ ] **Step 5: Commit** `feat(backend): import a product from a link`.

### Task 8: Media library endpoints

**Files:**
- Create: `backend/src/services/mediaLibrary.ts`, `backend/test/api/uploads.library.test.ts`
- Modify: `backend/src/db/repositories/uploads.repo.ts`, `backend/src/db/repositories/jobs.repo.ts`, `backend/src/api/routes/panel/uploads.routes.ts`, `backend/src/api/routes/panel/jobs.routes.ts`, `backend/test/api/jobs.list.test.ts`, `backend/README.md`

**Interfaces:**
- Consumes: `PageCursor`, `encodeCursor`/`decodeCursor` (existing), `StorageClient.createSignedUrl`/`getObjectInfo` (existing).
- Not in this task (user's decision): `POST /v1/uploads/from-output`; generated images are re-uploaded by the browser (Task 14).
- Produces:
  - `listUserUploads(db, userId, p: { limit: number; before?: PageCursor; order: "asc" | "desc"; since?: Date }): Promise<UploadRow[]>` — the user's own rows (`user_id = userId`), image MIME types only, ordered by `(created_at, id)`.
  - `listUserJobs` gains `order?: "asc" | "desc"` (default `"desc"`; the cursor compares with `>` for asc), `since?: Date`, `projectType?: string` (joins `app.projects` on `project_id`).
  - `type UploadView = { uploadId: string; mimeType: string; url: string; expiresAt: string; createdAt: string }` (signed for `PROJECT_UPLOAD_URL_TTL_SECONDS`).
  - `listLibraryUploads(deps, userId, q: { limit; cursor?; order; since? }): Promise<{ items: UploadView[]; nextCursor: string | null }>` — a `pending` row is checked with `getObjectInfo`; listed (and marked ready) when its file exists, skipped when not.
  - Routes: `GET /uploads` query `{ limit: 1..50 (default 24), cursor?, order: "asc" | "desc" (default "desc"), since?: ISO datetime }` → `{ items, nextCursor }`; `GET /jobs` query gains `order`, `since`, `projectType`.

- [ ] **Step 1: Write the failing tests** in `uploads.library.test.ts`: own image uploads newest first; another user's and a video upload are not listed; a pending upload whose file is in `FakeStorage` is listed (and its row is now `ready`), one without a file is not; `order=asc` reverses; `since` filters older rows out; `limit=1` returns a `nextCursor` that fetches the second; 401 without a token. In `jobs.list.test.ts`: `projectType=ai-influencer` returns only jobs in such projects; `order=asc`; `since`.
- [ ] **Step 2: Run** `npx vitest run test/api/uploads.library.test.ts test/api/jobs.list.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** the repo changes, service and route; README rows for `GET /v1/uploads` and the new `GET /v1/jobs` parameters.
- [ ] **Step 4: Run** it and the backend suite. Expected: PASS; `npm run lint` clean.
- [ ] **Step 5: Commit** `feat(backend): media library endpoints`.

### Task 9: Templates data and gallery helpers (frontend)

**Files:**
- Create: `frontend/src/types/marketing.ts`, `frontend/src/components/marketing/templates.ts`, `frontend/src/lib/marketing/gallery.ts`, `frontend/src/lib/marketing/gallery.test.ts`

**Interfaces:**
- Produces:
  - types `AdFormat = { title; category; description; prompt; previewUrl; imageUrl?; tone?; type? }`, `PromptPreset = { title; category; tag?; description; prompt; previewUrl?; imageUrl?; slug; mineId?: string }` (hooks and settings), `GalleryTemplate = { type; category: "UGC" | "TikTok" | "Commercial"; templateName; title; description; videoName; prompt; slug; templateKey; productReference; imageReference }`, `PresetAvatar = { id; name; url; description? }`.
  - `templates.ts`: `adFormats: readonly AdFormat[]` (39), `adHooks` (20), `adSettings` (20), `galleryTemplates` (75), `presetAvatars` (7), `FORMAT_TABS`, `HOOK_TABS`, `SETTING_TABS`, `GALLERY_CATEGORIES = ["UGC", "TikTok", "Commercial"]`, `TEMPLATE_GALLERY_ASSET_BASE_URL` — ported from `constants.js` (the commented-out "Get Ready With Me" stays out).
  - `gallery.ts`: `galleryAssetUrl(name: string): string`, `galleryVideoUrl(t)`, `galleryProductUrl(t)`, `galleryCharacterUrl(t)`, `groupGallery(list): { category; families: { type; title; variants: GalleryTemplate[] }[] }[]`, `findGalleryTemplate(keyOrSlug: string): GalleryTemplate | undefined`, `formatForType(type: string): AdFormat | undefined`.

- [ ] **Step 1: Write the failing tests**: counts 39/20/20/75/7; `groupGallery(galleryTemplates)` categories in order UGC, TikTok, Commercial, 25 families, each with 3 variants; every gallery `type` has `formatForType`; `galleryVideoUrl` = `${TEMPLATE_GALLERY_ASSET_BASE_URL}/${videoName}`; `findGalleryTemplate` by key and by slug; plus the ported assertions from `templateGallery.service.test.js`.
- [ ] **Step 2: Run** `cd frontend && npx vitest run src/lib/marketing/gallery.test.ts`. Expected: FAIL.
- [ ] **Step 3: Port** the data and implement the helpers.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(marketing): templates and gallery helpers`.

### Task 10: Image tokens and the brief

**Files:**
- Create: `frontend/src/lib/marketing/tokens.ts`, `frontend/src/lib/marketing/brief.ts`, `tokens.test.ts`, `brief.test.ts`
- Modify: `frontend/src/types/marketing.ts`

**Interfaces:**
- Produces:
  - `type AdAsset = { url: string; name: string; description?: string; uploadId?: string }`
  - `type TokenAssignment = { token: string; kind: "product" | "avatar" | "reference"; url: string; name: string; description?: string }`
  - `imageTokenAssignments(p: { product?: AdAsset; avatar?: AdAsset; references: readonly AdAsset[] }): TokenAssignment[]` (Pixelbin rule: product `@Image1`, avatar `@Image2`, references from 3 with an avatar, 2 with only a product, 1 with neither)
  - `retokenizePrompt(prompt: string, before: TokenAssignment[], after: TokenAssignment[]): string` (one pass; never inserts tokens)
  - `type BriefInput = { galleryTemplate?: GalleryTemplate; format?: AdFormat; hook?: PromptPreset; setting?: PromptPreset; product?: AdAsset; avatar?: AdAsset; references: readonly AdAsset[]; userPrompt: string }`
  - `buildBrief(input: BriefInput): string` — Pixelbin's `buildFinalPrompt`, same headings, order and directives.

- [ ] **Step 1: Write the failing tests**: port `imageToken.utils.test.js` and `promptBuilder.service.test.js`; add **product + avatar + 2 references with "use @Image3 and @Image4", avatar removed → "use @Image2 and @Image3"** (Review Focus); the avatar's description never appears under `AVATAR DETAILS:`; headings appear in the spec's order; a format matched by the gallery template's `type` wins over the title.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing`. Expected: new tests FAIL.
- [ ] **Step 3: Port** the two modules.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(marketing): image tokens and brief builder`.

### Task 11: Marketing API, saved items and sample mode (lib)

**Files:**
- Create: `frontend/src/lib/marketing/api.ts`, `frontend/src/lib/marketing/samples.ts`, `api.test.ts`, `samples.test.ts`
- Modify: `frontend/src/types/marketing.ts`

**Interfaces:**
- Consumes: `ApiClient`, `PublicModel`, `ProjectView`, `JobView` (existing), `ESTIMATE_PROMPT`, `placeholderUploadId` (`lib/generate/estimate.ts`).
- Produces:
  - `type MarketingProjectType = "marketing-product" | "marketing-avatar" | "marketing-hook" | "marketing-setting" | "marketing-ad"`
  - `type AdProduct = AdAsset & { projectId: string; uploadId: string; sourceUrl?: string }`; `type AdAvatar = AdAsset & { uploadId: string; source: "upload" | "influencer" | "preset" | "template"; projectId?: string }`
  - `type AdSettings = { modelKey: string; duration: string; aspectRatio: string; resolution?: string; audio?: boolean }`
  - `type MarketingAdData` (= backend `marketing-ad` data) and `type SavedAd = { projectId: string; title: string; data: MarketingAdData; createdAt: string }`
  - `writeAdPrompt(api, body, signal?): Promise<string>`, `adaptAdPrompt(api, body, signal?): Promise<string>`, `importProduct(api, url: string): Promise<AdProduct>`
  - `listMarketing(api, type, cursor?): Promise<ProjectList>`, `createMarketing(api, type, title, data)`, `updateMarketing(api, id, patch)`, `deleteMarketing(api, id)`
  - `productFromView(v): AdProduct | null`, `avatarFromView(v): AdAvatar | null`, `presetFromView(v, kind: "hook" | "setting"): PromptPreset | null` (`mineId = v.projectId`, `category: "Mine"`), `adFromView(v): SavedAd | null` (null on malformed data)
  - `referenceVideoModels(models: PublicModel[]): PublicModel[]` (category `reference-to-video`, `seedance25_generate` first)
  - `promptLimit(model: PublicModel): number` = `(model.input.prompt.maxLength ?? 5000) - 200`
  - `adJobInput(model, p: { prompt: string; uploadIds: string[]; settings: AdSettings }): Record<string, unknown>` — `reference_images` = `uploadIds` cut to the field's `maxItems`; `duration`/`aspect_ratio`/`resolution` = the value when in the field's enum, else the field default; `audio` only when the model has it
  - `adEstimateBody(model, settings: AdSettings, uploadCount: number)` (same shape as `useVideoEstimate`'s body, with `ESTIMATE_PROMPT` and placeholder ids)
  - `samples.ts`: `SAMPLE_RENDER_MS = 6000`, `isSampleMode(params: URLSearchParams): boolean`, `sampleProduct(url: string): AdProduct`, `sampleAdVideoUrl(templateKey?: string): string` (that template's preview video, else the first gallery template's)

- [ ] **Step 1: Write the failing tests**: `promptLimit` → 4800 for maxLength 5000, **2300 for 2500** (Review Focus), 4800 when missing; `adJobInput` with a Seedance fixture: 3 ids kept, `duration: "8"` kept, `aspect_ratio: "7:7"` → field default; a Kling fixture with 5 ids → 4; no `audio` key for a model without it; `adFromView` returns null for `data: { model: 3 }`; `presetFromView` sets `mineId` and `category: "Mine"`; `referenceVideoModels` puts Seedance 2.5 first and drops image models; `isSampleMode` true only for `sample=1`.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** both modules.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(marketing): api client, saved items and sample mode`.

### Task 12: Composer state rules

**Files:**
- Create: `frontend/src/lib/marketing/composer.ts`, `composer.test.ts`

**Interfaces:**
- Consumes: Tasks 9–11 types, `formatForType`, `galleryCharacterUrl`.
- Produces:
  - `type ComposerState = { product?: AdProduct; avatar?: AdAvatar | { url: string; name: string; source: "template" }; references: AdAsset[]; userPrompt: string; format?: AdFormat; hook?: PromptPreset; setting?: PromptPreset; galleryTemplate?: GalleryTemplate; baseline?: { prompt: string; avatarUrl?: string }; lastAdapted?: string; settings: AdSettings }`
  - `initialComposer(settings: AdSettings): ComposerState`
  - `applyTemplate(state, t: GalleryTemplate): ComposerState` — `userPrompt = t.prompt`, `format = formatForType(t.type)`, `settings.duration = "8"`, `avatar = { url: galleryCharacterUrl(t), name: t.title, source: "template" }`, `galleryTemplate = t`, `baseline = { prompt: t.prompt, avatarUrl }`, `lastAdapted = undefined`; the product is kept.
  - `needsAdapt(state): boolean` — a baseline exists, `userPrompt` equals `baseline.prompt` or `lastAdapted`, and a product is set or the avatar's url differs from `baseline.avatarUrl`.
  - `restoreTemplateAvatar(state): ComposerState` — sets the template avatar back and the prompt to `baseline.prompt` (no call).
  - `changeFormat(state, f?: AdFormat): ComposerState` — clears `galleryTemplate`.
  - `generateBlocker(state, s: { adapting: boolean; writing: boolean; promptTooLong: boolean }): string | null` — in order: no product → "Add your product first."; adapting → "Adapting the prompt to your product…"; writing → "Writing your ad prompt…"; too long → "The prompt is too long for this model."; else null.
  - `adData(state): MarketingAdData`, `composerFromAd(ad: SavedAd, product?: AdProduct): ComposerState` (Reuse input).

- [ ] **Step 1: Write the failing tests**: `applyTemplate` sets the five fields and keeps the product; with a product already set `needsAdapt` is true right after `applyTemplate` (spec: adapt right away); after a hand edit of `userPrompt` it is false; `restoreTemplateAvatar` puts the recipe back; `changeFormat` clears `galleryTemplate`; **`generateBlocker` with a product and `adapting: true` → "Adapting the prompt to your product…"** (Review Focus) and the order of the four reasons; `composerFromAd(adFromView(...))` round-trips `adData`.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing/composer.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `composer.ts`.
- [ ] **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(marketing): composer rules`.

### Task 13: Page, layout, templates canvas and nav

**Files:**
- Create: `frontend/src/app/marketing/page.tsx`, `frontend/src/components/marketing/MarketingContext/index.tsx`, `components/marketing/MarketingWorkspace/{index.tsx,main.module.css}`, `components/marketing/TemplatesView/{index.tsx,FamilyCard.tsx,main.module.css}`, `components/marketing/MarketingSkeleton/index.tsx`
- Modify: `frontend/src/components/layout/constants.ts`

**Interfaces:**
- Consumes: Tasks 9–12.
- Produces: `MarketingProvider({ sample: boolean, children })` and `useMarketing()` returning at least `{ state: { view: "templates" | "ads"; composer: ComposerState; models: PublicModel[]; sample: boolean }, dispatch, applyTemplate(t), selectedModel }`. Later tasks add fields to this context; keep the reducer in this file.
- Page: metadata title "Marketing Studio — Pixel Magic", reads `sample` like `app/influencer/page.tsx`; skeleton in `<Suspense>`.
- Layout (spec Decision 1): one viewport tall; header row "Marketing Studio" + "Turn any product into a video ad" + tabs Templates / My ads (count); the canvas scrolls; a composer bar region pinned at the bottom (empty placeholder until Task 15). Phones: composer sticky at the bottom.
- TemplatesView: category tabs All · UGC · TikTok · Commercial; a `FamilyCard` per family with its 3 variants as muted looping videos (`ui/LazyVideo`) that play while in view; clicking a variant calls `applyTemplate`.
- Nav: `{ label: "Marketing", href: "/marketing" }` after Influencer in `headerContent.links` and `signedInLinks`; `{ label: "Marketing", href: "/marketing", icon: "megaphone" }` in `studioTools`.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Run** `npx tsc --noEmit`, `npx eslint src/app/marketing src/components/marketing src/components/layout`, `npx vitest run`. Expected: clean, PASS.
- [ ] **Step 3: Check in the browser** (`localhost:3000/marketing`): the page is one viewport tall at 1280×720, tabs filter families, videos play in view, clicking a variant sets the composer (inspect via React state or a temporary debug line removed before commit); header shows "Marketing".
- [ ] **Step 4: Commit** `feat(marketing): studio page and template gallery`.

### Task 14: Shared media library, and the AI influencer switched to it

**Files:**
- Create: `frontend/src/lib/media-library/api.ts`, `frontend/src/lib/media-library/api.test.ts`, `frontend/src/components/media-library/{index.tsx,MediaGrid.tsx,main.module.css}`
- Modify: `frontend/src/components/ai-influencer/ReferenceUpload/index.tsx`, `frontend/src/components/ai-influencer/StyleReference/{index.tsx,NewStyleForm.tsx}`, `frontend/src/components/ai-influencer/InfluencerContext/index.tsx`

**Interfaces:**
- Consumes: Task 8's endpoints; `uploadImage`, `imageFileError` (`lib/ai-influencer/upload.ts`); `imageFile` pattern (`lib/handoff/image.ts`); `listInfluencerProjects` (`lib/ai-influencer/projects.ts`); `ui/Modal`.
- Produces:
  - `type MediaSource = "upload" | "influencer" | "generation" | "preset" | "avatar"`
  - `type LibraryItem = { key: string; url: string; mimeType: string; name: string; createdAt: string; source: MediaSource; uploadId?: string; output?: { jobId: string; index: number } }`
  - `type PickedMedia = { uploadId?: string; url: string; mimeType: string; name: string; source: MediaSource }` (`uploadId` is missing only for preset items, which the caller uploads)
  - `fileFromUrl(url: string, name: string, signal?: AbortSignal): Promise<File>` and `uploadFromUrl(url: string, name: string, signal?: AbortSignal): Promise<string>` (upload id), in `lib/media-library/files.ts` (+ `files.test.ts`)
  - `type LibraryQuery = { range: "recent" | "all"; order: "desc" | "asc"; cursor?: string }`, `RECENT_DAYS = 30`, `sinceFor(range, now: Date): string | undefined`
  - `type LibraryPage = { items: LibraryItem[]; nextCursor: string | null }`
  - `listUploadItems(api, q): Promise<LibraryPage>`, `listGenerationItems(api, q, p?: { projectType?: "ai-influencer"; names?: ReadonlyMap<string, string> }): Promise<LibraryPage>` (`GET /v1/jobs?kind=image…`)
  - `itemsFromJobs(jobs: JobView[], source: MediaSource, names?: ReadonlyMap<string, string>): LibraryItem[]` (completed jobs only, one item per image output; name = the project's title from `names`, else "Generated image")
  - `pickItem(item: LibraryItem, upload?: typeof uploadFromUrl): Promise<PickedMedia>` (an output is downloaded and uploaded as the user's file with `uploadFromUrl`; an upload is returned as it is)
  - `MediaLibrary(props: { open: boolean; title?: string; extraTabs?: { id: string; label: string; load: (q: LibraryQuery) => Promise<LibraryPage> }[]; onPick: (m: PickedMedia) => void; onClose: () => void })`
- Modal: tabs Uploads · AI Influencer · Generations, then `extraTabs`; Recent / All; Sort by (Newest first, Oldest first); a grid with Load more; the Uploads tab starts with an "Upload media" tile (file picker → `imageFileError` → `uploadImage` → picked). Empty states: "No uploads yet." (with the tile), "No influencers yet." with a link to `/influencer`, "No generated images yet." with a link to `/image`. A failed load shows "Couldn't load your media." with Retry. Picking closes the modal.
- AI influencer: "Upload your photo" and "Add style reference" open the library. A picked photo is attached with its upload id (`attachLibraryPhoto({ uploadId, url })`), so Generate doesn't upload it again; a picked style goes to the name step and is saved as `influencer-style` with that upload id. The rest of the page is unchanged.

- [ ] **Step 1: Write the failing tests** in `api.test.ts`: `itemsFromJobs` skips running jobs and video outputs, makes one item per output, and names items from the map; `sinceFor("recent", new Date("2026-11-27T00:00:00Z"))` is `"2026-10-28T00:00:00.000Z"` and `sinceFor("all", …)` is `undefined`; `pickItem` for an output calls the given `upload` with the item's url and name and returns that id; for an upload it returns its own id without calling it. In `files.test.ts`: `fileFromUrl` with a stubbed `fetch` returns a `File` with the response's type, falls back to `image/jpeg` when the type is empty, and throws on 404.
- [ ] **Step 2: Run** `npx vitest run src/lib/media-library`. Expected: FAIL.
- [ ] **Step 3: Implement** the lib (`api.ts`, `files.ts`), the modal and the influencer changes.
- [ ] **Step 4: Run** tsc, eslint, `npx vitest run`. Expected: clean, PASS.
- [ ] **Step 5: Check in the browser** on `/influencer`: "Upload your photo" opens the library; pick from Uploads, from Generations, and a new file via the tile; Recent/All and Sort by change the grid; "Add style reference" picks a style through the library.
- [ ] **Step 6: Commit** `feat: shared media library, used by the AI influencer`.

### Task 15: Product and avatar slots

**Files:**
- Create: `components/marketing/Composer/{index.tsx,ProductSlot.tsx,ProductPicker.tsx,ProductDialog.tsx,AvatarSlot.tsx,AvatarPicker.tsx,AvatarDialog.tsx,main.module.css}`, `frontend/src/lib/marketing/assets.ts`, `assets.test.ts`
- Consumes from Task 14: `uploadFromUrl` (`lib/media-library/files.ts`).
- Modify: `MarketingContext`, `MarketingWorkspace` (render `Composer`)

**Interfaces:**
- Consumes: `importProduct`, `listMarketing`/`createMarketing`/`updateMarketing`/`deleteMarketing`, `productFromView`, `avatarFromView` (Task 11); `MediaLibrary`, `PickedMedia`, `LibraryPage` (Task 14); `presetAvatars` (Task 9).
- Produces: in `assets.ts`, `referenceCap(model: PublicModel, hasAvatar: boolean): number` (the model's `reference_images.maxItems` minus product and avatar, never below 0); context actions `pickProduct`, `importProductLink(url)`, `uploadProduct(file, name, description)`, `editProduct`, `removeProduct`, `pickAvatar(source, item)`, `createAvatar(file, name, description)`, `removeAvatar`, `addReference(media: PickedMedia)`, `removeReference(index)`.
- Reference photos: thumbnails show their `@ImageN` label and a remove button; past `referenceCap` the extra photos are refused with "This model takes up to N photos." (N = the cap); choosing an avatar that would push the total over the cap drops the newest references with the same message.
- Product picker: My products (list, rename/edit, delete with Undo), "Paste a product link" (the slot shows "Loading product…" while importing; 422 shows "Couldn't load this product. Upload a photo instead." next to "Choose a photo"), "Choose a photo" → `MediaLibrary` → `ProductDialog` (name ≤ 120 prefilled from the file or item name, description ≤ 800) → saved as `marketing-product`.
- Avatar slot: `MediaLibrary` with `extraTabs` "My avatars" (saved `marketing-avatar`s) and "Presets" (`presetAvatars`). An AI Influencer pick goes straight into the slot (`source: "influencer"`, the influencer's name); an Uploads or Generations pick opens `AvatarDialog` (name, description) and is saved as `marketing-avatar`; a preset is uploaded with `uploadFromUrl` when chosen; the template's character at Generate if still in the slot. A failure shows "Couldn't use this avatar. Upload one instead." and clears the slot.
- References: the "+" opens `MediaLibrary`; each pick is added as a reference.
- Sample mode: `importProductLink` returns `sampleProduct(url)` after a short wait; created products and avatars stay in state only.

- [ ] **Step 1: Write the failing test** `assets.test.ts`: `referenceCap(seedance, true)` → 2, `referenceCap(seedance, false)` → 3, a model with `maxItems: 1` and an avatar → 0.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing/assets.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `assets.ts` and the components and actions.
- [ ] **Step 4: Run** tsc, eslint, vitest. Expected: clean, PASS.
- [ ] **Step 5: Check in the browser** with `?sample=1`: paste a link → product appears; choose a product photo from the library and name it; pick an influencer avatar, a preset, and an upload (Create avatar dialog); add references up to the cap and one more (refused with the message); remove them.
- [ ] **Step 6: Commit** `feat(marketing): product and avatar slots`.

### Task 16: Format, Hook and Setting pickers, and your own hooks and settings

**Files:**
- Create: `components/marketing/Composer/{PresetPicker.tsx,PresetEditor.tsx}`, `frontend/src/lib/marketing/presets.ts`, `presets.test.ts`
- Modify: `MarketingContext`, `Composer/index.tsx`

**Interfaces:**
- Consumes: `adFormats`, `adHooks`, `adSettings`, tabs (Task 9); `presetFromView`, `createMarketing`, `updateMarketing`, `deleteMarketing` (Task 11); `changeFormat` (Task 12).
- Produces: `filterPresets<T extends { title: string; description: string; prompt: string; category: string }>(list: readonly T[], tab: string, query: string): T[]` (tab `"All"` keeps all; query matches title, description or prompt, case-insensitive); `copyTitle(title: string, taken: readonly string[]): string` ("X copy", then "X copy 2", …, cut to 80); context actions `selectFormat`, `selectHook`, `selectSetting`, `saveMyPreset(kind, preset)`, `updateMyPreset`, `deleteMyPreset`.
- Pickers: Format (tabs, no search), Hook and Setting (tabs incl. "Mine" first, search); click the selected item again to clear. `PresetEditor`: title ≤ 80, description ≤ 300, prompt ≤ 2000; for a built-in → "Save as my hook/setting"; for mine → "Save changes" and "Delete" (with Undo); "New hook/setting" opens it blank.

- [ ] **Step 1: Write the failing tests**: `filterPresets` by tab and query (a word only in the prompt matches); `copyTitle("Interview", [])` → "Interview copy", with "Interview copy" taken → "Interview copy 2"; an 80-character title stays ≤ 80.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing/presets.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `presets.ts`, the pickers and actions.
- [ ] **Step 4: Run** tsc, eslint, vitest. Expected: clean, PASS.
- [ ] **Step 5: Check in the browser**: pick a hook, edit and save as mine (appears under Mine), rename, delete and undo.
- [ ] **Step 6: Commit** `feat(marketing): format, hook and setting pickers`.

### Task 17: Prompt box, model and settings, adapt, Review prompt and Generate

**Files:**
- Create: `components/marketing/Composer/{PromptBox.tsx,ModelMenu.tsx,SettingsMenu.tsx,ReviewDialog.tsx,GenerateButton.tsx}`, `components/marketing/useAdEstimate.ts`
- Modify: `MarketingContext`, `Composer/index.tsx`

**Interfaces:**
- Consumes: `imageTokenAssignments`, `retokenizePrompt`, `buildBrief` (Task 10); `writeAdPrompt`, `adaptAdPrompt`, `createMarketing`, `adJobInput`, `adEstimateBody`, `promptLimit`, `referenceVideoModels`, samples (Task 11); `needsAdapt`, `generateBlocker`, `adData` (Task 12); `uploadFromUrl` (Task 14); job creation like `createInfluencerJob` (`POST /v1/jobs/:plugin/:operation` with `projectId` and an idempotency key).
- Produces: context `generate(reviewedPrompt?: string)`, `reviewPrompt(): Promise<string>`, `adaptNow()`, flags `adapting`, `writing`.
- Prompt box: textarea (the user's notes); chips for attached photos insert their token at the caret; tokens re-numbered with `retokenizePrompt` whenever product, avatar or references change; a counter when within 100 of the 5000-character notes limit.
- Adapt: when `needsAdapt` turns true, call `adaptAdPrompt` after 600 ms (a newer trigger aborts the older call); set `userPrompt` and `lastAdapted` from the reply; "Adapt to my product" button runs it at once.
- Generate: blocked by `generateBlocker`; brief = `buildBrief`; prompt = reviewed text or `writeAdPrompt({ mode: "advertisement", brief, duration, charactersLimit: promptLimit(model), productUploadId, avatarUploadId, referenceUploadIds, templateVideoUrl: galleryVideoUrl(template) })`; create a `marketing-ad` project (title `${product.name} · ${format?.title ?? "Ad"}`, data `adData`); create the job with `adJobInput`; switch to My ads with the new pending card. Price on the button from `useAdEstimate` (as `useVideoEstimate`).
- Review dialog: writes the prompt, shows it editable with `length/limit`, Cancel aborts, Generate passes the edited text; over the limit disables Generate.
- Errors: 429 → "Too many requests. Try again in a few minutes."; 503 → "Ad prompts aren't available right now."; 502 → "Couldn't write the ad prompt. Try again." with Retry; 402 → the existing out-of-credits notice used by the video studio.
- Sample mode: no calls; `reviewPrompt` returns the brief; Generate adds a sample ad that finishes after `SAMPLE_RENDER_MS` with `sampleAdVideoUrl`.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Run** tsc, eslint, `npx vitest run`. Expected: clean, PASS.
- [ ] **Step 3: Check in the browser** with `?sample=1`: apply a template with a product set (adapt runs), edit the prompt (adapt stops), Review prompt shows the editable text and counter, switch to Kling O3 Reference (limit shown 2300), Generate shows a pending card; the network panel shows no `/v1/marketing` or `/v1/jobs` requests.
- [ ] **Step 4: Commit** `feat(marketing): prompt, review and generate`.

### Task 17b: Higgsfield-style redesign (user request, 2026-11-29)

**Files:**
- Modify: `components/marketing/MarketingWorkspace/*`, `components/marketing/Composer/*`, `components/marketing/TemplatesView/*`, `components/layout/SiteChrome/index.tsx` (if the page stops being full-height)
- Create: `components/marketing/Hero/` (wraps a generalised `ai-influencer/ExploreView/HeroFan`), `components/marketing/StyleModal/` (Style/Hook/Setting), `components/marketing/RecreateModal/`, `frontend/src/lib/marketing/heroSamples.ts` (+ test)

**Interfaces:**
- Consumes: every context action from Tasks 13–17 (no behaviour changes); `groupGallery`, `galleryVideoUrl`, `galleryTemplates`; `MediaLibrary`.
- Produces: `heroSamples(templates): GalleryTemplate[]` (5 templates, one per category in the order UGC, TikTok, Commercial, UGC, TikTok — first variant of different families; tested); `RecreateModal({ template, onClose })` (applies the template + product/avatar + edit text and calls `generate()`); `StyleModal({ kind: "format" | "hook" | "setting", open, onClose })`.
- Spec: the design addendum "Higgsfield-style design" **and** its sub-section "Higgsfield is the inspiration; Pixel Magic's design system keeps it consistent" (which wins where they differ: Higgsfield-inspired layout, no sidebar, composer in the hero that docks at the bottom when scrolled away, our components/tokens/type). References: session scratchpad `higgsfield/01…08` (Higgsfield), `10-pm-image-studio.jpg`, `11-pm-influencer.jpg` (ours), `00-current-pixel-magic.png` (previous design).

- [ ] **Step 1: Write the failing test** `heroSamples.test.ts`: returns 5 templates, category order UGC, TikTok, Commercial, UGC, TikTok, no two from the same family.
- [ ] **Step 2: Implement** the layout (view tabs, hero with fanned previews and headline, the composer card under it that docks at the bottom when scrolled away, PRODUCT/AVATAR tiles, explore masonry, Recreate modal, Style modal) reusing the existing actions; keep sample mode working; don't change the Image studio's or influencer's behaviour.
- [ ] **Step 3: Run** tsc, eslint, `npx vitest run`. Expected: clean, PASS.
- [ ] **Step 4: Controller browser check** at 1485×812 and 390 px wide (sample mode), screenshots saved for Task 17c.
- [ ] **Step 5: Commit** `feat(marketing): higgsfield-style studio layout`.

### Task 17c: Design verification (QA + frontend designer)

- [ ] **Step 1:** The controller captures our page (home top, explore masonry, Recreate modal, Choose style modal, product picker, My ads empty, floating composer, phone width) at the same sizes as the references.
- [ ] **Step 2:** Dispatch, in parallel, a QA agent (flows, states, keyboard, errors, sample mode, regressions against Tasks 13–17) and a frontend-designer agent (layout, proportions, hierarchy, spacing, typography, colour against the Higgsfield references and the previous design). Each returns ranked findings with screenshot evidence.
- [ ] **Step 3:** One fix wave for Critical/Important findings (resume the Task 17b implementer), then the controller re-captures and the two agents re-check once. Minor findings go to the ledger.

### Task 18: My ads

**Files:**
- Create: `components/marketing/AdsView/{index.tsx,AdCard.tsx,AdDetails.tsx,main.module.css}`, `frontend/src/lib/marketing/ads.ts`, `ads.test.ts`
- Modify: `MarketingContext`

**Interfaces:**
- Consumes: `listMarketing("marketing-ad")`, `adFromView`, `deleteMarketing` (Task 11); `listProjectJobs` (`lib/ai-influencer/projects.ts`); `GenerationLoader` (`ui/GenerationLoader`); `cssAspectRatio` (`helpers/studio.ts`); `downloadFile` (`lib/download.ts`); `composerFromAd` (Task 12).
- Produces: `type AdCard = { projectId: string; title: string; status: "running" | "done" | "failed"; aspectRatio: string; videoUrl?: string; error?: string; ad: SavedAd; job?: JobView }`; `adCards(ads: SavedAd[], jobs: ReadonlyMap<string, JobView>): AdCard[]` (newest first; `queued`/`submitting`/`running` jobs → `running`; completed → `done` with `outputs[0].url`; failed or no job → `failed` with the job's error message or "This ad didn't start. Try again."); context `ads`, `loadMoreAds`, `reuseAd(card)`, `deleteAd(card)`, `retryAd(card)`.
- Loading: list ads (20 a page, Load more), then each ad's jobs with `listProjectJobs` in parallel; poll running jobs every 4 s with `GET /v1/jobs/:id` until done.
- Design (Task 17b addendum): reached from the studio sidebar "My ads"; "‹ My ads" header with the count; masonry-like grid of ad tiles in their aspect ratio; empty state "Nothing here yet" / "Your ads appear here" with "Browse templates"; the composer card docked at the bottom of the view; replace the minimal ads list Task 17 added in MarketingWorkspace.
- Card: running → `GenerationLoader` in a frame of the ad's aspect ratio with "Creating your ad…"; done → video plays on hover, menu: Download, Reuse input, Details, Delete (removes the project; Undo recreates nothing, so Undo is a 5 s delay before the delete call); failed → reason, Retry (same inputs as a new ad), Reuse input. Next steps on the newest done ad: Generate again, Reuse input, Download, New ad. "Sample" badge on sample ads.

- [ ] **Step 1: Write the failing tests**: **a `running` job → a `running` card with the ad's `aspectRatio`** (Review Focus); completed → `videoUrl`; failed → its message; an ad with no job → `failed` with "This ad didn't start. Try again."; order newest first.
- [ ] **Step 2: Run** `npx vitest run src/lib/marketing/ads.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `ads.ts`, the view and context actions.
- [ ] **Step 4: Run** tsc, eslint, vitest. Expected: clean, PASS.
- [ ] **Step 5: Check in the browser** with `?sample=1`: pending card, then the sample video; Details shows the user's prompt and settings; Reuse input refills the composer; Delete and Undo.
- [ ] **Step 6: Commit** `feat(marketing): my ads`.

### Task 19: "Make an ad" from the AI influencer

**Files:**
- Modify: `frontend/src/lib/handoff/image.ts` (+ test), `frontend/src/components/ai-influencer/ResultView/ResultToolbar.tsx`, `MarketingContext`

**Interfaces:**
- Consumes: `sendImage`, `peekImage`, `clearImage`, `imageFile` (existing); `uploadFromUrl` (Task 14).
- Produces: `HandoffTarget` gains `"marketing"`, `handoffPaths.marketing = "/marketing"`; the influencer result toolbar gets "Make an ad" (sends the shown portrait); the marketing page on load takes a waiting `"marketing"` handoff as the avatar (`source: "influencer"`, name = the influencer's title), then clears it.

- [ ] **Step 1: Write the failing test** in the handoff test file: `peekImage("marketing")` returns a handoff sent with `target: "marketing"` and ignores one sent to `"video"`.
- [ ] **Step 2: Run** `npx vitest run src/lib/handoff`. Expected: FAIL (type/target missing).
- [ ] **Step 3: Implement** the target, the button and the pickup.
- [ ] **Step 4: Run** tsc, eslint, vitest. Expected: clean, PASS.
- [ ] **Step 5: Check in the browser**: on `/influencer` (sample portrait) "Make an ad" opens `/marketing?sample=1` with that portrait in the avatar slot.
- [ ] **Step 6: Commit** `feat(marketing): make an ad from an influencer`.

### Task 20: Whole-flow check

**Files:** none new (fixes only, if the check finds any).

- [ ] **Step 1: Run** `cd backend && npx vitest run && npm run lint && npx tsc --noEmit`, then `cd ../frontend && npx vitest run && npx eslint src && npx tsc --noEmit 2>&1 | grep -v "^.next/"`. Expected: all PASS, clean.
- [ ] **Step 2: Browser, sample mode, 1280×720**: the page fits one screen; template → product link → avatar → hook (mine) → setting → Review prompt → Generate → My ads card → refresh keeps the running card → Download, Reuse input, Delete/Undo; phone width (390 px): canvas first, composer sticky.
- [ ] **Step 3: Commit** any fixes `fix(marketing): whole-flow check`.
