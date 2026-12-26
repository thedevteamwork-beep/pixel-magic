import type { Knex } from "knex";

/**
 * Generations made before the studios kept their work in projects. Each one
 * becomes a project of its own, so a studio can list its work by project type.
 * Until now both studios read every job of their kind, which is why marketing's
 * ads appeared in the video studio and influencer portraits in the image one.
 *
 * The model keys are the ones that existed when this was written: a migration
 * cannot follow a registry that keeps changing. A job made with a model that
 * has since been dropped is placed by what it made instead, from the type of
 * its first output. Upscales and written prompts belong to no studio and are
 * left alone, as are jobs already in a project and jobs whose content is wiped.
 */

const IMAGE_MODEL_KEYS = [
  "fluxSchnell_generate",
  "flux2Pro_generate",
  "flux3Img_generate",
  "gpt2_generate",
  "gpt25Flare_generate",
  "gpt25Sunburst_generate",
  "grokImagineImage_generate",
  "ideogramV4_generate",
  "krea2_generate",
  "nanoBanana_generate",
  "nanoBanana2_generate",
  "nanoBanana21_generate",
  "nanoBananaPro_generate",
  "qwen3_generate",
  "recraftV4_generate",
  "recraftV41_generate",
  "seedream45_generate",
  "seedream5_generate",
  "seedream5Pro_generate",
  "seedream55_generate",
];

const VIDEO_MODEL_KEYS = [
  "flux3_generate",
  "geminiOmniFlash_generate",
  "grokImagine15_generate",
  "hailuo2_generate",
  "hailuo3_generate",
  "hailuo23_generate",
  "kling3_generate",
  "kling4_generate",
  "kling21_generate",
  "kling25_generate",
  "kling26_generate",
  "kling3MC_generate",
  "klingO3Ref_generate",
  "klingv3_generate",
  "ltx2_generate",
  "ltx2Fast_generate",
  "pixverse6_generate",
  "seedance2_generate",
  "seedance2Fast_generate",
  "seedance25_generate",
  "seedance25Flash_generate",
  "seedance26_generate",
  "seedanceFast_generate",
  "seedancePro_generate",
  "veo2_generate",
  "veo3Fast_generate",
  "veo31_generate",
  "veo31Fast_generate",
  "wan22_generate",
  "wan25_generate",
  "wan26_generate",
  "wan27_generate",
];

/** Upscales and written prompts: never a studio idea, so a dropped model is never mistaken for one. */
const OTHER_MODEL_KEYS = [
  "topaz_upscale",
  "seedvr_upscale",
  "recraftCrisp_upscale",
  "recraftCreative_upscale",
  "ideogram_upscale",
  "marketingPrompt_advertisement",
  "marketingPrompt_adapt",
];

const KNOWN_MODEL_KEYS = [
  ...IMAGE_MODEL_KEYS,
  ...VIDEO_MODEL_KEYS,
  ...OTHER_MODEL_KEYS,
];

/** The keys as a SQL list. They are this file's own constants, never anything a user sent. */
function list(keys: readonly string[]): string {
  return keys.map((key) => `'${key}'`).join(", ");
}

/**
 * One studio's jobs that have no project. The project keeps the job's prompt,
 * model and uploads, so the idea can be made again, and takes the job's own
 * date, so the studio lists it where it has always been.
 */
async function backfill(
  knex: Knex,
  p: {
    type: string;
    keys: readonly string[];
    mimePrefix: string;
    fallbackTitle: string;
    data: string;
  },
): Promise<void> {
  await knex.raw(`
    CREATE TEMP TABLE studio_idea AS
    SELECT j.id AS job_id,
           gen_random_uuid() AS project_id,
           j.user_id,
           j.created_at,
           j.model_key,
           j.input,
           j.upload_ids
      FROM app.jobs j
     WHERE j.project_id IS NULL
       AND j.scrubbed_at IS NULL
       AND (
             j.model_key IN (${list(p.keys)})
             OR (
               j.model_key NOT IN (${list(KNOWN_MODEL_KEYS)})
               AND j.outputs -> 0 ->> 'mimeType' LIKE '${p.mimePrefix}/%'
             )
           )`);

  await knex.raw(`
    INSERT INTO app.projects (id, user_id, type, title, data, created_at, updated_at)
    SELECT idea.project_id,
           idea.user_id,
           '${p.type}',
           left(COALESCE(NULLIF(btrim(idea.input ->> 'prompt'), ''), '${p.fallbackTitle}'), 80),
           ${p.data},
           idea.created_at,
           idea.created_at
      FROM studio_idea idea`);

  await knex.raw(`
    UPDATE app.jobs
       SET project_id = idea.project_id
      FROM studio_idea idea
     WHERE app.jobs.id = idea.job_id`);

  await knex.raw("DROP TABLE studio_idea");
}

export async function up(knex: Knex): Promise<void> {
  await backfill(knex, {
    type: "image",
    keys: IMAGE_MODEL_KEYS,
    mimePrefix: "image",
    fallbackTitle: "Image",
    // The options are every value the job was sent but its prompt: each image model names its own.
    // Only the first ten extra uploads are kept, which is all the project type takes.
    data: `jsonb_strip_nulls(jsonb_build_object(
             'prompt', COALESCE(idea.input ->> 'prompt', ''),
             'model', idea.model_key,
             'options', COALESCE(idea.input, '{}'::jsonb) - 'prompt',
             'imageUploadId', idea.upload_ids[1],
             'referenceUploadIds',
               CASE WHEN array_length(idea.upload_ids, 1) > 1
                    THEN to_jsonb(idea.upload_ids[2:11]) END
           ))`,
  });

  await backfill(knex, {
    type: "video",
    keys: VIDEO_MODEL_KEYS,
    mimePrefix: "video",
    fallbackTitle: "Animated image",
    // The video type names each setting it keeps, and an old job's values cannot be trusted to match
    // (a duration may have been sent as text, say), so the idea keeps only what is certain.
    data: `jsonb_strip_nulls(jsonb_build_object(
             'prompt', COALESCE(idea.input ->> 'prompt', ''),
             'model', idea.model_key,
             'startImageUploadId', idea.upload_ids[1]
           ))`,
  });
}

/**
 * Not undone. The projects this made are ordinary ideas afterwards, and nothing
 * marks them apart from ones the studios made, so removing them again would
 * take a user's own work with them.
 */
export async function down(): Promise<void> {}
