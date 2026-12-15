# Per-field upload limits: dimensions, total size, total duration

Date: 2026-12-15
Status: approved 2026-12-15

## Why

Two gaps let a job reach a provider that will reject it, or load our own
process with far more bytes than it should hold.

**Dimensions are never checked.** A 64x64 avatar dropped into Seedance's
reference images reaches BytePlus, which requires 300-6000 px, and the job
fails there. The user paid the wait and we refund credits for a problem we
could have named at upload.

**Nothing caps a field in total.** Each file is checked on its own against
the global caps (20 MB an image, 100 MB a clip, 30 s a clip) and nothing
looks at the set. That matters most where we inline the bytes ourselves:

| Field | Files | Worst case we would hold |
|---|---|---|
| `nanoBanana*` `images` | 14 | 280 MB raw, ~373 MB once base64'd into one JSON body |
| `veo31*` `reference_images` | 3 | 60 MB raw, ~80 MB base64 |
| `kling4` `video` | 5 | 500 MB, and 150 s of footage |

Seedance and the other fal models take URLs, so our body stays small, but
the provider still enforces its own rules on what it fetches.

**A clip's length is only checked when it is priced on length.**
`measureClip` runs for `pricedByVideoLength` models, which today is
`kling3MC` alone. Kling 4's five reference clips are never measured, so a
ten-minute MP4 under 100 MB passes straight through.

## Goals

- Declare each field's limits in its `schema.ts`, next to `maxItems` and
  `supportedContentTypes`.
- Reject a bad set at job creation with a 422 that says what to fix.
- Publish the limits in the model schema so the studio stops a bad file
  before it is uploaded.
- Cap what one input can make us hold in memory.

## Non-goals

- Changing the global `UPLOAD_*` caps.
- Re-encoding, downscaling or converting anything on the user's behalf.
- Validating anything the provider does not actually care about.

## Anti-goals

- A limit strict enough that an ordinary phone photo is refused.
- Reading whole files to measure them. Headers only.
- Two sets of numbers that can drift apart between frontend and backend.

## Constraints

- `resolveUploads` already reads every upload's real size from storage, so
  the total-size check needs no extra I/O.
- Dimensions and duration need a header read each: 512 KB for an image,
  1 MB from each end of a clip. Only fields that declare those limits pay it.
- Google publishes no pixel limits for Veo, only 20 MB an image. Pixelbin's
  Veo schemas set no dimensions either. Any Veo dimension number is ours.
- The global 20 MB image cap is already stricter than ByteDance's 30 MB,
  so a per-file byte limit in the schema would be dead weight. Left out.

## Approaches

**A. Backend 422 only.** Smallest change, one place to maintain. The user
uploads three files and then hears no. Rejected: it wastes their work,
against principle 1.

**B. Frontend checks only.** Fastest feedback, no server cost. Rejected:
the API is public and nothing stops a bad set from reaching the provider.

**C. Declare once, enforce in both.** The limits live in `schema.ts`, ship
in the public model schema, and are enforced in `createJob`. The studio
reads the same numbers and blocks early. More moving parts, but one source
of truth. **Chosen.**

## The shape

`UploadFieldSchema` gains an optional `limits`:

```ts
limits?: {
  maxTotalBytes?: number;    // across every file in the field
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  maxSeconds?: number;       // per clip, video fields only
  maxTotalSeconds?: number;  // across the field, video fields only
};
```

`metaSchema` validates it and rejects the duration keys on an image field.

## Numbers

| Model | Field | Dimensions | Total |
|---|---|---|---|
| veo31, veo31Fast | `reference_images` (3) | min 300 | 20 MB |
| seedance2, seedance2Fast | `reference_images` (9) | 300-6000 | — |
| seedance25 | `reference_images` (4) | 300-6000 | 30 MB |
| seedance25Flash | `reference_images` (10) | 300-6000 | 64 MB |
| nanoBanana, nanoBanana2, nanoBanana21, nanoBananaPro | `images` (10-14) | — | 40 MB |
| kling4 | `video` (5) | — | 200 MB, 30 s total, 30 s a clip |
| kling4, hailuo3 | `reference_images` (10, 5) | — | 60 MB |

The Seedance dimensions are ByteDance's documented range, carried over from
Pixelbin. Veo's min 300 and every total are my picks, sized so an ordinary
set passes: three 5 MB phone photos come to 15 MB, fourteen come to 70 MB
which is why Nano Banana gets 40 MB rather than something tighter.

Dimension limits are set only where a provider documents them (Seedance)
or where a tiny image cannot do the job at all (a Veo reference is meant to
carry a subject's identity). Nano Banana, Kling 4 and Hailuo 3 get no pixel
floor: a 256 px logo is a legitimate thing to edit or reference, and the
anti-goal above rules out inventing a limit the provider does not have.

Kling 4's 30 s total duration is Pixelbin's documented limit for that model.

## How it is enforced

**Backend**, in `createJob` after `resolveUploads`, in this order:

1. Per-file content type, as today.
2. Total bytes for each field that sets `maxTotalBytes`, from the sizes
   `resolveUploads` already returned. No I/O.
3. Dimensions, for each field that sets any of the four, measured
   concurrently from storage headers.
4. Duration, for each video field that sets either seconds limit.

Each failure is a 422 `VALIDATION_FAILED` naming the field and what to do,
for example "Reference images come to 48 MB. Keep them under 20 MB in
total." The per-file checks keep today's `UPLOAD_NOT_READY` shape.

`measureUpload`'s existing 16384 px ceiling and `measureClip`'s 30 s
ceiling stay as the global backstop.

**Schema**, in `schemaGenerator`: `limits` ships alongside `max` and
`supportedContentTypes` on each upload field.

**Frontend**, in the uploader: decode each image to read its size and sum
the bytes before uploading, using the published limits. `ReferenceUploader`
already decodes, and `lib/image-upscaler/browser.ts` has the helper.

## Left to the builder

- Whether the frontend check lives in one shared hook or per uploader.
- Exact wording of each message, within principle 1.
- Whether to measure images and clips in one pass or two.

## Settled in review

The Nano Banana row was my addition rather than part of the original ask.
Those four take up to 14 images and base64 every one of them, the largest
exposure of the lot. Confirmed in: they stay.

## Addendum 2026-12-15: every upload field declares its limits

Requested after the first build: each upload field of every model that takes
an image or a video states its own file-size cap and, when it takes several
files, its combined cap, so the rule is readable in the schema file.

### New key

`limits.maxFileBytes`: the largest single file the field takes. Enforced at
job creation from the size `resolveUploads` already read (no extra I/O), and
in the browser. The global caps (`UPLOAD_MAX_BYTES` 20 MB for images,
`UPLOAD_VIDEO_MAX_BYTES` 100 MB for clips) stay as the backstop, so a field
can only be tighter than them. Allowed on image and video fields.

### Rules for the numbers

1. **Every upload field** (image or video, 54 models) declares `maxFileBytes`.
2. `maxFileBytes` is the provider's documented per-file limit, but never
   above the global cap (images 20 MB, clips 100 MB). Documented: Kling 2.1,
   Kling 2.6, Kling 3 Motion Control images 10 MB (Pixelbin). Seedance 2 and
   2 Fast document 30 MB and Seedance 2.5 25 MB, Wan 2.6 25 MB, Kling 4 30 MB;
   all are above the global cap, so they declare 20 MB with a comment saying
   why. Veo 20 MB (Google). Where no provider limit is known it is 20 MB for
   images and 100 MB for clips: our own pick, stated as such in a comment.
3. **A field that takes more than one file** (`maxItems` above 1) declares
   `maxTotalBytes`. Existing values stay (Veo 20 MB, Nano Banana 40 MB,
   Seedance 2.5 30 MB, 2.5 Flash 64 MB, Kling 4 video 200 MB, Kling 4 and
   Hailuo 3 references 60 MB). Every other multi-file field gets 60 MB (our
   pick, the number the owner named), including Seedance 2 and 2 Fast.
4. A field that takes one file declares no total.
5. Pixel limits stay only where a provider documents them: Seedance start,
   end and reference images 300-6000 px (start and end frames added now,
   references already have it); Kling 2.1 and 2.6 300-3850 px; Kling 3 Motion
   Control 340-3850 px; Kling 2.5, Kling 3, Kling O3 references and Kling 4
   image fields 300 px minimum; Wan 2.6 240-7680 px. Veo references keep the
   300 px floor (our pick). Sources: Pixelbin's transformation schemas.
6. A test walks the registry and fails if any upload field lacks
   `maxFileBytes`, or any multi-file field lacks `maxTotalBytes`, so a new
   model cannot ship without them.

### Messages

"<file> is 24 MB. Each <label> must be 20 MB or smaller. Choose a smaller
file." on the server (names no file, "One is 24 MB"); the browser names the
file. Same rounding rule as the totals (measured up, limit down).
