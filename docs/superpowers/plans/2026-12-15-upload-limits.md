# Per-field upload limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a model's `schema.ts` declare pixel, combined-size and combined-duration limits per upload field, enforce them at job creation with a 422 that says what to fix, and publish them so the studio blocks a bad file before it is uploaded.

**Architecture:** One optional `limits` object on upload fields in `ModelSchema`. A pure checker turns measured files plus limits into a message or nothing. `createJob` measures only the fields that declare limits and calls the checker. `GET /v1/models` already returns `schema.input` verbatim, so the numbers reach the browser with no route change.

**Tech Stack:** TypeScript, Zod, Express, Vitest (backend); Next.js, Vitest (frontend).

**Spec:** `docs/superpowers/specs/2026-12-15-upload-limits-design.md`

## Global Constraints

- Backend needs Node 22: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use` inside `backend/`.
- One vitest run at a time: `globalSetup` drops and recreates the shared `*_test` database.
- Before any commit: `npm run lint` and `npm run typecheck` in the package you touched.
- Backend style: plain Zod, numbered `if` checks with a comment per branch, mirroring `jiraiya`.
- Never run `git push`. Commit only; the user pushes.
- User-facing messages follow the root `CLAUDE.md`: plain words, say the fix, no bare "Something went wrong".
- Limits are advisory metadata: a field with no `limits` key must cost zero extra storage reads.

## Review Focus

- A limits field with **zero files** uploaded: must pass without measuring anything. Covered in Task 3.
- An **unreadable image header** inside a limits field: must surface the existing 422 `UPLOAD_NOT_READY` / `unreadable`, never a 500. Covered in Task 3.
- **Duration keys on an image field** (or pixel keys on a video field): must fail `metaSchema` at startup, not be silently ignored. Covered in Task 1.
- **Exactly at the limit**: a set summing to precisely `maxTotalBytes`, and an image exactly `minWidth` wide, must both be accepted. Covered in Task 2.
- A model with **no `limits`**: the create path must make no extra storage call. Covered in Task 3.

---

### Task 1: The `limits` shape and its meta-validation

**Files:**
- Modify: `backend/src/models/types.ts`
- Modify: `backend/src/models/metaSchema.ts:31-37`
- Test: `backend/test/models/metaSchema.test.ts` (exists)

**Interfaces:**
- Produces: `UploadLimits` exported from `src/models/types.ts`:
  ```ts
  export type UploadLimits = {
    maxTotalBytes?: number;
    minWidth?: number;
    minHeight?: number;
    maxWidth?: number;
    maxHeight?: number;
    maxSeconds?: number;      // video fields only
    maxTotalSeconds?: number; // video fields only
  };
  ```
  and an optional `limits?: UploadLimits` on the `{ type: "image" | "video" }` member of `FieldSchema`.

- [ ] **Step 1: Write the failing tests**

In `backend/test/models/metaSchema.test.ts`, against `validateModelSchema(key, schema)`, the module's only export, following the cases already in that file:

```ts
it("accepts pixel limits on an image field");       // minWidth/maxHeight parse
it("accepts duration limits on a video field");     // maxSeconds/maxTotalSeconds parse
it("rejects maxSeconds on an image field");         // throws
it("rejects minWidth on a video field");            // throws
it("rejects an unknown key inside limits");         // strictObject
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd backend && npx vitest run test/models/metaSchema.test.ts`
Expected: FAIL, `limits` is not a known key.

- [ ] **Step 3: Add the type and the meta-schema rule**

Add `UploadLimits` to `types.ts` and `limits?` to the upload member of `FieldSchema`. In `metaSchema.ts`, give `uploadField` an optional `limits` built from two `z.strictObject`s — the pixel keys and the duration keys — and use a `superRefine` keyed on `type` so an image field rejects the duration keys and a video field rejects the pixel keys. Number the checks in the house style.

- [ ] **Step 4: Run the tests and the model suite**

Run: `cd backend && npx vitest run test/models/metaSchema.test.ts test/models/models.test.ts`
Expected: PASS. Every existing model still validates, since `limits` is optional.

- [ ] **Step 5: Commit**

```bash
git add backend/src/models/types.ts backend/src/models/metaSchema.ts backend/test/models/metaSchema.test.ts
git commit -m "feat(models): declare optional per-field upload limits"
```

---

### Task 2: The checker

**Files:**
- Create: `backend/src/models/uploadLimits.ts`
- Test: `backend/test/models/uploadLimits.test.ts`

**Interfaces:**
- Consumes: `UploadLimits` from Task 1.
- Produces:
  ```ts
  export type MeasuredUpload = {
    sizeBytes: number;
    width?: number;
    height?: number;
    seconds?: number;
  };

  /** "reference_images" -> "Reference images". */
  export function fieldLabel(field: string): string;

  /** What is wrong with one field's files, in plain words, or undefined. */
  export function limitProblem(
    label: string,
    limits: UploadLimits,
    files: MeasuredUpload[],
  ): string | undefined;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
it("passes an empty field");                     // files: [] -> undefined
it("passes a set exactly at maxTotalBytes");     // sum === limit -> undefined
it("names the overage over maxTotalBytes");      // "Reference images come to 48 MB. Keep them under 20 MB in total."
it("passes an image exactly at minWidth");       // width === minWidth -> undefined
it("names an image under the pixel floor");      // "...must be at least 300x300 pixels. One is 64x64."
it("names an image over the pixel ceiling");
it("names a clip over maxSeconds");
it("names clips over maxTotalSeconds");
it("reports the total-size problem first");      // a set that breaks size and pixels
it("ignores a limit whose measurement is missing"); // width undefined, minWidth set -> undefined
```

Byte figures in messages are whole megabytes, rounded.

- [ ] **Step 2: Run them and watch them fail**

Run: `cd backend && npx vitest run test/models/uploadLimits.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `uploadLimits.ts`**

`limitProblem` returns on the first problem, checked in this order: 1. combined bytes, 2. each file's pixel floor then ceiling, 3. each clip's seconds, 4. combined seconds. A limit whose measurement is `undefined` is skipped — the caller decides what to measure, and a missing measurement is not a failure here.

- [ ] **Step 4: Run the tests**

Run: `cd backend && npx vitest run test/models/uploadLimits.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/models/uploadLimits.ts backend/test/models/uploadLimits.test.ts
git commit -m "feat(models): add the upload-limit checker"
```

---

### Task 3: Enforce at job creation

**Files:**
- Modify: `backend/src/models/types.ts` (`UploadRule` gains `limits?: UploadLimits`)
- Modify: `backend/src/models/schemaGenerator.ts:84-97` (`uploadRules` carries `limits` through)
- Modify: `backend/src/services/jobs/jobs.ts:104-116`
- Test: `backend/test/services/jobs/uploadLimits.test.ts`

**Interfaces:**
- Consumes: `limitProblem`, `fieldLabel`, `MeasuredUpload` from Task 2; `measureUpload` and `measureClip` from `src/services/uploads.ts`, unchanged.
- Produces: nothing new for later tasks.

- [ ] **Step 1: Write the failing tests**

A fixture model with limits on an image field and on a video field, registered the way `test/models` fixtures already are. Through `createJob`:

```ts
it("rejects a field over maxTotalBytes with a 422 VALIDATION_FAILED");
it("rejects an image under minWidth with a 422");
it("rejects clips over maxTotalSeconds with a 422");
it("accepts a set inside every limit");
it("accepts a limits field left empty, and measures nothing");  // spy: zero readObjectStart calls
it("makes no storage read for a model with no limits");         // spy: zero readObjectStart calls
it("passes an unreadable image through as UPLOAD_NOT_READY/unreadable");
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd backend && npx vitest run test/services/jobs/uploadLimits.test.ts`
Expected: FAIL, the jobs that should be rejected are created.

- [ ] **Step 3: Carry `limits` into `UploadRule`**

Add `limits?: UploadLimits` to `UploadRule` in `types.ts` and copy `schemaField.limits` in `uploadRules`.

- [ ] **Step 4: Enforce in `createJob`**

After the existing per-file content-type loop, add a step that, for each rule with `limits` and at least one file, builds `MeasuredUpload[]`: `sizeBytes` from the row `resolveUploads` already returned (no I/O), `width`/`height` from `measureUpload` only when the rule is an image field and sets a pixel key, `seconds` from `measureClip` only when the rule is a video field and sets a seconds key. Measure files and fields concurrently. On a problem throw `AppError(422, "VALIDATION_FAILED", problem)`.

- [ ] **Step 5: Run the job suite**

Run: `cd backend && npx vitest run test/services/jobs`
Expected: PASS, including the existing tests.

- [ ] **Step 6: Commit**

```bash
git add backend/src/models/types.ts backend/src/models/schemaGenerator.ts backend/src/services/jobs/jobs.ts backend/test/services/jobs/uploadLimits.test.ts
git commit -m "feat(jobs): enforce per-field upload limits at job creation"
```

---

### Task 4: The numbers

**Files:**
- Modify: `backend/src/models/videoInputs.ts`
- Modify: `backend/src/models/plugins/{veo31,veo31Fast}/generate/schema.ts`
- Modify: `backend/src/models/plugins/{seedance2,seedance2Fast,seedance25,seedance25Flash}/generate/schema.ts`
- Modify: `backend/src/models/plugins/{nanoBanana,nanoBanana2,nanoBanana21,nanoBananaPro}/generate/schema.ts`
- Modify: `backend/src/models/plugins/{kling4,hailuo3}/generate/schema.ts`
- Test: `backend/test/models/uploadLimitNumbers.test.ts`

**Interfaces:**
- Consumes: `UploadLimits` from Task 1.
- Produces: `referenceImagesField(maxItems: number, required?: boolean, limits?: UploadLimits)` — a third parameter on the existing helper; `BYTEDANCE_REFERENCE_PIXELS` exported from `videoInputs.ts` holding `{minWidth: 300, minHeight: 300, maxWidth: 6000, maxHeight: 6000}`.

- [ ] **Step 1: Write the failing test**

A table test reading `getOperation(plugin, "generate").schema.input[field].limits` and asserting each row of the spec's table:

| model(s) | field | limits |
|---|---|---|
| veo31, veo31Fast | reference_images | minWidth/minHeight 300, maxTotalBytes 20 MB |
| seedance2, seedance2Fast | reference_images | 300-6000 |
| seedance25 | reference_images | 300-6000, maxTotalBytes 30 MB |
| seedance25Flash | reference_images | 300-6000, maxTotalBytes 64 MB |
| nanoBanana, nanoBanana2, nanoBanana21, nanoBananaPro | images | maxTotalBytes 40 MB |
| kling4 | video | maxSeconds 30, maxTotalSeconds 30, maxTotalBytes 200 MB |
| kling4 | reference_images | maxTotalBytes 60 MB |
| hailuo3 | reference_images | maxTotalBytes 60 MB |

Byte values as `N * 1024 * 1024`.

- [ ] **Step 2: Run it and watch it fail**

Run: `cd backend && npx vitest run test/models/uploadLimitNumbers.test.ts`
Expected: FAIL, every `limits` is undefined.

- [ ] **Step 3: Add the limits**

Give `referenceImagesField` its third parameter, bake Veo's into `veoReferenceImagesField`, export `BYTEDANCE_REFERENCE_PIXELS`, and set each model's numbers at its call site or inline field. Comment each number with where it comes from: ByteDance's documented range, Google's documented 20 MB, or ours.

- [ ] **Step 4: Run the model suite**

Run: `cd backend && npx vitest run test/models && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/models
git commit -m "feat(models): set upload limits on Veo, Seedance, Nano Banana, Kling 4 and Hailuo 3"
```

---

### Task 5: Block a bad file in the browser

**Files:**
- Modify: `frontend/src/lib/api/types.ts:20-29`
- Create: `frontend/src/lib/generate/uploadLimits.ts`
- Create: `frontend/src/lib/generate/uploadLimits.test.ts`
- Modify: `frontend/src/components/image-generator/ReferenceUploader.tsx:80-115`

**Interfaces:**
- Consumes: the `limits` key now present on upload fields of `GET /v1/models`.
- Produces:
  ```ts
  export type UploadLimits = { /* mirrors the backend type */ };
  export type LocalFile = { name: string; size: number; width?: number; height?: number; seconds?: number };

  /** The same messages the API would give, decided before anything is uploaded. */
  export function limitIssues(label: string, limits: UploadLimits | undefined, files: LocalFile[]): string[];
  ```

- [ ] **Step 1: Write the failing tests**

```ts
it("returns nothing without limits");
it("returns nothing for a set inside every limit");
it("names the file under the pixel floor, by name");
it("names the combined size when the set is too large");
it("counts files already chosen, not just the new ones");
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd frontend && npx vitest run src/lib/generate/uploadLimits.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Mirror the type and write `limitIssues`**

Add `limits?: UploadLimits` to the upload member of the field type in `types.ts`. `limitIssues` returns one string per offending file plus one for a combined breach, worded like the backend's but naming the file, since the user can see which one to swap.

- [ ] **Step 4: Call it from `ReferenceUploader`**

The loop already decodes each file and collects `issues`. After the decode succeeds, it has `file.size`, `decoded.naturalWidth` and `decoded.naturalHeight`; pass the accumulated set to `limitIssues` and push what comes back. Keep the existing per-file type and 20 MB checks.

- [ ] **Step 5: Run the frontend checks**

Run: `cd frontend && npx vitest run src/lib/generate && npm run lint && npx tsc --noEmit`
Expected: PASS. `tsc` still reports the pre-existing stale `.next/types/validator.ts` errors for deleted demo routes; ignore those.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/lib/api/types.ts frontend/src/lib/generate/uploadLimits.ts frontend/src/lib/generate/uploadLimits.test.ts frontend/src/components/image-generator/ReferenceUploader.tsx
git commit -m "feat(studio): check a model's upload limits before uploading"
```

---

### Task 6: Full suite and docs

**Files:**
- Modify: `backend/README.md` (the models section, near the upload-field description)

- [ ] **Step 1: Run the whole backend suite**

Run: `cd backend && npm test`
Expected: PASS. Note the pre-existing `klingv3` failure in `test/models/ported.video-a.test.ts`, which is unrelated to this work and fails on `main` too.

- [ ] **Step 2: Document `limits` in the README**

A short paragraph and the table of numbers, next to how upload fields are declared.

- [ ] **Step 3: Commit**

```bash
git add backend/README.md
git commit -m "docs: describe per-field upload limits"
```
