import type { ExampleModel } from "@/lib/billing/pricing";
import type { ModelKind } from "@/lib/api/types";
import type { IconName } from "@/ui/Icon";

export const hero = {
  title: "Pay only for what you create",
  /** `{credits}` is the Free plan's monthly credits. */
  freeLine: "Start free with {credits} credits a month.",
  freeCta: "Try free",
};

/** The models a plan card counts its credits in, with the icon for each line. */
export const exampleModels: readonly (ExampleModel & { icon: IconName })[] = [
  { key: "nanoBananaPro_generate", noun: "images", icon: "image" },
  { key: "seedance25Flash_generate", noun: "videos", icon: "video" },
];

/** What every plan includes. Every model and studio is open on every plan, including Free. */
export const included = {
  label: "Every model",
  lines: ["All image and video models", "Every studio: image, video, upscale, influencer and ads"],
};

export const modelBarLabel = "Every model, on every plan";

export const costSection = {
  title: "Know what each generation costs",
  description: "Credits depend on the model and its settings.",
  groups: [
    { kind: "image", title: "Image generation" },
    { kind: "video", title: "Video generation" },
    { kind: "upscale", title: "Upscaling" },
  ] satisfies { kind: ModelKind; title: string }[],
  /** Rows shown before "Show all". */
  previewRows: 8,
};

/** Answers follow the billing rules in `backend/src/services/billing/`. */
export const faq = {
  title: "Questions? We've got answers",
  items: [
    {
      id: "credit",
      question: "What is a credit?",
      answer:
        "Credits pay for what you make. Each image, video or upscale uses some credits, depending on the model and its settings. The table above shows the price of each model.",
    },
    {
      id: "unused",
      question: "What happens to credits I don't use?",
      answer: "Plan credits are for the month they arrive in. Unused credits expire when the month ends.",
    },
    {
      id: "change",
      question: "Can I upgrade or downgrade?",
      answer:
        "Yes. An upgrade starts right away. A downgrade on a monthly plan starts at the end of your billing cycle. If you move from one paid plan to another, credits left from the old plan stay usable for 30 days.",
    },
    {
      id: "cancel",
      question: "How do I cancel?",
      answer: "Switch to Free on this page. Your paid plan stays active until the end of the billing cycle.",
    },
    {
      id: "yearly",
      question: "How does yearly billing work?",
      answer: "You pay once a year, and your credits arrive every month.",
    },
    {
      id: "run-out",
      question: "What if I run out of credits?",
      answer:
        "Buy one-time credits from the One-time tab, which shows how long each pack lasts, or move to a bigger plan.",
    },
    {
      id: "models",
      question: "Do all plans include every model?",
      answer: "Yes. Every model and every studio is on every plan, including Free.",
    },
  ],
};
