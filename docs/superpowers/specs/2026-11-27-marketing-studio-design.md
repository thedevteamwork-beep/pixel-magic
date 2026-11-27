# Marketing Studio: video ads from a product photo

## Why

Pixel Magic should have a Marketing Studio like Higgsfield's: pick a ready-made ad, drop in your product, optionally
swap the presenter, hook or setting, and get a short video ad. Pixelbin (same company) already has one, and Pixel
Magic's backend is built much like Pixelbin's, so Pixelbin's code is the reference wherever Higgsfield's behaviour is
unclear. Its templates and examples are the stand-in set for now; they will be replaced later.

## Goals

- A new studio at `/marketing` ("Marketing" in the header) that makes **video ads only**.
- Template-first, like Higgsfield: a full-width gallery of ad templates; picking one fills the composer.
- A product is required, either a photo the user uploads or a **product link** the user pastes; a presenter (avatar),
  extra reference photos, a format, a hook and a setting are optional.
- Before the video model runs, Gemini writes the final video prompt from the brief and the photos (Pixelbin's
  `prompt/advertisement`), and rewrites a template's prompt for the user's own product (`prompt/adapt`).
- Products, avatars and the user's **own hooks and settings** are saved for reuse. The user's AI influencers can be used
  as avatars.
- Every ad made is kept in "My ads", survives a refresh, and can be downloaded, reused or deleted.
- A **shared media library** (Uploads, AI Influencer, Generations) to pick photos from, used by this studio's product,
  avatar and reference slots and by the AI influencer's face photo and style reference.

## Non-goals

- No image ads (product shots, posters, marketplace images). Higgsfield's image categories come later, if at all.
- No AI avatar generation inside this studio. "Create avatar" is an upload with a name and description; anyone who
  wants an AI presenter makes one in the AI influencer studio and picks it under "My influencers".
- A product link brings in one product (main photo, name, description). Logo and brand colours are not imported.
- No video editor, captions or multi-scene timeline (Pixelbin's Pixora agent mode is not ported).
- Nothing is downloaded from higgsfield.ai; Pixelbin's own templates and media are used.

## Anti-goals

- A studio where users must write long prompts to get a usable ad. The template plus a product photo must be enough.
- A dead end: every state shows a next step (see CLAUDE.md principle 1).

## Constraints

- Backend: Express + Knex + Zod v4 in Pixelbin/jiraiya style (`strictObject`, plain checks). Frontend: Next.js 16,
  React 19, CSS modules. Follow `frontend/AGENTS.md` and `backend/AGENTS.md`.
- Video goes through the existing job system (`createJob`, credits reserved, fal webhook, `GET /v1/jobs`).
- Jobs take **upload ids** for image fields, not URLs. Any image that is not the user's own upload (a template's sample
  character, a preset avatar, an AI influencer portrait) is downloaded by the frontend and uploaded as the user's own
  file before use. This is the existing studio-to-studio handoff pattern (image studio "Animate").
- Reference-to-video models available today: `seedance25_generate` (up to 4 reference images, prompt ≤ 5000) and
  `klingO3Ref_generate` (up to 4, prompt ≤ 2500). Both read `@Image1`, `@Image2`… in the prompt.
- Layout: the user chose Higgsfield's layout (option B below), an exception to the CLAUDE.md studio pattern like the
  Image studio. CLAUDE.md's other rules still apply: one viewport tall, primary action always visible, plain words.

## Approaches (picked: 1)

1. **Picked. The prompt step is its own instant backend call; the video is a normal job.** A new route sends the brief
   and photos to Gemini and returns the written prompt in seconds; the frontend then creates a video job with it. Keeps
   Pixelbin's optional "Review prompt" step and needs no change to the job system (whose jobs end in files, not text).
2. **One backend call does everything** (choices in, video job out). Less frontend code and hidden prompts, but no
   review step, and it departs from Pixelbin's split. Rejected.
3. **No text model**: the template prompt with the product name filled in goes straight to the video model. Cheapest,
   but nothing looks at the product photo, so ads are generic. Rejected.

Text model: Gemini (`gemini-3.1-flash-lite`, the model Pixelbin's instructions were tuned on), configurable by env,
reached with a **Gemini API key** (decided by the user).

## Decisions

### 1. The page (layout B)

```
┌ header ─────────────────────────────────────────────────────────────┐
│ Marketing Studio · Turn any product into a video ad                 │
│ [Templates] [My ads 3]          All · UGC · TikTok · Commercial     │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                                 │
│ │ ▶ 1 2 3│ │ ▶ 1 2 3│ │ ▶ 1 2 3│ │ ▶ 1 2 3│   template families (scrolls)  │
│ └──────┘ └──────┘ └──────┘ └──────┘                                 │
├─────────────────────────────────────────────────────────────────────┤
│ [+Product] [+Avatar] [+Ref]  Describe your ad (optional)…            │
│ [Format ▾] [Hook ▾] [Setting ▾]  [Seedance 2.5 ▾] [⚙ 8s · 9:16]     │
│                                   [✎ Review prompt] [Generate · N cr]│
└─────────────────────────────────────────────────────────────────────┘
```

- Two tabs on the canvas: **Templates** and **My ads** (with a count). The composer bar is pinned to the bottom of the
  viewport and never scrolls away; the canvas above scrolls.
- After the first Generate the canvas switches to My ads, where the new ad's loader sits first.
- Phones: the canvas first, the composer sticky at the bottom; pickers open as sheets.

### 2. Templates (stand-in set, ported from Pixelbin)

All are constants in one frontend file (`components/marketing/templates.ts` or similar), so replacing them later is
one file. Ported from `hinata/src/pages/Studio/MarketingStudio/constants.js` (AzureRepo copy):

- **Gallery templates**: 75, as 25 families × 3 variants, in categories UGC, TikTok and Commercial. A family card shows
  its 3 variants as muted looping previews that play while in view; clicking a variant applies it.
- **Format** (39), **Hook** (20, Stunt/Subtle) and **Setting** (20, Realistic/Unrealistic) pickers, with tabs and
  search (hook and setting), click again to clear.
- Preview videos and sample images stay on Pixelbin's CDN
  (`https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/…` and
  `…/_ugc_studio/…`), linked as Pixelbin does.
- **Applying a template** sets: the prompt box to the variant's recipe, Format to the family's format, duration 8s,
  and the avatar to the template's sample character (shown as "Template avatar", swappable). The product slot stays
  as it was; Generate needs the user's own product.
- **Your own hooks and settings** (Pixelbin's "Save as new hook/setting", extended): in the Hook or Setting picker the
  user opens any hook or setting, edits its prompt and chooses "Save as my hook" / "Save as my setting" (title
  defaults to "<name> copy"), or starts a blank one. Saved as projects of new types `marketing-hook` and
  `marketing-setting`: `{ title ≤ 80, description ≤ 300, prompt ≤ 2000, sourceTitle? }`. They are listed first, under
  a "Mine" tab, and can be renamed, edited and deleted (with Undo). Choosing one sends its own prompt in the brief's
  `SELECTED HOOK` / `SELECTED SETTING` section, as Pixelbin does.

### 2a. Shared media library

One modal, `components/media-library/`, opened from any photo slot (the look of the reference screenshot: tabs across
the top, a grid, a close button):

- **Tabs**: **Uploads** (the user's past image uploads, with an "Upload media" tile first that opens the file picker),
  **AI Influencer** (the user's influencer portraits, named after the influencer), **Generations** (every image the
  user has generated). A caller may add tabs of its own (the avatar slot adds "My avatars" and "Presets").
- Inside each tab: **Recent** (the last 30 days) / **All**, and **Sort by** Newest first / Oldest first; Load more at
  the end of the grid.
- Picking returns `{ uploadId, url, mimeType, name, source }`. A portrait or generation is downloaded by the browser
  and uploaded as the user's file (the existing handoff pattern). *(A server-side copy, `POST /v1/uploads/from-output`,
  is left for later, by the user's decision.)*
- Backend:
  - `GET /v1/uploads` `?limit=&cursor=&order=desc|asc&since=` lists the signed-in user's own image uploads (by their
    user id), newest first by default, with signed links. Uploads the browser finished but no job has used yet (still
    `pending`) are checked in storage and listed when the file is there.
  - `GET /v1/jobs` gains `order`, `since` and `projectType` (only jobs in projects of that type, for the AI
    Influencer tab).
- **AI influencer**: "Upload your photo" and "Add style reference" open the library instead of the file picker.
  Everything else on that page stays as it is.
- Later, not now: the Image studio's references and the Video studio's start frame.

### 3. The composer

- **Product** (`@Image1`, required): pick from "My products" or add a new one, two ways:
  - **Paste a product link** (see 3a). The user only pastes; the product appears in the slot when it has loaded.
  - **Choose a photo** from the media library (2a; uploading a new one is its "Upload media" tile), then name
    (≤ 120 characters, prefilled from the file name) and description (≤ 800).

  Saved as a project of a new type `marketing-product`: `{ name, description, uploadId, sourceUrl? }`, the upload
  checked and returned signed like `influencer-style`. Rename, edit the description and delete from the picker
  (delete with Undo).
- **Avatar** (`@Image2`, optional): the media library (2a) with two extra tabs, **My avatars** and **Presets**
  (Pixelbin's 7: Zara, Clare, Zane, Hana, Lena, Erik, Nova). An influencer portrait goes in with the influencer's name.
  A photo from Uploads or Generations opens **Create avatar** (name and description) and is saved as
  `marketing-avatar`: `{ name, description, uploadId }`. The applied template's character is the fourth source.
  Presets and the template's character are uploaded as the user's file when chosen (template: at Generate, if still
  in the slot).
- **Reference photos** (optional, chosen from the media library): `@Image3`… (or from `@Image2` when there is no
  avatar). The cap is the model's
  reference limit minus product and avatar; extra photos are refused with a message.
- **Prompt box**: the user's own notes (optional), a plain textarea. Small chips for the attached photos insert their
  token on click. Tokens are renumbered when photos are added or removed so each still points at the same photo
  (Pixelbin's `retokenizeMarketingPrompt`).
- **Model** picker: the reference-to-video models from `GET /v1/models` (category `reference-to-video`), Seedance 2.5
  first. **Settings** popover: duration, aspect ratio (default 9:16), resolution, audio, each from the model's schema.
- **Generate · N credits**: price from the existing `POST /v1/credits/estimate`. Disabled with a stated reason while
  there is no product, while a prompt is being written or adapted, or while the prompt is over the limit.
- **Review prompt** (secondary): writes the prompt and shows it in a dialog, editable, with a `length/limit` counter,
  Cancel and Generate. Generating from the dialog uses the edited text and skips a second write.

### 3a. Product from a link

- `POST /v1/marketing/products/import` `{ url }` (signed in). The frontend sends only the link; the backend loads the
  page, reads the product's name, description and main photo from the page's own product data (JSON-LD `Product`,
  then Open Graph / Twitter tags, then `<title>` and meta description), downloads the photo into the user's storage
  as an upload, saves the `marketing-product` project with `sourceUrl`, and returns the project view.
- The frontend shows the product slot as "Loading product…" while this runs, then the product with its name. The user
  can edit the name and description afterwards, but does not have to.
- Safety: only `http`/`https` on ports 80 and 443; the host's addresses are resolved and private, loopback,
  link-local and metadata ranges (for example `169.254.169.254`) are refused, also after each redirect (at most 5);
  page and photo size and time are capped; the photo must be an image type the uploads accept.
- When the page can't be read or has no product photo (some shops block automated reads), the answer is a plain 422,
  shown as "Couldn't load this product. Upload a photo instead.", with the upload option right there.
- Limited per user, like prompt writing.

### 4. The brief (frontend), ported from Pixelbin

`promptBuilder.service.js` `buildFinalPrompt` and `imageToken.utils.js` are ported as they are: the sections
`ADVERTISEMENT PROMPT INPUT`, `SELECTED GALLERY TEMPLATE`, `SELECTED AD FORMAT`, `SELECTED HOOK`, `SELECTED SETTING`,
`PRODUCT DETAILS`, `AVATAR DETAILS`, `IMAGE REFERENCES`, `USER INTENT`, `FINAL OUTPUT DIRECTIVE`, in that order, with
the same directives (`PRODUCT_ACTION_DIRECTIVE` and the no-product variant). The backend reads these headings, so their
wording must stay exactly as Pixelbin's.

### 5. Prompt writing (backend)

`POST /v1/marketing/prompt` (signed in), body checked with a strict Zod object:

- `mode`: `"advertisement"` or `"adapt"`.
- advertisement: `brief` (≤ 30 000), `duration` (seconds as a string), `charactersLimit`, `productUploadId`,
  `avatarUploadId?`, `referenceUploadIds?` (≤ 4), `templateVideoUrl?`.
- adapt: `prompt` (the template recipe), `charactersLimit` (≤ 2000), `productUploadId?`, `productName?`,
  `productDescription?`, `avatarUploadId?`, `avatarName?`, `avatarDescription?`.
- Response: `{ prompt }`.

Behaviour, ported from jiraiya `predictionBackends/plugins/prompt/advertisement` and `…/adapt`:

- The instruction text (`utils.js` `getAdvertisementPrompt`, `getAdvertisementShorteningPrompt`, `getAdaptPrompt`) is
  ported verbatim to TypeScript.
- Media are sent inline with Pixelbin's labels: product `@Image1`, avatar `@Image2`, references from `@Image3` (or
  `@Image2` without an avatar), the template video as "Reference video 1".
- Uploads must be the user's own and in storage (as for jobs). `templateVideoUrl` is accepted only under the Pixelbin
  template CDN prefix above; anything else is rejected (the server never fetches arbitrary links).
- Same Gemini settings as Pixelbin: text only, thinking level medium. If the text is over `charactersLimit`, one
  shortening call; still over, an error. The frontend sends the model's prompt `maxLength` − 200.
- Errors in plain words with the same codes style as the rest of the API (for example a 502 "Couldn't write the ad
  prompt. Try again."). No credits are charged for this call; it is limited per user (see "Left to the builder").

### 6. Adapting a template to the user's product

As Pixelbin: when a template is applied and the user then sets their own product or avatar while the prompt box still
holds the template's recipe (or the last adapted text), the prompt is adapted automatically after a short pause; any
hand edit stops automatic adapting. Because the user's product stays in the slot when a template is applied (Pixelbin
loads the template's demo product instead), applying a template **while a product is already chosen adapts right
away** (one call per click; a newer click cancels the older call), so the prompt never describes the demo product.
*(Builder's call.)* Switching back to the template's own avatar restores the recipe without a call. An
"Adapt to my product" button runs it on demand. While adapting, the prompt box shows it is busy and Generate waits.

### 7. Generate and My ads

- **One ad = one Generate = one `marketing-ad` project with one job.** The project is created when Generate is
  pressed and never overwritten, so each card's Details and Reuse input are its own: `{ templateKey?, format?, hook?,
  setting?, productProjectId, avatar?: { source, uploadId, name }, referenceUploadIds?, userPrompt, model, duration,
  aspectRatio, resolution, audio }`. The written prompt that was sent is in the job's input. "Generate again" and
  Reuse input make a new ad. My ads lists `marketing-ad` projects; its count is the number of ads. *(Builder's call:
  per-take details would otherwise need new per-job storage.)*
- Generate: write the prompt (unless reviewed), then create one job on the chosen model with
  `reference_images = [product, avatar?, ...references]` and the written prompt. One video per Generate; several can
  run at once.
- **My ads**: newest first; a running ad shows `GenerationLoader` in a frame of its aspect ratio with "Creating your
  ad…" and stays after a refresh or navigation (found from the user's running jobs, as the influencer page does).
  A finished ad plays on hover and has Download, Reuse input (restores the composer), Details (the user's prompt, the
  written prompt, the settings) and Delete (with Undo). Delete removes the ad's project, so it leaves My ads for good;
  the video itself stays in Creations and the Video studio's history, like any other video (jobs can't be deleted
  today). *(Builder's call.)* A failed ad shows the reason, Retry and Reuse input.
- Next steps after a result: Generate again, Reuse input, Download, New ad.

### 8. Entry from AI influencer

The influencer result gets a "Make an ad" action that opens `/marketing` with that portrait as the avatar (carried
like the image studio's Animate handoff).

### 9. Gemini access and release

- The backend calls Gemini with an API key: `GEMINI_API_KEY` (secret, never logged) and `MARKETING_PROMPT_MODEL`
  (default `gemini-3.1-flash-lite`) in `config.ts`. Without a key, `POST /v1/marketing/prompt` answers 503 with a
  plain message, and the rest of the API starts normally. The key is added to Secret Manager next to the fal key by
  whoever has access to the Google Cloud project; the plan only documents the step.
- The studio **ships generating real ads**. **Sample mode is for testing**: `/marketing?sample=1` shows sample ads
  (labelled "Sample") after a short wait, with no Gemini call, no job, no credits and nothing saved. It works on any
  deployment so the design can be checked on staging. *(Builder's call: not limited to development.)*
- "My influencers" lists the user's real saved influencers; while there are none it says so and links to the
  influencer studio.
- The backend must be deployed before the frontend (new route and project types).

## Tests

- Backend: media library endpoints (uploads list skips other users' and video rows; a pending upload with its file is
  listed and one without is not; `order`/`since`; jobs `projectType` filter); link import (JSON-LD, Open Graph and title fallbacks; refused addresses and redirects; no product photo →
  422), with the network faked; request validation (strict body, mode-specific fields, upload ownership, CDN prefix rule); media labels per
  input combination; the shortening retry and the over-limit error; `marketing-product`, `marketing-avatar`,
  `marketing-hook`, `marketing-setting` and `marketing-ad` data accept their fields and reject unknown ones. Gemini is faked in tests.
- Frontend: the brief's sections and order for each input combination; token numbering and renumbering; applying a
  template (prompt, format, duration, avatar); adapt triggers and stops; job input built from the composer.
- In the browser: apply a template, add a product, Review prompt, Generate, refresh during a running ad. A
  development-only sample mode (`/marketing?sample=1`, like the video studio's) shows sample ads without Gemini or
  credits, so the design can be checked before the backend is deployed. In sample mode a pasted link returns a sample
  product, and new avatars, products, hooks and settings live only on the page (nothing is saved).

## Left to the builder

- File and component layout, the exact look of cards, pickers and the composer, and wording polish.
- The per-user limit for prompt writing (for example a count per hour) and how it is stored.
- The adapt pause length (Pixelbin uses 600 ms) and how "My influencers" lists portraits.
- Whether the brief builder lives in `lib/marketing/` with tests next to it.
