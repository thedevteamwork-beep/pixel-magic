import type { StaticImageData } from "next/image";
import naturalCharacter from "@/assets/images/ai-influencer/character/generated/natural.jpg";
import expressiveCharacter from "@/assets/images/ai-influencer/character/generated/expressive.jpg";
import wildCharacter from "@/assets/images/ai-influencer/character/generated/wild.jpg";
import kittyCharacter from "@/assets/images/ai-influencer/character/generated/kitty.jpg";
import puppyCharacter from "@/assets/images/ai-influencer/character/generated/puppy.jpg";
import froggyCharacter from "@/assets/images/ai-influencer/character/generated/froggy.jpg";
import hamsterCharacter from "@/assets/images/ai-influencer/character/generated/hamster.jpg";
import birdieCharacter from "@/assets/images/ai-influencer/character/generated/birdie.jpg";
import bugCharacter from "@/assets/images/ai-influencer/character/generated/bug.jpg";
import bobHair from "@/assets/images/ai-influencer/hair/bob.webp";
import braidsHair from "@/assets/images/ai-influencer/hair/braids.webp";
import buzzCutHair from "@/assets/images/ai-influencer/hair/buzz-cut.webp";
import curlyHair from "@/assets/images/ai-influencer/hair/curly.webp";
import longWavesHair from "@/assets/images/ai-influencer/hair/long-waves.webp";
import pixieHair from "@/assets/images/ai-influencer/hair/pixie.webp";
import sleekStraightHair from "@/assets/images/ai-influencer/hair/sleek-straight.webp";
import topKnotHair from "@/assets/images/ai-influencer/hair/top-knot.webp";
import athleticBuild from "@/assets/images/ai-influencer/build/athletic.webp";
import broadBuild from "@/assets/images/ai-influencer/build/broad.webp";
import curvyBuild from "@/assets/images/ai-influencer/build/curvy.webp";
import slimBuild from "@/assets/images/ai-influencer/build/slim.webp";
import template1 from "@/assets/images/ai-influencer/templates/prompt_1.png";
import template2 from "@/assets/images/ai-influencer/templates/prompt_2.png";
import template3 from "@/assets/images/ai-influencer/templates/prompt_3.png";
import template4 from "@/assets/images/ai-influencer/templates/prompt_4.png";
import template5 from "@/assets/images/ai-influencer/templates/prompt_5.png";
import template6 from "@/assets/images/ai-influencer/templates/prompt_6.png";
import template7 from "@/assets/images/ai-influencer/templates/prompt_7.png";
import template8 from "@/assets/images/ai-influencer/templates/prompt_8.png";
import template9 from "@/assets/images/ai-influencer/templates/prompt_9.png";
import template10 from "@/assets/images/ai-influencer/templates/prompt_10.png";
import template11 from "@/assets/images/ai-influencer/templates/prompt_11.png";
import template12 from "@/assets/images/ai-influencer/templates/prompt_12.png";
import template13 from "@/assets/images/ai-influencer/templates/prompt_13.png";
import template14 from "@/assets/images/ai-influencer/templates/prompt_14.png";
import template15 from "@/assets/images/ai-influencer/templates/prompt_15.png";
import { isNotEmpty, isTextLength, trimmed, type FieldRules } from "@/lib/validation/validators";
import type { Archetype, TileKind, InfluencerTraits, TraitKey, TraitOption } from "@/types/ai-influencer";

/** One portrait per Generate: only one is shown at a time, and each image costs credits. */
export const VARIATION_COUNT = 1;
/**
 * While on, Generate shows the loader and then a sample portrait from the app's own images: nothing is saved and no
 * credits are spent. Turn off once the backend is deployed.
 */
export const USE_SAMPLE_PORTRAITS = false;
/** How long a sample Generate shows the loader: long enough to refresh or leave the page and see it pick up again. */
export const SAMPLE_RENDER_MS = 6000;
/** How many of the user's newest image jobs are checked for an influencer Generate still running. */
export const RESUME_JOBS_LOOKUP = 20;
export const MAX_EXTRA_LENGTH = 500;
export const MAX_NAME_LENGTH = 40;
export const PROJECT_TYPE = "ai-influencer";
export const PROJECTS_PAGE_SIZE = 50;
/** Saved style references are projects of this type. */
export const STYLE_PROJECT_TYPE = "influencer-style";
export const STYLES_PAGE_SIZE = 50;
export const MAX_STYLE_NAME_LENGTH = 40;
export const PROJECT_JOBS_PAGE_SIZE = 20;
/** Every influencer is made with this model when the backend lists it; otherwise the first image model. */
export const INFLUENCER_MODEL_KEY = "nanoBanana2_generate";
/** Instagram's portrait shape. Nano Banana's own default is 16:9, so the influencer always sends a ratio. */
export const DEFAULT_ASPECT_RATIO = "4:5";
export const POLL_INTERVAL_MS = 4000;

/** Text fields checked on submit. Add a validator here to change what a field accepts. */
export type TextField = "name" | "extra";
export type TextValues = Record<TextField, string>;
export const textFieldRules: FieldRules<TextValues> = {
  // Optional: an influencer without a name is titled from its template or look (displayName).
  name: [trimmed(isTextLength({ max: MAX_NAME_LENGTH }))],
  extra: [trimmed(isTextLength({ max: MAX_EXTRA_LENGTH }))],
};

/** The name a style reference is saved under, checked when it is saved. */
export const styleNameRules = [
  trimmed(isNotEmpty("Give your style a name."), isTextLength({ min: 2, max: MAX_STYLE_NAME_LENGTH })),
];

const options = (...values: string[]): TraitOption[] =>
  values.map((value) => ({ value: value.toLowerCase().replace(/\s+/g, "-"), label: value }));

const withArt = (list: TraitOption[], art: Record<string, string>): TraitOption[] =>
  list.map((option) => ({ ...option, art: art[option.value] }));

/** Colour options: each label with its hex code and a plain description of the colour for the prompt. */
const swatches = (entries: Record<string, [hex: string, description: string]>): TraitOption[] =>
  Object.entries(entries).map(([label, [swatch, description]]) => ({
    value: label.toLowerCase().replace(/\s+/g, "-"),
    label,
    swatch,
    description,
  }));

/** Adds the prompt's description to each option, by option value. */
const described = (list: TraitOption[], descriptions: Record<string, string>): TraitOption[] =>
  list.map((option) => ({ ...option, description: descriptions[option.value] }));

/**
 * Character types that are animals, with the species the model is asked for. The prompt drops human-only traits
 * (heritage, skin tone) for these.
 */
/** How each human character type reads in the prompt's character line. */
export const CHARACTER_LOOKS: Readonly<Record<string, string>> = {
  natural: "natural look",
  expressive: "bold, expressive features",
  wild: "extreme, exaggerated, eccentric look",
};

export const ANIMAL_SPECIES: Readonly<Record<string, string>> = {
  kitty: "cat",
  puppy: "dog",
  froggy: "frog",
  hamster: "hamster",
  birdie: "bird",
  bug: "insect",
};

export const traitGroups: readonly {
  id: string;
  title: string;
  /** Shown at the top of the panel, before the persona and name sections. */
  lead?: boolean;
  description?: string;
  fields: readonly { key: TraitKey; label: string; options: TraitOption[]; tiles?: TileKind; required?: boolean }[];
}[] = [
  {
    id: "character",
    title: "Character",
    description: "Choose a human look or an animal character.",
    lead: true,
    fields: [
      {
        key: "character",
        label: "Choose a character",
        tiles: "character",
        options: options("Natural", "Expressive", "Wild", "Kitty", "Puppy", "Froggy", "Hamster", "Birdie", "Bug"),
      },
    ],
  },
  {
    id: "identity",
    title: "Identity",
    fields: [
      {
        key: "gender",
        label: "Gender",
        required: true,
        tiles: "hair",
        options: withArt(options("Woman", "Man", "Non-binary"), {
          woman: "long-waves",
          man: "buzz-cut",
          "non-binary": "bob",
        }),
      },
      {
        key: "age",
        label: "Age",
        required: true,
        options: described(options("Early 20s", "Late 20s", "30s", "40s", "50s+"), {
          "early-20s": "about 20–23",
          "late-20s": "about 26–29",
          "30s": "about 31–38",
          "40s": "about 41–48",
          "50s+": "about 52–60",
        }),
      },
      {
        key: "ethnicity",
        label: "Heritage",
        options: options(
          "South Asian",
          "East Asian",
          "Southeast Asian",
          "Black",
          "Latina",
          "Middle Eastern",
          "White",
          "Mixed",
        ),
      },
    ],
  },
  {
    id: "look",
    title: "Look",
    fields: [
      {
        key: "skinTone",
        label: "Skin tone",
        options: swatches({
          Porcelain: ["#f4d9c6", "very fair, pale skin with cool pink undertones"],
          Fair: ["#e8bf9f", "light skin with warm peach undertones"],
          Olive: ["#c99a6e", "medium skin with warm golden-olive undertones"],
          Tan: ["#a8754b", "sun-kissed tan skin with warm undertones"],
          Brown: ["#7a4e30", "rich brown skin with warm undertones"],
          Deep: ["#4b2d1d", "deep dark brown skin with rich warm undertones"],
        }),
      },
      {
        key: "hairStyle",
        label: "Hair style",
        tiles: "hair",
        options: described(
          withArt(
            options("Long waves", "Sleek straight", "Curly", "Bob", "Pixie", "Braids", "Buzz cut", "Top knot"),
            {},
          ),
          {
            "long-waves": "long, soft, loose waves falling past the shoulders",
            "sleek-straight": "long, glossy, poker-straight hair, smooth and frizz-free",
            curly: "voluminous, well-defined natural curls",
            bob: "chin-length bob with a clean, even cut",
            pixie: "short pixie cut, close at the sides and back, soft texture on top",
            braids: "neat, defined braids",
            "buzz-cut": "very short, even buzz cut close to the scalp",
            "top-knot": "hair pulled up into a neat top-knot bun",
          },
        ),
      },
      {
        key: "hairColor",
        label: "Hair colour",
        options: swatches({
          Black: ["#17120f", "natural jet black"],
          Brunette: ["#5a3825", "medium chocolate brown"],
          Auburn: ["#8a3b22", "reddish copper-brown"],
          Blonde: ["#d7b46a", "warm golden blonde"],
          Silver: ["#c9cbc8", "silver-grey with a platinum sheen"],
          Pastel: ["#c7a7f0", "dyed pastel lavender"],
        }),
      },
      {
        key: "eyeColor",
        label: "Eyes",
        options: swatches({
          Brown: ["#5a3a22", "deep warm brown"],
          Hazel: ["#8a6a35", "golden brown with green flecks"],
          Green: ["#4f7a4a", "natural moss green"],
          Blue: ["#4f7ea8", "medium clear blue"],
          Grey: ["#8a9296", "cool steel grey"],
        }),
      },
      {
        key: "build",
        label: "Build",
        tiles: "body",
        options: described(options("Slim", "Athletic", "Curvy", "Broad"), {
          slim: "slim, slender frame",
          athletic: "toned, athletic build with visible muscle definition",
          curvy: "curvy, full figure",
          broad: "broad shoulders, sturdy, strong frame",
        }),
      },
    ],
  },
  {
    id: "pose",
    title: "Face direction",
    description: "Which way the face points, as seen in the photo. Leave empty to let the model choose.",
    fields: [
      {
        key: "pose",
        label: "Face direction",
        options: described(options("Front", "Turned left", "Turned right", "Profile left", "Profile right"), {
          front: "facing the camera straight on, head and shoulders square, centred in the frame, eyes on the camera",
          "turned-left":
            "three-quarter view, head and shoulders turned toward the left of the frame, eyes on the camera",
          "turned-right":
            "three-quarter view, head and shoulders turned toward the right of the frame, eyes on the camera",
          "profile-left":
            "side profile, face pointing to the left of the frame, eyes looking ahead and not at the camera",
          "profile-right":
            "side profile, face pointing to the right of the frame, eyes looking ahead and not at the camera",
        }),
      },
    ],
  },
  {
    id: "style",
    title: "Style",
    fields: [
      {
        key: "outfit",
        label: "Outfit",
        tiles: "photo",
        options: described(
          withArt(options("Streetwear", "Tailored", "Athleisure", "Boho", "Evening wear", "Minimal basics"), {
            streetwear: "outfit-streetwear",
            tailored: "outfit-tailored",
            athleisure: "outfit-athleisure",
            boho: "outfit-boho",
            "evening-wear": "outfit-evening-wear",
            "minimal-basics": "outfit-minimal-basics",
          }),
          {
            streetwear:
              "oversized hoodie or graphic tee, wide-leg jeans or cargo pants, chunky sneakers, layered accessories",
            tailored: "well-fitted blazer and trousers, crisp shirt, polished shoes, clean lines",
            athleisure: "fitted sports top, leggings or joggers, technical fabrics, clean sneakers",
            boho: "flowing linen or crochet pieces, earthy tones, layered jewellery, sandals",
            "evening-wear": "elegant gown or sharp suit, satin or silk, refined jewellery",
            "minimal-basics": "plain neutral tee or knit, simple straight trousers, muted palette, no logos",
          },
        ),
      },
      {
        key: "setting",
        label: "Setting",
        tiles: "photo",
        options: described(
          withArt(options("Studio", "City street", "Beach", "Café", "Gym", "Rooftop at golden hour"), {
            studio: "setting-studio",
            "city-street": "setting-city-street",
            beach: "setting-beach",
            café: "setting-cafe",
            gym: "setting-gym",
            "rooftop-at-golden-hour": "setting-rooftop",
          }),
          {
            studio: "seamless studio backdrop, soft key and fill light",
            "city-street": "city street with shopfronts, natural daylight",
            beach: "sandy beach with the sea behind, bright natural sunlight",
            café: "cosy café interior, wooden table, warm ambient light",
            gym: "modern gym, equipment softly blurred, bright clean light",
            "rooftop-at-golden-hour": "rooftop with a city skyline, warm low sun, golden rim light",
          },
        ),
      },
    ],
  },
];

/** Gender and age are always set. Every other trait starts empty and is left out of the prompt until chosen. */
export const defaultTraits: Readonly<InfluencerTraits> = {
  name: "",
  extra: "",
  character: "",
  gender: "woman",
  age: "late-20s",
  ethnicity: "",
  skinTone: "",
  hairStyle: "",
  hairColor: "",
  eyeColor: "",
  build: "",
  pose: "",
  outfit: "",
  setting: "",
};

/** Ready-made looks shown in the Templates tab. Picking one fills every option on the left with its traits. */
export const archetypes: readonly Archetype[] = [
  {
    id: "downtown-curls",
    title: "Downtown curls",
    tagline: "Streetwear on a city sidewalk",
    asset: template1,
    tone: "peach",
    traits: {
      character: "natural",
      gender: "woman",
      age: "40s",
      ethnicity: "latina",
      skinTone: "olive",
      hairStyle: "curly",
      hairColor: "brunette",
      eyeColor: "hazel",
      build: "slim",
      outfit: "streetwear",
      setting: "city-street",
    },
  },
  {
    id: "cafe-gentleman",
    title: "Café gentleman",
    tagline: "Tailored and unhurried",
    asset: template2,
    tone: "paper",
    traits: {
      character: "natural",
      gender: "man",
      age: "50s+",
      ethnicity: "east-asian",
      skinTone: "fair",
      hairStyle: "bob",
      hairColor: "blonde",
      eyeColor: "brown",
      build: "broad",
      outfit: "tailored",
      setting: "café",
    },
  },
  {
    id: "city-minimalist",
    title: "City minimalist",
    tagline: "Clean basics, braids, daylight",
    asset: template3,
    tone: "sage",
    traits: {
      character: "natural",
      gender: "woman",
      age: "early-20s",
      ethnicity: "mixed",
      skinTone: "brown",
      hairStyle: "braids",
      hairColor: "black",
      eyeColor: "brown",
      build: "curvy",
      outfit: "minimal-basics",
      setting: "city-street",
    },
  },
  {
    id: "beach-top-knot",
    title: "Beach top-knot",
    tagline: "Sun, sea and easy streetwear",
    asset: template4,
    tone: "sage",
    traits: {
      character: "natural",
      gender: "man",
      age: "late-20s",
      ethnicity: "mixed",
      skinTone: "olive",
      hairStyle: "top-knot",
      hairColor: "pastel",
      eyeColor: "green",
      build: "slim",
      outfit: "streetwear",
      setting: "beach",
    },
  },
  {
    id: "studio-blazer",
    title: "Studio blazer",
    tagline: "Sharp tailoring, soft light",
    asset: template5,
    tone: "plum",
    traits: {
      character: "expressive",
      gender: "woman",
      age: "40s",
      ethnicity: "black",
      skinTone: "tan",
      hairStyle: "top-knot",
      hairColor: "blonde",
      eyeColor: "blue",
      build: "athletic",
      outfit: "tailored",
      setting: "studio",
    },
  },
  {
    id: "shoreline-streetwear",
    title: "Shoreline streetwear",
    tagline: "Bold cut, bright sun",
    asset: template6,
    tone: "forest",
    traits: {
      character: "wild",
      gender: "man",
      age: "early-20s",
      ethnicity: "black",
      skinTone: "deep",
      hairStyle: "buzz-cut",
      hairColor: "auburn",
      eyeColor: "hazel",
      build: "broad",
      outfit: "streetwear",
      setting: "beach",
    },
  },
  {
    id: "gym-polish",
    title: "Gym polish",
    tagline: "A tailored look on the training floor",
    asset: template7,
    tone: "forest",
    traits: {
      character: "natural",
      gender: "woman",
      age: "early-20s",
      ethnicity: "southeast-asian",
      skinTone: "porcelain",
      hairStyle: "top-knot",
      hairColor: "silver",
      eyeColor: "blue",
      build: "athletic",
      outfit: "tailored",
      setting: "gym",
    },
  },
  {
    id: "gym-veteran",
    title: "Gym veteran",
    tagline: "Street style, strong presence",
    asset: template8,
    tone: "forest",
    traits: {
      character: "expressive",
      gender: "man",
      age: "50s+",
      ethnicity: "east-asian",
      skinTone: "brown",
      hairStyle: "curly",
      hairColor: "brunette",
      eyeColor: "brown",
      build: "curvy",
      outfit: "streetwear",
      setting: "gym",
    },
  },
  {
    id: "studio-braids",
    title: "Studio braids",
    tagline: "Minimal basics, bold look",
    asset: template9,
    tone: "paper",
    traits: {
      character: "wild",
      gender: "woman",
      age: "40s",
      ethnicity: "southeast-asian",
      skinTone: "brown",
      hairStyle: "braids",
      hairColor: "black",
      eyeColor: "hazel",
      build: "broad",
      outfit: "minimal-basics",
      setting: "studio",
    },
  },
  {
    id: "rooftop-evening",
    title: "Rooftop evening",
    tagline: "Pastel buzz cut at golden hour",
    asset: template10,
    tone: "plum",
    traits: {
      character: "wild",
      gender: "man",
      age: "30s",
      ethnicity: "latina",
      skinTone: "brown",
      hairStyle: "buzz-cut",
      hairColor: "pastel",
      eyeColor: "green",
      build: "slim",
      outfit: "evening-wear",
      setting: "rooftop-at-golden-hour",
    },
  },
  {
    id: "city-athleisure",
    title: "City athleisure",
    tagline: "Active look in city daylight",
    asset: template11,
    tone: "sage",
    traits: {
      pose: "turned-right",
      character: "wild",
      gender: "woman",
      age: "early-20s",
      ethnicity: "southeast-asian",
      skinTone: "brown",
      hairStyle: "pixie",
      hairColor: "auburn",
      eyeColor: "grey",
      build: "broad",
      outfit: "athleisure",
      setting: "city-street",
    },
  },
  {
    id: "studio-athleisure",
    title: "Studio athleisure",
    tagline: "Braids and clean sneakers",
    asset: template12,
    tone: "forest",
    traits: {
      pose: "front",
      character: "wild",
      gender: "man",
      age: "30s",
      ethnicity: "black",
      skinTone: "tan",
      hairStyle: "braids",
      hairColor: "auburn",
      eyeColor: "blue",
      build: "broad",
      outfit: "athleisure",
      setting: "studio",
    },
  },
  {
    id: "studio-curls",
    title: "Studio curls",
    tagline: "Plain knit, bright blonde",
    asset: template13,
    tone: "peach",
    traits: {
      character: "expressive",
      gender: "woman",
      age: "30s",
      ethnicity: "south-asian",
      skinTone: "olive",
      hairStyle: "curly",
      hairColor: "blonde",
      eyeColor: "grey",
      build: "broad",
      outfit: "minimal-basics",
      setting: "studio",
    },
  },
  {
    id: "beach-waves",
    title: "Beach waves",
    tagline: "Easy basics, sea breeze",
    asset: template14,
    tone: "sage",
    traits: {
      character: "wild",
      gender: "man",
      age: "40s",
      ethnicity: "mixed",
      skinTone: "fair",
      hairStyle: "long-waves",
      hairColor: "brunette",
      eyeColor: "brown",
      build: "athletic",
      outfit: "minimal-basics",
      setting: "beach",
    },
  },
  {
    id: "studio-profile",
    title: "Studio profile",
    tagline: "Quiet basics, short blonde crop",
    asset: template15,
    tone: "paper",
    traits: {
      pose: "profile-left",
      character: "wild",
      gender: "woman",
      age: "late-20s",
      ethnicity: "south-asian",
      skinTone: "brown",
      hairStyle: "buzz-cut",
      hairColor: "blonde",
      eyeColor: "grey",
      build: "curvy",
      outfit: "minimal-basics",
      setting: "studio",
    },
  },
];

/** Five template portraits fanned out behind the Explore headline: women and men of different ages. */
export const heroFan = [template3, template2, template10, template5, template1] as const;

/** Pictures for the hair style tiles (and the gender tiles, which reuse them), by hair style value. */
export const hairImages: Readonly<Record<string, StaticImageData>> = {
  bob: bobHair,
  braids: braidsHair,
  "buzz-cut": buzzCutHair,
  curly: curlyHair,
  "long-waves": longWavesHair,
  pixie: pixieHair,
  "sleek-straight": sleekStraightHair,
  "top-knot": topKnotHair,
};

/** Pictures for the character type tiles, by character value. */
export const characterImages: Readonly<Record<string, StaticImageData>> = {
  natural: naturalCharacter,
  expressive: expressiveCharacter,
  wild: wildCharacter,
  kitty: kittyCharacter,
  puppy: puppyCharacter,
  froggy: froggyCharacter,
  hamster: hamsterCharacter,
  birdie: birdieCharacter,
  bug: bugCharacter,
};

/** Pictures for the build tiles, by build value. */
export const buildImages: Readonly<Record<string, StaticImageData>> = {
  athletic: athleticBuild,
  broad: broadBuild,
  curvy: curvyBuild,
  slim: slimBuild,
};
