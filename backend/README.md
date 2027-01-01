# Pixel Magic backend

TypeScript (Express 5, Knex, Postgres). One image, two modes: `MODE=api` (public API, port 8080) and `MODE=worker` (internal tasks, port 8081). Auth is Supabase JWT (JWKS); billing is Paddle.

## Run locally

```bash
nvm use                 # Node 22 (the machine default may be older)
cp .env.example .env
npm ci
npm run db:up           # local Postgres on port 54329
npm run migrate
npm run seed            # catalog: Free plan, placeholder plans and an add-on
npm run dev:api         # http://localhost:8080
PORT=8081 npm run dev:worker   # http://localhost:8081 (separate terminal)
```

`docker-compose.yml` uses `postgres:${POSTGRES_VERSION:-17}`. On a machine that already has another image, for example `postgres:14`, run `POSTGRES_VERSION=14 npm run db:up`.

`docker compose up -d --build` starts the db, api and worker with dummy Paddle/Supabase values. Compose waits until Postgres is healthy before the api runs migrations and starts, and before the worker starts; no need to start the db first. Check with `curl localhost:8080/_readyz` and `curl localhost:8081/_healthz`.

Grant credits manually: `npm run credits:grant -- <userId> <n> <days>`.

## Tests

```bash
npm run db:up
npm test                # vitest
npm run lint && npm run typecheck
```

Tests never touch the network (fal, BytePlus, Storage and the queue are faked). They use `TEST_DATABASE_URL` (default `postgres://postgres:postgres@localhost:54329/pixel_magic_test`). Each run drops and recreates that database and migrates it from scratch, so its name must end in `_test`. They never call Paddle; it is faked.

## Project layout

API routes live in `src/api/routes/`, one `*.routes.ts` file per area:

- `public/`: APIs anyone can call, no login (plans, add-ons, models, credit estimate).
- `panel/`: APIs for the logged-in app user (me, billing, uploads, jobs, projects). `panel/index.ts` applies the login guard once per area.
- `health.routes.ts` and `webhooks.routes.ts` stay at the top: they are not user APIs.

Route files only parse and validate; the logic is in `src/services/`.

## Endpoints

| Where  | Endpoint                                                   | Notes                                                                                                                                                                                                                                                                                                                                                                              |
| ------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| api    | `GET /_healthz`, `GET /_readyz`                            | liveness, readiness (checks DB)                                                                                                                                                                                                                                                                                                                                                    |
| api    | `GET /v1/plans`, `GET /v1/addons`                          | public catalog                                                                                                                                                                                                                                                                                                                                                                     |
| api    | `GET /v1/me`                                               | credits and subscription (auth)                                                                                                                                                                                                                                                                                                                                                    |
| api    | `POST /v1/billing/addons`                                  | buy an add-on, returns a checkout                                                                                                                                                                                                                                                                                                                                                  |
| api    | `GET /v1/billing/subscription/preview?plan=`               | preview a plan change                                                                                                                                                                                                                                                                                                                                                              |
| api    | `POST /v1/billing/subscription`                            | `{plan}`: checkout, schedule downgrade, or cancel (`free`)                                                                                                                                                                                                                                                                                                                         |
| api    | `DELETE /v1/billing/subscription/scheduled-change`         | revert a scheduled downgrade or cancel                                                                                                                                                                                                                                                                                                                                             |
| api    | `GET /v1/billing/invoices`                                 | paid invoices                                                                                                                                                                                                                                                                                                                                                                      |
| api    | `POST /v1/uploads`                                         | `{filename, mimeType, sizeBytes}`: signed upload URL (auth)                                                                                                                                                                                                                                                                                                                        |
| api    | `GET /v1/uploads`                                          | your image uploads, newest first: `limit` (1 to 50, default 24), `cursor`, `order`, `since`; returns `{items: [{uploadId, mimeType, url, expiresAt, createdAt}], nextCursor}` (auth)                                                                                                                                                                                               |
| api    | `GET /v1/models`                                           | model catalog with `credits: {min, max}` (public)                                                                                                                                                                                                                                                                                                                                  |
| api    | `POST /v1/credits/estimate`                                | price a job before creating it (public, see Credit pricing)                                                                                                                                                                                                                                                                                                                        |
| api    | `POST /v1/projects`                                        | `{type, title, data?}`: create a project (auth). Types: `ai-influencer` (`data: {traits, extra?, archetypeId?, aspectRatio?, photoUploadId?, styleId?}`; the face photo is checked like a style's image and returned as `upload`), and `influencer-style` (a saved style: `data: {uploadId}`, which must be your own upload whose file is in storage, else 422 `UPLOAD_NOT_READY`) |
| api    | `GET /v1/projects`                                         | list your projects, newest updated first, with `type`/`limit`/`cursor`, a signed `cover` (1 h), and for `influencer-style` the image as a signed `upload` (24 h) (auth)                                                                                                                                                                                                            |
| api    | `GET /v1/projects/:id`                                     | one project (auth)                                                                                                                                                                                                                                                                                                                                                                 |
| api    | `PATCH /v1/projects/:id`                                   | `{title?, data?}`: rename or replace `data` (auth)                                                                                                                                                                                                                                                                                                                                 |
| api    | `DELETE /v1/projects/:id`                                  | delete a project; its jobs stay, unlinked (auth)                                                                                                                                                                                                                                                                                                                                   |
| api    | `POST /v1/jobs/marketingPrompt/advertisement` and `/adapt` | A free text job: Gemini (Vertex) writes the video ad prompt from the brief and photos, shortened once if over the limit. Poll `GET /v1/jobs/:id`: the finished job has `text` (and a `text/plain` output). No credits; limited by `MARKETING_PROMPTS_PER_HOUR` (429 `RATE_LIMITED`). Left out of `GET /v1/jobs` unless `kind=text`                                                 |
| api    | `POST /v1/marketing/products/import`                       | `{url}`: loads a product page, reads its name, description and main photo, stores the photo as your upload and saves a `marketing-product` project; the project view (201) (auth; 429 `RATE_LIMITED`, 422 `PRODUCT_IMPORT_FAILED` with `meta.reason` `blocked_address`, `unreachable`, `not_a_page` or `no_photo`)                                                                 |
| api    | `POST /v1/jobs/:plugin/:operation`                         | `{input, projectId?}`: create a job; `Idempotency-Key` header required (auth)                                                                                                                                                                                                                                                                                                      |
| api    | `GET /v1/jobs`                                             | list your jobs, newest first (`order=asc` for oldest first), with `limit`/`cursor`, `?projectId=`, `?kind=`, `?projectType=` (for example `ai-influencer`) and `?since=` (ISO time) (auth)                                                                                                                                                                                         |
| api    | `GET /v1/jobs/:id`                                         | status, plus signed output URLs once completed (auth)                                                                                                                                                                                                                                                                                                                              |
| api    | `POST /webhooks/paddle`                                    | signed Paddle events                                                                                                                                                                                                                                                                                                                                                               |
| api    | `POST /webhooks/fal`                                       | signed fal events (`?jobId=` links a request, see below)                                                                                                                                                                                                                                                                                                                           |
| api    | `POST /webhooks/byteplus`                                  | BytePlus task callbacks (`?jobId=&token=`, token is an HMAC of the job id; see below)                                                                                                                                                                                                                                                                                              |
| worker | `GET /_healthz`, `GET /_readyz`                            |                                                                                                                                                                                                                                                                                                                                                                                    |
| worker | `POST /tasks/billing-sweep`                                | hourly sweep (see Cloud Scheduler)                                                                                                                                                                                                                                                                                                                                                 |
| worker | `POST /tasks/reconcile`                                    | recovers stuck jobs (every 5 minutes)                                                                                                                                                                                                                                                                                                                                              |
| worker | `POST /tasks/generate`, `POST /tasks/finalize`             | `{jobId}`; called by the task queue                                                                                                                                                                                                                                                                                                                                                |

A user needs an email to buy. Users without one get `422 VALIDATION_FAILED`.

## Environment

| Key                                         | Default               | Purpose                                                                                   |
| ------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------- |
| `MODE`                                      | required              | `api` or `worker`                                                                         |
| `PORT`                                      | 8080                  | HTTP port                                                                                 |
| `NODE_ENV`                                  | development           | `development`, `test` or `production`                                                     |
| `LOG_LEVEL`                                 | info                  | winston log level                                                                         |
| `DATABASE_URL`                              | required              | app connection string                                                                     |
| `DATABASE_MIGRATION_URL`                    | `DATABASE_URL`        | connection used by `npm run migrate`                                                      |
| `DB_POOL_MAX`                               | 5                     | max DB pool size                                                                          |
| `SUPABASE_URL`                              | required              | JWKS is read from `<url>/auth/v1/.well-known/jwks.json`                                   |
| `CORS_ORIGINS`                              | empty                 | comma-separated allowed origins                                                           |
| `PADDLE_API_KEY`                            | required              | Paddle API key                                                                            |
| `PADDLE_WEBHOOK_SECRET`                     | required              | notification destination secret (`pdl_ntfset_...`)                                        |
| `PADDLE_ENV`                                | sandbox               | `sandbox` or `production`                                                                 |
| `FREE_PLAN_NAME`                            | free                  | name of the Free plan row                                                                 |
| `CARRYOVER_VALIDITY_DAYS`                   | 30                    | how long carried-over credits stay valid                                                  |
| `PLAN_CHANGE_LOCK_MINUTES`                  | 60                    | no plan changes this close to renewal                                                     |
| `CHECKOUT_REUSE_MINUTES`                    | 30                    | a draft checkout younger than this is reused                                              |
| `RENEWAL_GRACE_MINUTES`                     | 60                    | grace after a period ends before its credits stop                                         |
| `SUPABASE_SECRET_KEY`                       | required              | service key for Storage (server only)                                                     |
| `FAL_KEY`                                   | required              | fal.ai API key                                                                            |
| `BYTEPLUS_ARK_API_KEY`                      | required              | BytePlus ModelArk key (Seedance and Seedream models)                                      |
| `BYTEPLUS_VIDEO_URL` / `BYTEPLUS_IMAGE_URL` | ModelArk defaults     | override the ModelArk task and image endpoints                                            |
| `MARKETING_PROMPTS_PER_HOUR`                | 120                   | prompt writes per user per hour                                                           |
| `TEXT_JOB_RETENTION_DAYS`                   | 30                    | days a prompt job keeps its brief and text before it is wiped                             |
| `MEDIA_JOB_RETENTION_DAYS`                  | unset (keep for good) | days an image, video or upscale is kept; wiping deletes the files, so it is off until set |
| `MARKETING_IMPORTS_PER_HOUR`                | 30                    | product page imports per user per hour                                                    |
| `API_PUBLIC_URL`                            | required              | public URL of the API (fal webhook target)                                                |
| `WORKER_URL`                                | required              | URL the task queue calls for worker routes                                                |
| `STORAGE_BUCKET_INPUTS`                     | inputs                | Storage bucket for uploads                                                                |
| `STORAGE_BUCKET_OUTPUTS`                    | outputs               | Storage bucket for generated files                                                        |
| `FAL_JWKS_URL`                              | fal public JWKS       | verifies fal webhook signatures                                                           |
| `FAL_WEBHOOK_USER_ID`                       | optional              | set in production to our fal user id                                                      |
| `TASKS_MODE`                                | http                  | `http` (local) or `cloud` (Cloud Tasks); `cloud` on Cloud Run                             |
| `TASKS_QUEUE_GENERATION`                    | generation            | generation queue name                                                                     |
| `TASKS_QUEUE_FINALIZATION`                  | finalization          | finalization queue name                                                                   |
| `GCP_PROJECT_ID`                            | unset                 | required when `TASKS_MODE=cloud`                                                          |
| `GCP_REGION`                                | unset                 | required when `TASKS_MODE=cloud`                                                          |
| `VERTEX_OUTPUT_BUCKET`                      | unset                 | GCS bucket for Vertex generated image and video output                                    |
| `VERTEX_MODELS_USE_FAL`                     | false                 | route supported Nano Banana and Veo models through fal instead of Vertex                 |
| `TASKS_SERVICE_ACCOUNT`                     | unset                 | required when `TASKS_MODE=cloud`                                                          |
| `MAX_ACTIVE_JOBS_PER_USER`                  | 4                     | concurrent unfinished jobs per user                                                       |
| `UPLOAD_MAX_BYTES`                          | 31457280              | max image upload size in bytes (30 MB)                                                    |
| `UPLOAD_MIME_TYPES`                         | png,jpeg,webp         | comma-separated allowed upload MIME types (not empty)                                     |
| `UPLOAD_AUDIO_MAX_BYTES`                    | 15728640              | max audio upload size in bytes (15 MB)                                                    |
| `UPLOAD_AUDIO_MIME_TYPES`                   | mp3,wav (+ aliases)   | comma-separated allowed audio MIME types (`audio/...`)                                    |
| `PROJECT_UPLOAD_URL_TTL_SECONDS`            | 86400                 | seconds a style reference's image link lasts (24 h)                                       |
| `TIERED_CREDIT_MAPPING`                     | built-in              | JSON credit prices per model, replaces the default (below)                                |

An optional key set to an empty value (`KEY=`) counts as unset. One trailing slash on `API_PUBLIC_URL` and `WORKER_URL` is dropped. On Cloud Run (where `K_SERVICE` is set) the app refuses to start with `TASKS_MODE=http`: the local queue's fire-and-forget POSTs have no retries or auth.

## Credit pricing

Every model is priced by `TIERED_CREDIT_MAPPING`, a JSON object with one entry per model key. When it is set it replaces the built-in default completely, so it needs an entry for every model (start from the default file); the example below shows only two (defaults live in `src/credits/defaultTieredCreditMapping.ts`, copied from Pixelbin's production mapping). The app checks it at startup and refuses to start if a model has no entry, an entry names an unknown model, a tier setup is wrong, or any property is unknown. A bad value (invalid JSON, a negative rate) fails config loading with a message naming `TIERED_CREDIT_MAPPING`.

```json
{
  "kling21_generate": {
    "tiers": [
      {
        "name": "Basic",
        "isDefault": true,
        "meters": [
          { "metric": "duration", "unitSize": 1, "rate": 6, "round": "ceil" }
        ]
      },
      {
        "name": "Image to video",
        "priority": 1,
        "conditions": {
          "all": [{ "fact": "image", "operator": "equal", "value": true }]
        },
        "credits": 5,
        "meters": [{ "metric": "duration", "unitSize": 1, "rate": 7 }]
      }
    ]
  },
  "fluxSchnell_generate": {
    "tiers": [
      {
        "name": "Basic",
        "isDefault": true,
        "meters": [{ "metric": "images", "unitSize": 1, "rate": 1 }]
      }
    ]
  }
}
```

- Each model has exactly one `isDefault` tier (no `conditions`). Other tiers need `conditions` and are checked in ascending `priority` (missing = 1, ties keep file order); the first match wins, else the default tier is used.
- Conditions test a `fact` with `equal`, `notEqual`, `greaterThan`, `greaterThanInclusive`, `lessThan`, `lessThanInclusive`, `in` or `notIn` (the last two take a list), and can be nested in `{ "all": [...] }` / `{ "any": [...] }`. `all`, `any` and an `in` / `notIn` list must not be empty. A model's facts are its options (its inputs except `prompt` and the image), its billing units, and `image` (true when the job has an upload in an image field; a job with only a video or audio upload is not an image job). A fact's type comes from the model schema: a string option is a string, an integer option a number, a boolean option a boolean; unit facts (`duration`, `images`) are numbers even when an option has the same name, so write `{ "fact": "duration", "operator": "equal", "value": 10 }`, not `"10"`. A condition value must have the type of its fact, and `greaterThan` and the other ordering operators need a number fact.
- Every tier must cost something (base `credits` above 0 or a meter with a rate above 0). At startup the app also prices every job each model can take (every option combination at every upload count; a free-text option, a string with no `enum`, counts only at its default, or left out when it has none) and refuses to start if any is priced at 0 or above 2147483647 credits, naming the model and the tier. A model with more than 50,000 such combinations is a startup error.
- A tier costs `credits` (default 0) plus, for each meter, `round(value / unitSize) x rate`. `round` is `ceil` (default), `floor`, `round` or `precise`.
- Supported units (`src/credits/units.ts`): `duration` (output seconds), `images` (OUTPUT images; an upscaler reports 1), `input_images` (uploaded images, summed over the model's image fields) and `input_megapixels` (total megapixels of the job's input images, 1 MP = 1,000,000 pixels, summed and rounded up to 0.01). A meter's `metric` must be a unit the model declares in `billing.units`; a model that declares `input_images` or `input_megapixels` gets that fact added for it (its `billing` function does not set them). There is no separate unit for reference-video seconds: a model with `pricedByReferenceVideoLength: true` gets `referenceVideoSeconds` in its `billing` function and folds it into `duration`. Adding a unit means editing that file.
- Billed on what the server measures: `input_images` is counted from the job's upload ids. the reference videos' seconds (only for a model with `pricedByReferenceVideoLength`) and `input_megapixels` are measured at job creation from the files in storage (each file is read once, and only for a model that needs them), never taken from the client. `POST /v1/credits/estimate` accepts the optional numbers `referenceVideoSeconds`, `inputMegapixels` and `inputImages` so the studio can show a price before upload; they affect the estimate only, and a job is always charged on what is measured (an estimate that said 1 second for a stored 12 s clip still pays for 12 s). A measure left out counts as 0.
- Startup prices every model at every upload count of every field: each upload field at 0 (when it can be left out), 1 and its maximum (a model with one upload field at every count). A model whose combinations do not fit is sampled one field at a time, with the others at their minimum, plus every field at its maximum. `BillingInput.uploads` (field name to count) is what a model's `billing` function reads; `uploadCount` (the total) still works.
- Migration: the units `input_images` and `input_megapixels` are new. `images` now means OUTPUT images only. `gpt2`, `gpt25Sunburst` and `gpt25Flare` used `images` for the uploaded reference images and now declare `input_images` instead (as does `seedream55`), so a `TIERED_CREDIT_MAPPING` override that meters `images` on those models must change `metric` to `input_images` or startup fails. `flux2Pro` declares `input_megapixels`; the four Seedance models and Kling 4 set `pricedByReferenceVideoLength`.
- The built-in mapping: a reference video (the `video` fact, true when the job has at least one `reference_videos` upload) picks a cheaper with-video tier for Seedance 2.0, 2.0 Fast, 2.5, 2.5 Flash, 2.6 and Kling 4. These models fold the reference videos' seconds into `duration` (the server-measured total, added in the model's `billing` only when a reference video is present), so the one `duration` meter of the with-video tier prices input plus output seconds as BytePlus bills them: credits = rate x (output seconds + video seconds). Kling 4 bills `duration` = output + max(output, input) seconds, which is fal's rule: input plus output seconds, never less than twice the output. Known gap: BytePlus has a minimum token floor, which we do not model. Input images (rate = provider USD / $0.034, summed unrounded with the tier's base and rounded up once): Seedream 5.5 adds 0.25 credit per input image ($0.008 = 0.235); Seedream 5.0 Pro is free for the first image and 0.09 from the 2nd ($0.003; the "2+ images" tiers); Grok Imagine Image adds 0.30 per input image and Grok Imagine Video 1.5 0.30 per reference image (the `references` fact; a start frame is free); GPT Image 2, 2.5 Flare and 2.5 Sunburst add 0.24 per reference image ($0.008 of image input tokens at $8 per 1M), 0.35 on their 4K tiers ($0.012); Recraft V4 folds fal's +$0.005 (no `style_id`) into its 2-credit base; Krea 2 and Flux 2 Pro have an edit tier on the `image` fact (Krea 2 +$0.005 once, medium $0.035 and large $0.065, both still 2 credits with a reference); Flux 2 Pro adds 0.45 credits per input megapixel ($0.015 / $0.034, rounded up). Nano Banana (all four models) has no input-image meter on purpose: its real input cost is under 1 credit even at 14 images (0.14 / 0.23 / 0.69 / 0.46 credits for Nano Banana / 2 / 2.1 / Pro), and with whole credits a small meter would round up to +1 credit and over-charge the common case. This is a known, accepted under-charge. Reference audio never changes a price. A `TIERED_CREDIT_MAPPING` override that names a unit the model does not declare fails at startup, so an override must not meter `input_images` or `input_megapixels` on a model before that model declares it.
- Known pricing gaps (no code can close them today): (1) BytePlus bills Seedance with a minimum token floor when the input includes a video; Seedance 2.6 bills an input video as at least 4 seconds (and at most 30), as Pixelbin infers it, but the other Seedance models charge output + input seconds with no floor, so a very short job can under-charge. (2) The input billing of Kling O3 reference-to-video (`klingO3Ref`), Wan 2.6 (`wan26`; fal says the endpoint is no longer supported) and Kling 3 Motion Control (`kling3MC`) is not documented by fal, so they bill output seconds only. (3) Wan 2.7 bills input + output seconds for reference-to-video, but our Wan 2.7 takes no reference video, so there is nothing to meter. (4) LTX-2 and LTX-2 Fast have no fal-published price; their rates come from third-party figures. (5) Grok Imagine Video 1.5: a job that sends both a start frame and references counts the start frame as an input image (the plugin drops it), and 1080p with references runs at 720p on fal but is priced as 1080p. (6) Gemini Omni Flash input follows Google Cloud's price page: one flat $1.50 per 1M tokens for text, image and video input. A reference image is 1,120 tokens, charged 0.05 credits each (the `input_images` meter). A reference video second is "up to" 5,792 tokens, 0.2555 credits, folded into `duration` at that credit amount divided by the resolution's credits per output second (`inputSecondWeight`), so a clip costs the same at every resolution. Output is 1,931 / 5,792 / 8,688 / 17,376 tokens per second at 360p / 720p / 1080p / 4K and $12 per 1M, which the mapping sets at 1 / 3 / 4 / 6 credits per second. Prompt text is not charged. The charge is a ceiling: Google says "up to" 5,792 tokens per clip second, and whether Vertex returns the usage of an Omni video job is unconfirmed.
- Credits are whole numbers: the tier total can be fractional and is rounded up once, at the end. A job reserves exactly what the estimate returns.

### POST /v1/credits/estimate

Public. Body (strict): `{ "plugin": "kling21", "operation": "generate", "input": { "prompt": "waves", "duration": "10" }, "count": 1 }`. `plugin` and `operation` name the model, as `GET /v1/models` lists them; `input` is the same input `POST /v1/jobs/:plugin/:operation` takes and is checked the same way; `count` (1 to 20) defaults to 1. Upload ids in the image field are only counted, never looked up. An unknown plugin or operation returns `404 NOT_FOUND`; an unknown field, a bad value or too many uploads returns `422 VALIDATION_FAILED`. The `image` fact is true when the input has an upload, so with the example mapping above `"image": ["<upload id>"]` picks the "Image to video" tier.

```json
{
  "model": "kling21_generate",
  "count": 1,
  "tier": "Basic",
  "creditsPerJob": 60,
  "totalCredits": 60,
  "baseCredits": 0,
  "breakdown": [
    {
      "unit": "duration",
      "label": "seconds",
      "quantity": 10,
      "rate": 6,
      "credits": 60
    }
  ]
}
```

`baseCredits` is the chosen tier's `credits` (0 when it has none), and each `breakdown` item is one meter. `creditsPerJob` is `baseCredits` plus every breakdown item's `credits`, rounded up once, and `totalCredits` is `creditsPerJob × count`.

`GET /v1/models` shows `credits: { "min": 30, "max": 60 }` for each model instead of a single cost: the cheapest and the dearest job over every option combination and upload count. With the example mapping above, kling21 shows `{ "min": 30, "max": 75 }`, because a 10 s video from an image costs 5 + 10 × 7.

## Models and jobs

Models are laid out like jiraiya's prediction plugins: `src/models/plugins/<plugin>/<operation>/` holds an operation's `schema.ts` (its `info` and `input` fields) and `index.ts`, and each plugin's `index.ts` lists its operations. `src/models/registry.ts` registers the plugins; at startup it checks every schema and that each operation's key is `<plugin>_<operation>` (for example `kling21_generate`). Jobs store that key as `model_key`, and `GET /v1/models` lists each model's `key`, `plugin`, `operation` and `input`.

The Seedance (video) and Seedream (image) models run on BytePlus ModelArk. Veo 3.1, Veo 3.1 Fast and Gemini Omni use Vertex AI first and fall back to fal on an explicit Vertex quota rejection. Other models run on fal. See "BytePlus models" below for BytePlus; `src/models/vertex/vertexVideoModel.ts` and `src/models/vertex/vertexOmniModel.ts` define the Vertex video paths. Fal models use `defineFalModel({...})` in `src/models/falModel.ts`:

- `endpoint`: the fal endpoint, or a function of the input when it differs (an edit endpoint when there are references, a Pro tier for 1080p). A function needs `app`, the fal app (`owner/name`): fal tracks a request by its app, so status, result and cancel use it.
- `payload`: the fal request body built from the job's input. The image field holds signed URLs: one URL when it takes one image, the full list when it takes several.
- `output`: `"images"` (images flagged by fal's safety checker are dropped and counted) or `"video"`.
- `billing`: the facts the credit mapping prices on. The default is the options plus `image`; add `duration` or `images` for metered units (the units `input_images` and `input_megapixels` are added for you when declared; a model with `pricedByReferenceVideoLength` also gets `referenceVideoSeconds` and folds it into `duration`) and rename facts the mapping names differently.

### Models

| Kind  | Models (plugin)                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Image | FLUX Schnell (`fluxSchnell`), Flux.2 Pro (`flux2Pro`), Nano Banana Pro (`nanoBananaPro`), Nano Banana 2 (`nanoBanana2`), GPT Image 2 (`gpt2`), Seedream 5.0 Pro (`seedream5Pro`), Qwen Image 3 (`qwen3`), Grok Imagine Image 2.0 (`grokImagineImage`), Krea V2 (`krea2`)                                                                                                       |
| Video | Kling 2.1 Master (`kling21`), Kling 2.5 Turbo (`kling25`), Kling 3.0 (`klingv3`), Seedance 2.0 (`seedance2`), Seedance 2.5 (`seedance25`), Seedance 2.6 (`seedance26`), Veo 3.1 (`veo31`), Veo 3.1 Fast (`veo31Fast`), Gemini Omni Flash (`geminiOmniFlash`), Hailuo 2.3 (`hailuo23`), Wan 2.5 (`wan25`), Wan 2.6 (`wan26`), LTX-2 Fast (`ltx2Fast`), PixVerse 6 (`pixverse6`) |

Video models take a start frame and, where Pixelbin does, an end frame, `reference_images`, `reference_videos` (MP4 or MOV; Kling 4's was called `video`, renamed because `video` means Motion Control in the studio) and `reference_audio` (MP3 or WAV). Pixel and frame-rate limits on a clip are not checked. Reference audio on Seedance 2.0, 2.0 Fast and 2.5 needs a reference image or video; on Seedance 2.5 Flash audio alone is a reference.

### Adding a model from Pixelbin

Most models are ported from Pixelbin's jiraiya service (`app/transformationSchemas/<key>.schema.js` for the input, `app/predictionBackends/plugins/<plugin>/<operation>/requests.js` for the fal call, and its `getBillingDetails` for the pricing facts). Port the fal path even where jiraiya tries another provider first. A model takes one upload field: keep the main image input (`image` or `images`) and leave out extra uploads such as end frames or reference videos. Add the plugin to `src/models/registry.ts` and its tiers (Pixelbin's `TIERED_CREDIT_MAPPING` entry for the same model) to `src/credits/defaultTieredCreditMapping.ts`; startup refuses a model without a price, or a price without a model.

`POST /v1/jobs/:plugin/:operation` takes `{ "input": { ... } }`, every field flat, for example:

```json
{ "input": { "prompt": "waves", "image": ["<upload id>"], "duration": "10" } }
```

The operation's `schema.input` checks every field by its own rules (an enum, a range, `maxLength`, `required`, a default), and rejects fields it doesn't declare. The prompt is a field like any other, and a model doesn't need one. The image field holds upload ids from `POST /v1/uploads`, up to its `maxItems`. An unknown plugin or operation returns `404 NOT_FOUND`; a bad input returns `422 VALIDATION_FAILED` with the issues in `meta`.

### Visibility, required fields and cross-field rules

Rules that span fields are data in the model schema, as json-logic (like Pixelbin), so the studio evaluates the very same expressions as the server:

- `visible` on any input field: whether the studio shows the field. It is UI-only: the server does not reject a value in a hidden field. The studio keeps a hidden field's files, does not send them, and sends them again if the field becomes visible.
- `requiredWhen` on any input field: the field is required while the expression is truthy. A job that leaves it out gets `422 VALIDATION_FAILED` ("Add reference audio to continue.").
- `rules` on the schema: `[{ when, message }]`. A rule fails (the job is invalid and the studio blocks Generate) while its `when` is truthy; the first failing rule's `message` is the `422` message. Write `message` in plain words that say what to do ("Choose 5 or 10 seconds, or remove the reference videos."). It must not be blank.

The expressions see one context: every option's value as sent (defaults applied), every upload field's count as a number under the field's name (`reference_videos: 2`), and `category`: `reference-to-video` when `reference_images` or `reference_videos` has files, else `image-to-video` when `image` has files, else `text-to-video`. The studio counts a hidden field as 0 when it evaluates `rules` and `requiredWhen`.

Only these operators are allowed: `var`, `==`, `===`, `!=`, `!==`, `!`, `!!`, `and`, `or`, `if`, `>`, `>=`, `<`, `<=`, `in`. At startup `src/models/metaSchema.ts` rejects any other operator, a `var` that names neither an input field nor `category`, and a blank message. `GET /v1/models` returns `rules` and each field's `visible` and `requiredWhen`. `checkInput` stays for anything json-logic cannot express. The evaluator is `src/models/schemaLogic.ts`; the frontend has a copy, and both run the same cases (`test/fixtures/schemaLogicCases.json`).

### Upload limits

An upload field can declare `limits` next to `maxItems` and `supportedContentTypes`, for rules about the files taken together or about their size on screen or in time:

- `maxTotalBytes`: bytes across every file in the field (image, video and audio fields).
- `minWidth`, `minHeight`, `maxWidth`, `maxHeight`: pixels per image (image fields only). Pixel and fps limits on video are not checked: the model schema rejects pixel keys on a video or audio field, and the provider rejects a clip outside its own range.
- `minSeconds` (shortest file, checked before `maxSeconds`: "must be at least N seconds. One is X seconds. Choose a longer clip."), `maxSeconds` (per file) and `maxTotalSeconds` (across the field; a total has no minimum): video and audio fields. The model schema rejects these keys on an image field.

A field's `type` is `image`, `video` or `audio`. An audio field takes MP3 or WAV (`AUDIO_TYPES` in `src/models/videoInputs.ts` lists every alias a field must accept: `audio/mpeg`, `audio/mp3`, `audio/wav`, `audio/x-wav`, `audio/wave`), up to `UPLOAD_AUDIO_MAX_BYTES` (15 MB) per file, and its length is read from the file's header (`src/lib/audioDuration.ts`): a WAV from its byte rate and data size, an MP3 from its Xing/Info frame count, else estimated as constant bitrate (a variable-bitrate MP3 without a Xing header is approximate). A file that cannot be read is `422 UPLOAD_NOT_READY` with reason `unreadable` (export as MP3 or WAV); one over the measuring cap is `too_long`. The cap is 30 seconds, or the field's own `maxSeconds` / `maxTotalSeconds` when longer; a shorter field limit is answered by the plain "must be N seconds or shorter" message. A model may have one video field (audio fields are not counted).

A job that breaks a limit returns `422 VALIDATION_FAILED` with a message that names the field and says what to fix, for example "Reference images come to 48 MB. Keep them under 20 MB in total." Checks run in this order: content type, total bytes, dimensions, duration. The limits are published with each upload field in `GET /v1/models`, so the studio can stop a bad file before it is uploaded. The global `UPLOAD_*` caps still apply to every file.

Only a field that declares pixel or seconds keys (`minSeconds` included) pays for a header read (512 KB of an image, 1 MB from each end of a clip); total bytes use the sizes already read from storage and cost nothing extra.

Every upload field declares `maxFileBytes`, and every field that takes several files declares `maxTotalBytes` (a single-file field has no total). Global ceilings: 30 MB for one image (`UPLOAD_MAX_BYTES`, 31457280) and 100 MB for one clip (`UPLOAD_VIDEO_MAX_BYTES`); a field's `maxFileBytes` never goes above its ceiling. A per-file cap is the provider's documented limit (the stricter of fal and the vendor), capped at the ceiling; where nothing is documented it is 20 MB for an image or 100 MB for a clip, our own pick. A combined cap is the provider's documented request cap when there is one, never above 100 MB; otherwise it is the smaller of `maxItems` x `maxFileBytes` and 100 MB. Nano Banana's 100 MB is the owner's pick (100 MB raw is about 133 MB as base64, and roughly 530 MiB peak per Vertex job). Aspect ratio is not checked. Each model's numbers sit in its own `schema.ts` with a comment naming the source.

| Model                                                                                      | Field                               | Max per file | Max total | Pixels          | Seconds                        | Source                                                                                                  |
| ------------------------------------------------------------------------------------------ | ----------------------------------- | ------------ | --------- | --------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `flux2Pro_generate`                                                                        | `images`                            | 20 MB        |           |                 |                                | per file: our own pick (not documented)                                                                 |
| `nanoBananaPro_generate`                                                                   | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: owner's pick                                            |
| `nanoBanana2_generate`                                                                     | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: owner's pick                                            |
| `nanoBanana21_generate`                                                                    | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: owner's pick                                            |
| `nanoBanana_generate`                                                                      | `images`                            | 7 MB         | 100 MB    |                 |                                | per file: provider docs; total: owner's pick                                                            |
| `gpt2_generate`                                                                            | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: derived, 16 x 20 MB capped at 100 MB                    |
| `gpt25Flare_generate`                                                                      | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: derived, 8 x 20 MB capped at 100 MB                     |
| `gpt25Sunburst_generate`                                                                   | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: derived, 8 x 20 MB capped at 100 MB                     |
| `seedream5Pro_generate`                                                                    | `images`                            | 30 MB        | 100 MB    |                 |                                | per file: provider docs; total: derived, 10 x 30 MB capped at 100 MB                                    |
| `seedream5_generate`                                                                       | `images`                            | 30 MB        | 100 MB    |                 |                                | per file: provider docs; total: derived, 10 x 30 MB capped at 100 MB                                    |
| `seedream55_generate`                                                                      | `images`                            | 30 MB        | 100 MB    |                 |                                | per file: provider docs; total: derived, 10 x 30 MB capped at 100 MB                                    |
| `seedream45_generate`                                                                      | `images`                            | 30 MB        | 100 MB    |                 |                                | per file: provider docs; total: derived, 14 x 30 MB capped at 100 MB                                    |
| `qwen3_generate`                                                                           | `images`                            | 10 MB        | 30 MB     | 384 to 2048 px  |                                | per file: provider docs; total: derived, 3 x 10 MB                                                      |
| `grokImagineImage_generate`                                                                | `images`                            | 20 MB        | 60 MB     |                 |                                | per file: our own pick (not documented); total: derived, 3 x 20 MB                                      |
| `krea2_generate`                                                                           | `images`                            | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: derived, 10 x 20 MB capped at 100 MB                    |
| `flux3Img_generate`                                                                        | `images`                            | 20 MB        | 100 MB    | at least 256 px |                                | per file: our own pick (not documented); total: derived, 10 x 20 MB capped at 100 MB                    |
| `ideogramV4_generate`                                                                      | `images`                            | 20 MB        |           |                 |                                | per file: our own pick (not documented)                                                                 |
| `recraftV4_generate`                                                                       | `images`                            | 20 MB        | 64 MB     |                 |                                | per file and total: provider docs (64 MB request body)                                                  |
| `kling21_generate`                                                                         | `image`                             | 10 MB        |           | 300 to 3850 px  |                                | provider docs                                                                                           |
| `kling25_generate`                                                                         | `image`, `end_image`                | 10 MB        |           | at least 300 px |                                | provider docs                                                                                           |
| `kling26_generate`                                                                         | `image`, `end_image`                | 10 MB        |           | 300 to 3850 px  |                                | provider docs                                                                                           |
| `kling3_generate`, `klingv3_generate`                                                      | `image`, `end_image`                | 30 MB        |           | at least 300 px |                                | provider docs (fal documents 50 MB, our ceiling is 30 MB)                                               |
| `kling3MC_generate`                                                                        | `image`                             | 10 MB        |           | 340 to 3850 px  |                                | provider docs                                                                                           |
| `kling3MC_generate`                                                                        | `video`                             | 100 MB       |           |                 | 30 s per clip                  | per file: our ceiling (fal documents more)                                                              |
| `klingO3Ref_generate`                                                                      | `reference_images`                  | 30 MB        | 100 MB    | at least 300 px |                                | per file: provider docs (ceiling 30 MB); total: derived, 4 x 30 MB capped at 100 MB                     |
| `kling4_generate`                                                                          | `image`, `end_image`                | 30 MB        |           | at least 300 px |                                | provider docs (ceiling 30 MB)                                                                           |
| `kling4_generate`                                                                          | `reference_images`                  | 30 MB        | 100 MB    | at least 300 px |                                | per file: provider docs (ceiling 30 MB); total: derived, 10 x 30 MB capped at 100 MB                    |
| `kling4_generate`                                                                          | `reference_videos`                  | 100 MB       | 100 MB    |                 | 30 s per clip, 30 s total      | per file: our ceiling (fal documents 300 MB); total: derived, 5 x 100 MB capped at 100 MB (was `video`) |
| `klingO3Ref_generate`                                                                      | `reference_videos` (1)              | 100 MB       |           |                 | 8 s                            | per file: our ceiling; length: Pixelbin                                                                 |
| `seedance2`, `seedance2Fast` (`_generate`)                                                 | `reference_videos` (3)              | 100 MB       | 100 MB    |                 | 2 to 15 s per clip, 15 s total | per file: our ceiling (Pixelbin says 200 MB); total: derived; length: Pixelbin                          |
| `seedance2`, `seedance2Fast` (`_generate`)                                                 | `reference_audio` (3)               | 15 MB        | 45 MB     |                 | 2 to 15 s per file, 15 s total | per file and length: Pixelbin; total: derived, 3 x 15 MB                                                |
| `seedance25_generate`                                                                      | `reference_videos` (10)             | 100 MB       | 100 MB    |                 | 2 to 30 s per clip, 30 s total | per file: our ceiling; total: derived, capped at 100 MB; length: Pixelbin                               |
| `seedance26_generate`                                                                      | `reference_videos` (10)             | 100 MB       | 100 MB    |                 | 2 to 30 s per clip, 30 s total | per file: our ceiling; total: derived, capped at 100 MB; length: Pixelbin                               |
| `seedance26_generate`                                                                      | `reference_audio` (10)              | 15 MB        | 100 MB    |                 | 2 to 30 s per file, 30 s total | per file and length: Pixelbin; total: derived                                                           |
| `seedance25_generate`                                                                      | `reference_audio` (10)              | 15 MB        | 100 MB    |                 | 2 to 30 s per file, 30 s total | per file and length: Pixelbin; total: derived, 10 x 15 MB capped at 100 MB                              |
| `seedance25Flash_generate`                                                                 | `reference_videos` (5)              | 100 MB       | 100 MB    |                 | 2 to 30 s per clip, 30 s total | per file: our ceiling; total: derived, capped at 100 MB; length: Pixelbin                               |
| `seedance25Flash_generate`                                                                 | `reference_audio` (5)               | 15 MB        | 75 MB     |                 | 2 to 30 s per file, 30 s total | per file and length: Pixelbin; total: derived, 5 x 15 MB                                                |
| `hailuo3_generate`                                                                         | `reference_videos` (3)              | 50 MB        | 50 MB     |                 | 2 to 15 s per clip, 15 s total | total: Pixelbin (no per-file size, so one clip is at most 50 MB); length: Pixelbin                      |
| `hailuo3_generate`                                                                         | `reference_audio` (3)               | 15 MB        | 45 MB     |                 | 2 to 15 s per file             | per file: our audio ceiling; length: Pixelbin's description; total: derived, 3 x 15 MB                  |
| `wan26_generate`                                                                           | `reference_videos` (3)              | 30 MB        | 50 MB     |                 | 2 to 30 s per clip, 30 s total | provider docs (Pixelbin)                                                                                |
| `wan25_generate`, `wan26_generate`, `wan27_generate`                                       | `reference_audio` (1)               | 15 MB        |           |                 |                                | per file: our audio ceiling (Pixelbin sets no size or length)                                           |
| `seedance2`, `seedance2Fast`, `seedance25`, `seedance25Flash` (`_generate`)                | `reference_images`                  | 30 MB        | 64 MB     | 300 to 6000 px  |                                | provider docs (BytePlus 64 MB request body)                                                             |
| `seedance2`, `seedance2Fast`, `seedance25`, `seedance25Flash`, `seedancePro` (`_generate`) | `image`, `end_image`                | 30 MB        |           | 300 to 6000 px  |                                | provider docs                                                                                           |
| `seedance26_generate`                                                                      | `reference_images` (30)             | 25 MB        | 30 MB     | 300 to 6000 px  |                                | Pixelbin (25 MB each, 30 MB together); pixels: provider docs                                            |
| `seedance26_generate`                                                                      | `image`, `end_image`                | 25 MB        |           | 300 to 6000 px  |                                | Pixelbin; pixels: provider docs                                                                         |
| `seedanceFast_generate`                                                                    | `image`                             | 30 MB        |           | 300 to 6000 px  |                                | provider docs                                                                                           |
| `hailuo2_generate`                                                                         | `image`, `end_image`                | 20 MB        |           | at least 300 px |                                | provider docs                                                                                           |
| `hailuo23_generate`                                                                        | `image`                             | 20 MB        |           | at least 300 px |                                | provider docs                                                                                           |
| `hailuo3_generate`                                                                         | `image`, `end_image`                | 30 MB        |           | 256 to 5760 px  |                                | provider docs                                                                                           |
| `hailuo3_generate`                                                                         | `reference_images`                  | 30 MB        | 64 MB     | 256 to 5760 px  |                                | provider docs (64 MB request body)                                                                      |
| `veo31_generate`, `veo31Fast_generate`                                                     | `reference_images`                  | 20 MB        | 60 MB     | at least 300 px |                                | per file: our own pick (not documented); total: derived, 3 x 20 MB; 300 px floor is our own pick        |
| `geminiOmniFlash_generate`                                                                 | `reference_images` (10)             | 20 MB        | 25 MB     |                 |                                | Google (Vertex page): 10 images, 20 MB each inline; Pixelbin documents 25 MB in total                   |
| `geminiOmniFlash_generate`                                                                 | `reference_videos` (3)              | 20 MB        | 60 MB     |                 | up to 15 s each                | Google (Vertex page): 3 videos per prompt, 15 s; size: our own pick, total derived 3 x 20 MB            |
| `veo2`, `veo3Fast`, `veo31`, `veo31Fast` (`_generate`)                                     | `image`, `end_image` (`veo31` only) | 20 MB        |           |                 |                                | our own pick (not documented)                                                                           |
| `wan22_generate`, `wan27_generate`                                                         | `image`, `end_image`                | 20 MB        |           |                 |                                | provider docs                                                                                           |
| `wan25_generate`                                                                           | `image`                             | 10 MB        |           | 360 to 2000 px  |                                | provider docs                                                                                           |
| `wan26_generate`                                                                           | `image`                             | 25 MB        |           | 240 to 7680 px  |                                | provider docs                                                                                           |
| `grokImagine15_generate`                                                                   | `image`                             | 20 MB        |           |                 |                                | our own pick (not documented)                                                                           |
| `grokImagine15_generate`                                                                   | `reference_images`                  | 20 MB        | 100 MB    |                 |                                | per file: our own pick (not documented); total: derived, 7 x 20 MB capped at 100 MB                     |
| `flux3_generate`                                                                           | `image`, `end_image`                | 20 MB        |           |                 |                                | our own pick (not documented)                                                                           |
| `ltx2_generate`, `ltx2Fast_generate`, `pixverse6_generate`                                 | `image`                             | 20 MB        |           |                 |                                | our own pick (not documented)                                                                           |
| `topaz_upscale`, `seedvr_upscale`, `ideogram_upscale`                                      | `image`                             | 20 MB        |           |                 |                                | our own pick (not documented)                                                                           |
| `recraftCreative_upscale`                                                                  | `image`                             | 20 MB        |           | 256 to 4096 px  |                                | provider docs                                                                                           |
| `recraftCrisp_upscale`                                                                     | `image`                             | 20 MB        |           | 32 to 4096 px   |                                | provider docs                                                                                           |

Image counts where the provider allows more or fewer than we do (our `maxItems` is unchanged): Nano Banana takes 3 from the provider and 10 from us (original); Seedream 5 lite 14 vs 10; Grok Imagine Image 5 vs 3; GPT Flare and Sunburst 16 vs 8; Seedance 2.5 references 30 vs 4; Hailuo 3 references 9 vs 5.

## Generation flow

```
client                API                         Cloud Tasks        worker                      fal
  | POST /v1/uploads   |                               |               |                         |
  |------------------->| signed upload URL             |               |                         |
  | PUT file to Storage (inputs bucket)                |               |                         |
  | POST /v1/jobs/...  |                               |               |                         |
  |------------------->| reserve credits, insert job   |               |                         |
  |                    | (queued) ---- generate -----> |-------------->| POST /tasks/generate    |
  |                    |                               |               | submit (with webhook) ->|
  |                    |                               |               | job -> submitted        |
  |                    |<------------- signed webhook POST /webhooks/fal ------------------------|
  |                    | verify, link, ---- finalize ->|-------------->| POST /tasks/finalize    |
  |                    |                               |               | fetch result, copy to   |
  |                    |                               |               | outputs bucket, capture |
  |                    |                               |               | credits -> completed    |
  | GET /v1/jobs/:id   |                               |               |                         |
  | (completed: outputs[].url, signed, 1 h)            |               |                         |
```

Job states: `queued` -> `submitting` -> `submitted` -> `finalizing` -> `completed`. Any state except `completed` can go to `failed`. `completed` and `failed` are final. Creating a job reserves its credits; `completed` captures them, `failed` releases them. A job in an active state (`queued`, `submitting`, `submitted`, `finalizing`) counts toward `MAX_ACTIVE_JOBS_PER_USER`.

The reconciler (`POST /tasks/reconcile`) makes sure every job keeps moving:

- It re-queues stale `queued` jobs and `submitting` jobs whose lease ran out. Generate fails a job with `SUBMIT_FAILED` after 5 attempts.
- It re-queues finalize for `finalizing` jobs whose lease ran out, or fails them `TIMED_OUT` once they were submitted more than the model's timeout + 60 minutes ago (120 minutes if the model is gone).
- It polls `submitted` jobs that fal hasn't called back about (after about 3 minutes) and queues finalize when fal answers `COMPLETED`, or when the job's model was removed (finalize then fails it `MODEL_UNAVAILABLE`).
- For a `submitted` job past the model's timeout it asks fal first. `IN_QUEUE` or `IN_PROGRESS`: cancel at fal and fail `TIMED_OUT`. `COMPLETED`: queue finalize instead, so a finished result isn't lost (for example one whose copy kept failing during a Storage outage). A fal error: try again on the next run. Past a hard ceiling of timeout + 60 minutes the job is cancelled and failed `TIMED_OUT` whatever fal says.

fal webhooks carry `?jobId=<id>` in the URL. The normal path matches the request id to a `fal_request_id` we saved. If the worker crashed before saving it, the webhook links the request to the job only after `fal.status` succeeds with our own key; a request id from another fal account makes `fal.status` answer with a 4xx such as 404, and it is treated as an orphan (logged, 200, never linked). A 401 or 403 means our own key is bad: the webhook answers 503 so fal retries, and nothing is linked.

### What users see when a job fails

`error.message` is a fixed sentence per code (`JOB_ERROR_MESSAGES` in `src/services/jobs/jobs.ts`). fal's raw error text, request ids and URLs go only to WARN logs. Credits are always released.

| Code                | Message                                                        |
| ------------------- | -------------------------------------------------------------- |
| `SUBMIT_REJECTED`   | The model rejected this request.                               |
| `SUBMIT_FAILED`     | The model service was unavailable. Your credits were returned. |
| `GENERATION_FAILED` | The model couldn't generate this request.                      |
| `CONTENT_BLOCKED`   | The result was blocked by the safety filter.                   |
| `OUTPUT_INVALID`    | The model returned an unusable result.                         |
| `TIMED_OUT`         | The generation took too long and was cancelled.                |
| `MODEL_UNAVAILABLE` | This model is no longer available.                             |

## Supabase setup

1. Storage: create two private buckets, `inputs` and `outputs` (the names are `STORAGE_BUCKET_INPUTS` and `STORAGE_BUCKET_OUTPUTS`).
2. `inputs`: set `file_size_limit` to 30 MB (31457280) and `allowed_mime_types` to `image/png,image/jpeg,image/webp`.
3. `SUPABASE_SECRET_KEY`: Project Settings > API Keys, the secret key (`sb_secret_...`). Server only; never ship it to a client.

## BytePlus models

Seedance and Seedream run directly on BytePlus ModelArk (cheaper than fal) through `defineBytePlusVideoModel` and `defineBytePlusImageModel` (`src/models/bytePlusModel.ts`, client in `src/clients/byteplus.ts`). There is no fal fallback: a rejected request fails the job and releases its credits.

- **Seedance (video)** is a task. `createTask` returns a task id, saved in `jobs.fal_request_id` (the column holds whichever provider's request or task id). Status and result read that task, so finalize, the poll in `GET /v1/jobs/:id` and the reconciler work as for fal.
- **Seedream (image)** replies synchronously with the finished image URLs, so there is nothing to poll. `requestPrediction` returns them as `output`, generate saves them in `jobs.provider_output` and queues finalize itself, and finalize reads that column instead of asking a provider. A job asking for several images makes one request per image.
- **Callbacks:** `POST /webhooks/byteplus?jobId=&token=`. BytePlus does not sign callbacks, so the token is an HMAC of the job id under `BYTEPLUS_ARK_API_KEY`. The body is ignored: the callback only queues finalize, which asks BytePlus for the task's real state. It answers 503 while the job is still `submitting` (task id not saved yet) so BytePlus calls again; polling and the reconciler cover a callback that never comes.
- **No double generation:** a create call has no idempotency key and BytePlus may have accepted a request whose answer we never saw. Only 429 (nothing started) and 401/403 (a bad or rotated key, as with fal) are retried; a timeout, a 5xx or any other error fails the job. Status, result and cancel calls are safe to repeat and retry on 429 and 5xx.
- `BYTEPLUS_ARK_API_KEY` is required at startup; `infra/setup.sh` stores it as the `pm-byteplus-ark-api-key` secret.

## fal setup

- `FAL_KEY`: fal dashboard API key.
- Set `FAL_WEBHOOK_USER_ID` in production to our fal account's user id. fal signs webhooks for every fal customer with the same keys; until it is set, any fal customer's signed webhook passes the signature check (they still can't link to our jobs, but set it anyway). To find it: read `X-Fal-Webhook-User-Id` of our first real webhook (while the key is unset, the API logs it at info as `falUserId`), or look in the fal dashboard.
- Model inputs and fal requests are ported from Pixelbin's production plugins, and their default prices from Pixelbin's production `TIERED_CREDIT_MAPPING` (fluxSchnell has no Pixelbin entry and keeps 1 credit per image). Credits here may not be worth what they are in Pixelbin; set `TIERED_CREDIT_MAPPING` to price for this product before launch.

## Local end-to-end run

1. In `.env` set `TASKS_MODE=http` and `WORKER_URL=http://localhost:8081`, plus real `FAL_KEY` and `SUPABASE_*` values and the two buckets above. Nothing loads `.env` for you: in each terminal run `set -a; source .env; set +a` before starting a process.
2. Run the API and the worker side by side: `npm run dev:api` and `PORT=8081 npm run dev:worker` (separate terminals; the worker must listen on the port in `WORKER_URL`).
3. fal webhooks need a public `API_PUBLIC_URL` (for example an ngrok tunnel to port 8080). Without one, jobs stay `submitted`; about 3 minutes after submission call `curl -X POST localhost:8081/tasks/reconcile` and the reconciler polls fal and queues finalize.

## Cloud Tasks queues

| Queue          | Max attempts | Backoff       | Dispatch deadline |
| -------------- | ------------ | ------------- | ----------------- |
| `generation`   | 5            | 10 s to 5 min | 60 s              |
| `finalization` | 10           | 10 s to 5 min | 15 min            |

The worker service request timeout is 15 minutes (finalize copies files). Task names are deterministic per job and kind, so the same task is not queued twice.

## Milestone 2 acceptance check

Backend spec section 12. In a dev GCP/Supabase project, run one real image job and one real video job end to end (upload if the model needs one, `POST /v1/jobs/:plugin/:operation`, wait for `completed`, read `outputs[0].url` from the job, open the URL). Afterwards available credits have dropped by the cost and nothing is left reserved (check `GET /v1/me` and the job's rows in `app.credit_*`).

Also confirm against the real services, because these could not be tested locally:

- fal answers `queue.status` with a 4xx for a request id that belongs to another fal account (the `?jobId` linking path relies on it).
- fal's `X-Fal-Webhook-Request-Id` header equals the body's `request_id`. Otherwise every webhook gets 401 and jobs recover only through the reconciler's polling.
- fal re-signs a retried webhook with a fresh `X-Fal-Webhook-Timestamp`. Signatures more than 300 s from our clock are rejected, so a retry that kept the first timestamp would fail.
- Supabase Storage `info()` on a missing object reports "not found" (not an error).
- A streamed upload without `Content-Length` works.
- fal's real input and output shapes match the model files in `src/models/plugins/`.

### Counting orphan fal requests

An orphan is a fal request we paid for that no job points to (for example a double submit). Count them from logs (lines with `orphanFalRequest: true`) or with:

```sql
select count(*) from app.provider_events e
where not exists (select 1 from app.jobs j where j.fal_request_id = e.request_id);
```

## Paddle sandbox setup

1. Developer tools > Authentication: create an API key, put it in `PADDLE_API_KEY`. Keep `PADDLE_ENV=sandbox`.
2. Developer tools > Notifications: add a destination with URL `https://<public-host>/webhooks/paddle` (use a tunnel such as ngrok locally). Subscribe to the `subscription.*` and `transaction.*` events. Copy the `pdl_ntfset_` secret into `PADDLE_WEBHOOK_SECRET`.
3. Checkout settings: set a default payment link. `checkoutUrl` needs it.
4. Retries and dunning: configure failed-payment handling to end in cancellation.
5. Leave subscription pausing off (plans spec section 6.7).

Paddle products and prices are created from the catalog on first use. Replace the placeholder catalog (`TODO(pricing)`) before launch.

## Sandbox acceptance checklist

Plans spec section 10, milestone 3. Done when each step works and credits are granted exactly once, even if the webhook is replayed (resend it from the Paddle dashboard). Sign in as a fresh user with an email. Check state with `GET /v1/me` and in the DB (`app.subscriptions`, `app.invoices`, `app.credit_grants`, `app.payment_events`).

1. Sign-up: `GET /v1/me` shows the Free plan and its grant. One active Free `app.subscriptions` row, one grant.
2. Buy Starter: `POST /v1/billing/subscription {"plan":"starter_monthly"}`, open `checkoutUrl`, pay with a sandbox card. After `transaction.completed`: invoice `paid`, Starter row `active`, Free row `upgraded` and its leftover credits end (Free credits are not carried over), one Starter grant. Replay the webhook: nothing changes.
3. Upgrade to Pro: same call with `{"plan":"pro_monthly"}`. After payment: Pro `active`, Starter `upgraded`, Starter's old Paddle subscription flagged and then cancelled, leftover credits converted into a carryover grant, one Pro grant. Replay: nothing changes.
4. Schedule a downgrade: `POST /v1/billing/subscription {"plan":"starter_monthly"}` while on Pro. Pro row has `next_plan_id` = Starter and nothing is charged now. Use a sandbox subscription with a short billing period, let it renew: the renewal `transaction.completed` makes Starter `active`, Pro `downgraded`, one new grant. Replay: nothing changes. Also try `DELETE /v1/billing/subscription/scheduled-change` before renewal: `next_plan_id` goes back to the current plan.
5. Cancel: `POST /v1/billing/subscription {"plan":"free"}` schedules the cancel (`next_plan_id` = Free). At period end `subscription.canceled` arrives: paid row `canceled`, a Free row and grant open, old credits are not converted and expire on their own date.
6. Buy an add-on: `POST /v1/billing/addons {"addon":"<name>"}`, pay. Invoice `paid`, one `app.customer_addons` row with `expires_at = bought_at + duration_days`, credits grant exists once. Replay: nothing changes.
7. Existing Paddle customer: sign up a second user with an email that already exists in Paddle and start a checkout. It must reuse that Paddle customer (`app.profiles.paddle_customer_id` equals the existing id) and not fail.

Also confirm, because these could not be tested locally:

- The email-conflict path (step 7) works against real Paddle. Note which ApiError code Paddle returns. The client matches `customer_already_exists` or `conflict`; adjust `src/clients/paddle.ts` if it differs.
- Real webhook payloads pass `parsePaddleEvent` (`src/clients/paddleEvents.ts`). Check `app.payment_events` and the worker/api logs for unparseable-event records.
- `checkoutUrl` is returned (needs the default payment link).
- A failed renewal goes `past_due`, then ends in cancellation (dunning), and the user lands on Free.
- Pausing stays off.

## Cloud Scheduler

The billing sweep (renews expired Free rows, grants the monthly credits of yearly plans, retries pending Paddle cancels, expires old draft invoices) also logs ERROR for rows it can't fix: active paid rows whose period ended over 7 days ago or that Paddle paused, and Paddle cancels still failing after 24 hours. Alert on those logs. Set up two Cloud Scheduler jobs on the worker service, both with an OIDC token:

- `POST /tasks/reconcile` every 5 minutes (recovers stuck jobs and missed fal webhooks).
- `POST /tasks/billing-sweep` hourly.

`infra/setup.sh` creates both (see "Deploy to GCP").

## Deploy to GCP

`infra/setup.sh` deploys everything with `gcloud`. It is idempotent: it creates what is missing and updates what exists, so you run it again after any change.

1. Install the [gcloud CLI](https://cloud.google.com/sdk/docs/install), then `gcloud auth login`. You need Owner (or equivalent) on the GCP project, with billing enabled. Docker is not needed; Cloud Build builds the image.
2. Copy `infra/deploy.env.example` to `infra/deploy.env` (git-ignored) and fill it in. `GCP_REGION` should be the GCP region closest to your Supabase project's (Supabase uses AWS region codes). The two database URLs are different: `DATABASE_URL` is Supabase's transaction pooler (port 6543), `DATABASE_MIGRATION_URL` is the session pooler (port 5432, same pooler host). Do not use the `db.<ref>.supabase.co` host: it is IPv6-only and Cloud Run cannot reach it. Start `CORS_ORIGINS` as `http://localhost:3000` and leave `PADDLE_WEBHOOK_SECRET=pending` for the first run. Both example database URLs end with `?sslmode=no-verify`: the connection is encrypted but the server certificate is not verified. To verify it, download the CA certificate from Supabase (Database settings > SSL configuration), ship it in the image, and use `sslmode=verify-full&sslrootcert=<path>` (this needs a small image change, so it is not done by default).
3. Run `bash infra/setup.sh` (or `bash infra/setup.sh path/to/file.env`). It stops before touching GCP if a required value is empty, never prints secret values, and does not export them to child processes. Every `gcloud` command targets `GCP_PROJECT_ID` through `CLOUDSDK_CORE_PROJECT`; your gcloud config is not changed. `backend/.gcloudignore` keeps `.env`, `.env.*`, `.git`, `node_modules`, `dist`, `coverage`, `test`, `docker`, `docker-compose.yml` and `*.md` out of the Cloud Build upload.

What it creates, in order:

1. Enables the Run, Build, Artifact Registry, Tasks, Scheduler, Secret Manager and IAM APIs.
2. Artifact Registry repository `pixel-magic`.
3. The image, built from `backend/` and tagged with the git short SHA. Newer organisations give the default Cloud Build identity no roles, so the script finds it (`gcloud builds get-default-service-account`) and grants it `artifactregistry.writer` on the repository, `logging.logWriter` on the project and `storage.objectViewer` on the staging bucket `gs://<project>_cloudbuild` (created if missing). The Compute Engine API is enabled too, because that default identity is the Compute Engine default service account and only exists once the API is on; the script stops with a clear message if it is still missing. IAM grants can take a minute to apply, so the script retries the first build once after 60 s; if the build still fails with 403, run the script again.
4. Service accounts `api-sa`, `worker-sa`, `tasks-sa`, `scheduler-sa`; the six secrets in Secret Manager (a new version only when a value changed); `secretAccessor` on each secret for `api-sa` and `worker-sa` (the migration URL secret only for `worker-sa`, which runs the migrate job); `iam.serviceAccountUser` on `tasks-sa` for both.
5. Queues `generation` and `finalization`, with `cloudtasks.enqueuer` granted to `api-sa` and `worker-sa` on those two queues only.
6. Cloud Run job `pixel-magic-migrate`, executed and awaited: compiled migrations, then the catalog seed (`node dist/db/migrate.js && node dist/db/seeds/run.js`). The seed upserts by name, so it overwrites catalog fields with the seed file's values on every run; change a price by editing the seed and running the script again.
7. `pixel-magic-worker` (private, 15 min timeout, `worker-sa`). Only `tasks-sa` and `scheduler-sa` get `run.invoker` on it.
8. `pixel-magic-api` (public, `api-sa`). gcloud only warns if it cannot make the service public, so the script checks for `allUsers` with `roles/run.invoker` and stops with an error if missing. The usual cause is the organisation policy Domain Restricted Sharing (`iam.allowedPolicyMemberDomains`); allow `allUsers` for this project, then run again. After each deploy the script runs `update-traffic --to-latest` for the service.
9. A check that the service URLs match the ones given to the apps. The script computes `https://<service>-<projectNumber>.<region>.run.app` before deploying so `WORKER_URL` and `API_PUBLIC_URL` are right on the first deploy, then compares with `gcloud run services describe` and stops on a mismatch.
10. Scheduler jobs `pixel-magic-reconcile` (`*/5 * * * *`, `POST /tasks/reconcile`) and `pixel-magic-billing-sweep` (`0 * * * *`, `POST /tasks/billing-sweep`), both with an OIDC token for `scheduler-sa` and the worker URL as audience.
11. Prints the URLs and a checklist.

Settings chosen:

| Item                       | Choice                                                                                                                                                                                                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `generation` queue         | 5 attempts, backoff 10 s doubling up to 5 min, 10 concurrent dispatches. The handler itself fails a job after 5 attempts, so more would never run.                                                                                                                   |
| `finalization` queue       | 10 attempts, backoff 10 s doubling up to 5 min, 5 concurrent dispatches. Finalize returns 503 while fal is not finished or a copy fails; the reconciler also re-queues, so retries only need to bridge short gaps. Few concurrent copies limit memory and bandwidth. |
| API service                | 1 CPU, 512 Mi, concurrency 80, 0 to 10 instances, 300 s timeout. Raise `--min-instances` to 1 in `setup.sh` to avoid cold starts.                                                                                                                                    |
| Worker service             | 1 CPU, 1 Gi (it streams output files), concurrency 8, 0 to 5 instances, 900 s timeout.                                                                                                                                                                               |
| Migrate job                | 1 CPU, 512 Mi, no retries, 10 min timeout.                                                                                                                                                                                                                           |
| Database pool per instance | `DB_POOL_MAX=5`. Worst case is 50 API plus 25 worker connections through the transaction pooler.                                                                                                                                                                     |

### Paddle webhook

The first run uses the placeholder `PADDLE_WEBHOOK_SECRET=pending`, and the script warns about it at the end (webhooks are rejected until it is replaced). Flow: run the script once, then in Paddle go to Developer tools > Notifications and add a destination with the URL the script printed (`https://pixel-magic-api-<projectNumber>.<region>.run.app/webhooks/paddle`). Subscribe to `subscription.*` and `transaction.*`. Copy the destination's secret into `PADDLE_WEBHOOK_SECRET` in `infra/deploy.env` and run the script again.

### Roll back

Cloud Run keeps old revisions. Send traffic back to a good one (list them with `gcloud run revisions list --service pixel-magic-api --region <region>`):

```
gcloud run services update-traffic pixel-magic-api --region <region> --to-revisions <revision>=100
```

Do the same for `pixel-magic-worker`. Database migrations are not rolled back; write a new migration instead. After a rollback, new revisions get no traffic by themselves. Running `setup.sh` again (which is moving forward) deploys a new revision from the current code and runs `update-traffic --to-latest`, so it takes all traffic.

## Set up Supabase, Google and Vercel

Do this before the first deploy (Supabase) and after it (Vercel).

**Supabase**

1. Create the project in the region closest to `GCP_REGION` (Supabase uses AWS region codes).
2. Storage: create two private buckets, `inputs` and `outputs` (see "Supabase setup" above for limits).
3. Auth > Providers > Email: turn on "Confirm email".
4. Auth > Providers > Google: turn it on with a client ID and secret from a Google Cloud OAuth client (APIs & Services > Credentials > OAuth client ID, type Web application). Its authorized redirect URI is `https://<project>.supabase.co/auth/v1/callback`.
5. Auth > URL Configuration: set the Site URL, and add the redirect URLs `http://localhost:3000/auth/callback` and `https://<your-vercel-url>/auth/callback`.
6. Copy the keys: the secret key goes to `SUPABASE_SECRET_KEY` (backend, server only); the publishable key and project URL go to the frontend.
7. Dashboard > Connect: copy the transaction pooler (6543) and session pooler (5432) URLs into `deploy.env`.

**Vercel**

Create the project from `frontend/` and set three environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_API_URL` (the API URL printed by `setup.sh`). Then add the Vercel URL to `CORS_ORIGINS` in `infra/deploy.env`, run `setup.sh` again, and add the URL to Supabase's redirect list.

**Run locally end to end**

1. Backend: create `.env` from `.env.example` with real `FAL_KEY` and `SUPABASE_*` values (see "Local end-to-end run").
2. Start the database, then `npm run migrate` and `npm run seed`, then the API and worker (`npm run dev:api`, `PORT=8081 npm run dev:worker`).
3. Frontend: copy `frontend/.env.example` to `frontend/.env.local`, then `npm run dev` in `frontend/`.

### Job retention

Any job (`POST /v1/jobs/:plugin/:operation`) may carry `retentionDays` (a whole number, 1 to 365). The job gets a `scrub_after` date when it is made: the request's number, else `TEXT_JOB_RETENTION_DAYS` for a prompt job, else `MEDIA_JOB_RETENTION_DAYS` for an image, video or upscale, else none (kept for good). The hourly reconcile run wipes finished jobs whose date has come: the input, the written text and the output files in storage. The row stays, because the credit allocations and the ledger point at it. A wiped job has `scrubbed_at`, is left out of `GET /v1/jobs` and project covers, and `GET /v1/jobs/:id` returns it with `expired: true` and no outputs. A job still running is never wiped.
