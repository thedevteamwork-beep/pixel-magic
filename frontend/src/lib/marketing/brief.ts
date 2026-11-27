import type { AdFormat, BriefInput, GalleryTemplate, PromptPreset, TokenAssignment } from "@/types/marketing";
import { formatForType, galleryVideoUrl } from "./gallery";
import { imageTokenAssignments } from "./tokens";

const TRAILING_DURATION_REGEX = /\s*\b\d+(?:\.\d+)?\s*seconds?\.?\s*$/i;

const stripTrailingDuration = (text: string | undefined) =>
  String(text || "")
    .trim()
    .replace(TRAILING_DURATION_REGEX, "")
    .trim();

const cleanText = (value: string | undefined) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

const PRODUCT_ACTION_DIRECTIVE =
  "For review, testimonial, benefit, UGC, or avatar-led ads, do not create product-state changes, setup, use, result, or state-chain stages unless USER INTENT or SELECTED GALLERY TEMPLATE clearly emphasizes the exact visible action. Preserve explicit gallery-template actions such as opening, wearing, applying, consuming, pouring, pressing, powering, dispensing, assembling, or cleaning when they are part of the selected preview recipe; do not replace them with a hold-only presentation. Keep invented packaging completely blank: no shipping label, address, barcode, tracking sticker, logo, brand name, or printed text unless USER INTENT explicitly requires that exact element and a supplied packaging reference clearly shows it. Even when duration allows, default to the avatar/person speaking about, holding, pointing to, tilting, and showing the product's known main surface and only labels or details actually visible in its reference; never invent a product label, logo, or text absent from both USER INTENT and the supplied product image. Avoid product actions only when they are not required by USER INTENT, SELECTED GALLERY TEMPLATE, or the selected format.";

const findByKind = (list: TokenAssignment[], kind: TokenAssignment["kind"]) =>
  list.find((item) => item.kind === kind) || null;

const buildAssetLine = ({ token, name, description }: TokenAssignment) => {
  const parts = [token, "is", name].filter(Boolean).join(" ");
  if (description) {
    return `${parts}. ${cleanText(description)}`;
  }
  return `${parts}.`;
};

const buildSelectedTemplateSection = (heading: string, template: AdFormat | PromptPreset | undefined) => {
  if (!template?.prompt) return null;
  const tag = "tag" in template ? template.tag : undefined;

  return [
    `${heading}:`,
    `Name: ${template.title}`,
    template.category ? `Category: ${template.category}` : null,
    tag ? `Tag: ${tag}` : null,
    template.description ? `Description: ${cleanText(template.description)}` : null,
    `Predefined Prompt Fragment: ${stripTrailingDuration(template.prompt)}`,
  ]
    .filter(Boolean)
    .join("\n");
};

const buildGalleryTemplateSection = (template: GalleryTemplate | undefined) => {
  if (!template?.prompt) return null;
  const videoUrl = galleryVideoUrl(template);

  return [
    "SELECTED GALLERY TEMPLATE:",
    template.type ? `Type: ${template.type}` : null,
    template.category ? `Category: ${template.category}` : null,
    template.templateName ? `Format Family: ${template.templateName}` : null,
    template.title ? `Clicked Template: ${template.title}` : null,
    template.templateKey ? `Template Key: ${template.templateKey}` : null,
    videoUrl ? `Reference Preview Video: ${videoUrl}` : null,
    `Preview Recipe: ${stripTrailingDuration(template.prompt)}`,
  ]
    .filter(Boolean)
    .join("\n");
};

const buildAssetSection = (heading: string, assignment: TokenAssignment | null) => {
  if (!assignment) return null;

  return [
    `${heading}:`,
    `Image Token: ${assignment.token}`,
    `Name: ${assignment.name}`,
    assignment.description ? `Description: ${cleanText(assignment.description)}` : null,
    `Token Mapping: ${buildAssetLine(assignment)}`,
  ]
    .filter(Boolean)
    .join("\n");
};

export function buildBrief(input: BriefInput): string {
  const assignments = imageTokenAssignments(input);
  const galleryTemplate = input.galleryTemplate;

  // A format matched by the gallery template's type wins over the one picked by title.
  const format = (galleryTemplate && formatForType(galleryTemplate.type)) || input.format;

  const productAssignment = findByKind(assignments, "product");
  const avatarAssignment = findByKind(assignments, "avatar");
  const referenceAssignments = assignments.filter((item) => item.kind === "reference");

  const sections = ["ADVERTISEMENT PROMPT INPUT"];

  [
    buildGalleryTemplateSection(galleryTemplate),
    buildSelectedTemplateSection("SELECTED AD FORMAT", format),
    buildSelectedTemplateSection("SELECTED HOOK", input.hook),
    buildSelectedTemplateSection("SELECTED SETTING", input.setting),
    buildAssetSection("PRODUCT DETAILS", productAssignment),
    buildAssetSection("AVATAR DETAILS", avatarAssignment),
  ].forEach((section) => {
    if (section) sections.push(section);
  });

  if (referenceAssignments.length) {
    const lines = referenceAssignments
      .map((item) => `Image Token: ${item.token}\nName: ${item.name}\nRole: User reference image`)
      .join("\n\n");
    sections.push(`IMAGE REFERENCES:\n${lines}`);
  }

  const userPrompt = cleanText(input.userPrompt);
  if (userPrompt) {
    sections.push(`USER INTENT:\n${userPrompt}`);
  }

  const productFocusDirective = productAssignment
    ? `Throughout the entire video, ${productAssignment.token} (${productAssignment.name}) must remain the central focus and the unmistakable hero. The video is an advertisement: keep the product clearly visible, in sharp focus, and naturally featured in framing, lighting, and motion. Every shot should reinforce the product's appeal, build desire, and end on a moment that makes the viewer remember it. ${PRODUCT_ACTION_DIRECTIVE}`
    : `Throughout the entire video, the showcased subject must remain the central focus. The video is an advertisement: keep the hero subject clearly visible, in sharp focus, and naturally featured in framing, lighting, and motion. Every shot should reinforce its appeal and read clearly as marketing creative.`;

  sections.push(`FINAL OUTPUT DIRECTIVE:\n${productFocusDirective}`);

  return sections.join("\n\n");
}
