import type { AdFormat, GalleryTemplate, PresetAvatar, PromptPreset } from "@/types/marketing";

// Ported from Pixelbin's marketing studio constants.

export const TEMPLATE_GALLERY_ASSET_BASE_URL =
  "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio";

export const FORMAT_TABS = ["All", "UGC", "TikTok", "Commercial"] as const;
export const HOOK_TABS = ["All", "Stunt", "Subtle"] as const;
export const SETTING_TABS = ["All", "Realistic", "Unrealistic"] as const;
export const GALLERY_CATEGORIES = ["UGC", "TikTok", "Commercial"] as const;

export const presetAvatars: readonly PresetAvatar[] = [
  {
    id: "zara",
    name: "Zara",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/zara-model.jpg",
  },
  {
    id: "clare",
    name: "Clare",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/Clare.jpg",
  },
  {
    id: "zane",
    name: "Zane",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/Zane.jpg",
  },
  {
    id: "hana",
    name: "Hana",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/Hana.png",
  },
  {
    id: "lena",
    name: "Lena",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/Lena.png",
  },
  {
    id: "erik",
    name: "Erik",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/Erik.jpg",
  },
  {
    id: "nova",
    name: "Nova",
    url: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/nova.jpeg",
  },
];

export const adFormats: readonly AdFormat[] = [
  {
    title: "Car Vlog",
    category: "UGC",
    description: "Driver-seat casual recommendation",
    prompt:
      "Car vlog UGC video filmed only while the car is safely parked. A single creator (@Image2, when an avatar is supplied) sits in the driver's seat, talks casually to a dashboard-mounted phone camera, and holds @Image1 clearly in frame while giving a relaxed recommendation. Use a believable phone-camera look, natural gestures and skin tones, subtle exterior ambience, and conversational pacing.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/car-vlog.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/car-vlog.webp",
    tone: "green",
  },
  {
    title: "Day In The Life",
    category: "UGC",
    description: "Lifestyle integration shots",
    prompt:
      "Day-in-the-life lifestyle vlog. Use a short sequence of vertical handheld moments that follows one creator (@Image2, when an avatar is supplied) through an ordinary routine in the selected setting. Introduce @Image1 early and keep it naturally present in hand, on a nearby surface, or in a bag without showing unsupported use. Use casual movement, available light, realistic social-media pacing, and believable ambient sound.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/day-in-the-life.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/day-in-the-life.webp",
    tone: "purple",
  },
  {
    title: "Gym Session",
    category: "UGC",
    description: "Post-workout endorphin energy",
    prompt:
      "Gym-session UGC video. A single creator (@Image2, when an avatar is supplied) pauses after a workout, takes @Image1 from a nearby gym bag, and shows its main visible surface to the camera without using it or implying an unsupported fitness benefit. Use slight handheld motion, authentic post-workout energy, practical gym lighting, and a confident but natural reaction.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/gym-session.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/gym-session.webp",
    tone: "yellow",
  },
  {
    title: "Late Night Honest Take",
    category: "UGC",
    description: "Bedside lamp-lit honest review",
    prompt:
      "Late-night honest review video. A single creator (@Image2, when an avatar is supplied) speaks directly to a phone camera in a quiet, low-light setting, holds @Image1 close enough for its main surface to remain clear, pauses thoughtfully, and gives an earnest reaction. Use warm practical light, soft shadows, intimate pacing, natural room sound, and no music unless requested.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/late-night-honest-take.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/late-night-honest-take.webp",
    tone: "blue",
  },
  {
    title: "Mirror Selfie",
    category: "UGC",
    description: "Phone-in-mirror static hero beat",
    prompt:
      "Mirror-selfie video. A single creator (@Image2, when an avatar is supplied) films vertically through a full-length mirror, holding the phone in one hand and @Image1 in the other. They make one small posture change and angle only @Image1's known front surface toward the mirror. Use natural phone-shot framing, available light, and an authentic social-media feel within the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/mirror-selfie.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/mirror-selfie.webp",
    tone: "neutral",
  },
  {
    title: "Try-On Haul",
    category: "UGC",
    description: "Wearable fashion styling and try-on",
    prompt:
      "Try-on haul for a wearable fashion product. When product-state rules allow wearing, a single creator (@Image2, when an avatar is supplied) models @Image1 (the exact supplied garment or accessory) in a vertical mirror shot and makes one confident turn. When wearing is prohibited or @Image1 is not wearable, keep the same mirror-shot haul grammar but have the creator hold and present the unchanged @Image1 through one confident body turn and one clean reframing transition; never wear it or invent a second styling. Preserve its color, construction, visible details, and branding without replacing it. Use casual phone-on-tripod framing and upbeat creator energy.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/try-on-haul.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/try-on-haul.webp",
    tone: "beige",
  },
  {
    title: "Tutorial",
    category: "UGC",
    description: "Creator-led product walkthrough",
    prompt:
      "Creator-led UGC tutorial video. A single creator (@Image2, when an avatar is supplied) faces a vertically framed phone camera in the selected setting, keeps @Image1 clearly visible in the foreground, and speaks naturally while pointing out only user-supplied or clearly visible parts and controls. Use a medium close-up, simple explanatory gestures, authentic reactions, natural skin tones, available light, conversational pacing, and a believable phone-on-tripod look. Show assembly or operation only when USER INTENT explicitly requires it and higher-priority product-state rules allow it; otherwise keep @Image1 closed and unchanged while explaining it through holding, pointing, careful placement, and small front-facing tilts. Do not invent features, instructions, labels, results, or claims.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/ugc-tutorial.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/ugc-tutorial.png",
    tone: "green",
  },
  {
    title: "Anamorphic Cinematic",
    category: "Commercial",
    description: "Wide cinematic anamorphic look",
    prompt:
      "Anamorphic cinematic product spot. Present @Image1 as a wide, low-angle hero with shallow depth of field, horizontal lens flare, controlled haze, deep contrast, and a sharp rim light. Let the camera glide past while @Image1 remains stable and its known main surface stays recognizable. Use a premium movie-trailer mood and adapt the background to the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/anamorphic-cinematic.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/anamorphic-cinematic.webp",
    tone: "yellow",
  },
  {
    title: "Brand Story",
    category: "Commercial",
    description: "Founder/brand-story cinematic beat",
    prompt:
      "Cinematic brand-story video. Show hands thoughtfully sketching or arranging neutral, unbranded creative materials near @Image1, then place the unchanged @Image1 into a clean hero position. Do not invent packaging, ingredients, manufacturing steps, or brand claims. Use gentle cinematic movement, warm natural light, a crafted founder-workshop feeling, and no additional visible speaker.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/brand-story.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/brand-story.webp",
    tone: "blue",
  },
  {
    title: "Macro Detail",
    category: "Commercial",
    description: "Extreme close-up texture beats",
    prompt:
      "Macro detail commercial. Use extreme close-up probe-lens shots of only @Image1's visible surfaces, edges, materials, texture, and existing printed or embossed details. Do not add liquid, stitching, closures, ingredients, or other features that are not visible in @Image1. Use slow controlled camera movement, precise highlights, shallow focus, and premium sensory detail.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/macro-detail.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/macro-detail.webp",
    tone: "beige",
  },
  {
    title: "Neon Noir",
    category: "Commercial",
    description: "Rain-slick moody cyber-noir",
    prompt:
      "Neon-noir product commercial. Apply deep blacks, pink and cyan reflected light, subtle mist, rain-like highlights, and anamorphic flare to the selected setting. Slowly move toward @Image1 while keeping it front-facing, unchanged, and sharply recognizable. Use abstract background lights rather than readable signs or invented brand graphics.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/neon-noir.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/neon-noir.webp",
    tone: "green",
  },
  {
    title: "Pro Virtual Try-On",
    category: "Commercial",
    description: "Studio try-on for wearable fashion",
    prompt:
      "Professional virtual try-on for a wearable fashion product. When product-state rules allow wearing, a single model (@Image2, when an avatar is supplied) stands centered and wears @Image1 (the exact supplied garment or accessory) while making one slow, controlled turn. When wearing is prohibited or @Image1 is not wearable, retain the centered editorial pose and controlled turn while the model holds and presents the unchanged @Image1; never wear it or generate a replacement look. Preserve @Image1's identity, color, construction, visible pattern, branding, and details throughout. Use clean studio-style light and clear surface detail in the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/pro-virtual-try-on.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/pro-virtual-try-on.webp",
    tone: "purple",
  },
  {
    title: "Retro VHS",
    category: "Commercial",
    description: "1990s VHS nostalgia aesthetic",
    prompt:
      "Retro VHS product video. Keep @Image1 stable and front-facing against a teal-magenta treatment while abstract geometric shapes pop around it. Add faint tracking lines, slight tape warble, saturated 1990s broadcast color, soft blur, and playful nostalgia. Do not generate readable words, letters, prices, logos, or product claims.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/retro-vhs.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/retro-vhs.webp",
    tone: "pink",
  },
  {
    title: "Stop Motion",
    category: "Commercial",
    description: "Tactile props assembling around product",
    prompt:
      "Stop-motion commercial. Keep one unchanged @Image1 centered while neutral paper cutouts, simple geometric props, and color accents pop into place around it frame by frame. Do not introduce ingredients, accessories, logos, or claims unless they are supplied by the user. Build toward a tidy hero composition with cheerful tactile motion and a playful handmade feel.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/stop-motion.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/format/stop-motion.webp",
    tone: "yellow",
  },
  {
    title: "Creator Style",
    category: "UGC",
    description: "Realistic social media videos",
    prompt:
      "Vertical handheld UGC testimonial video. A single creator (@Image2, when an avatar is supplied) speaks naturally to camera, brings @Image1 close to the lens early, and performs the clicked template's exact visible interaction: holding, tilting, wearing, drinking, using, hitting, or another explicitly described action. Keep @Image1 identity-stable in color, shape, labels, and details while the creator reacts with a believable personal opinion. Use gentle handheld sway, natural skin tones, authentic room or location sound, and an unpolished social-media rhythm. Do not invent features, specs, benefits, or claims beyond USER INTENT, PRODUCT DETAILS, or visible action.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/ugc_1__creative-v2.mp4",
    type: "ugc",
  },
  {
    title: "This Gadget Saved Me",
    category: "TikTok",
    description: "Turn product features into a creator-led recommendation",
    prompt:
      'Problem-solved UGC recommendation video. A single creator (@Image2, when an avatar is supplied) first shows a relatable everyday problem or discomfort in the selected setting, then reveals @Image1 as the fix and performs the exact visible resolving action described in USER INTENT: holding it toward the body, opening/converting it, dispensing, feeding, powering, or another explicitly named action. Keep @Image1 identity, color, and recognizable details stable before and after that action. Use handheld phone framing, natural gestures, and a short energetic spoken line naming @Image1 as the thing that "saved" them. Do not invent capabilities, results, or extra actions beyond the visible demonstration.',
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/this-gadget-saved-me_1__creative-v2.mp4",
    type: "this-gadget-saved-me",
  },
  {
    title: "Giant Figure",
    category: "UGC",
    description: "Oversized, scroll-stopping product moments",
    prompt:
      "Giant-figure UGC reveal video. A single creator (@Image2, when an avatar is supplied) holds a small, exact replica of @Image1 close to camera, then steps back or reframes to reveal an intentional room-height duplicate of the same @Image1 behind them. Keep both versions visually identical in shape, color, proportions, label/UI, and details, changing scale only. Preserve any final template action such as clipping, comparing an applicator, touching a lamp, or presenting a detail when USER INTENT describes it. Use warm practical light, a confident handheld frame, and energetic direct-to-camera delivery. Do not invent packaging, features, claims, or extra product variants.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/giant-figure_1__creative-v2.mp4",
    type: "giant-figure",
  },
  {
    title: "Unboxing Virtual Try-On",
    category: "UGC",
    description: "Unbox and try on in one take",
    prompt:
      "Unbox-and-try-on UGC video. A single creator (@Image2, when an avatar is supplied) opens the clicked template's visible bag, box, display case, or outer packaging, lifts out @Image1, presents its main surface or construction, then uses a hard cut into the product being worn, carried, or styled exactly as USER INTENT describes. Preserve @Image1's supplied color, construction, labels, and branding across the reveal and try-on cut. Use casual handheld phone framing and a short spoken appearance or styling reaction. Do not invent fit, sizing, comfort, quality, or performance claims beyond USER INTENT or visible action.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/unboxing-virtual-try-on_1__creative-v2.mp4",
    type: "unboxing-virtual-try-on",
  },
  {
    title: "Unboxing ASMR",
    category: "UGC",
    description: "Satisfying ASMR unboxing experiences",
    prompt:
      "Creator-led ASMR unboxing video. A single creator (@Image2, when supplied) faces a vertical phone camera with a close tabletop microphone. Preserve the clicked template's exact tactile sequence: tapping/sliding the package, opening the visible box/wrapper/tray, lifting out @Image1 or its supplied contents/accessories, and only performing explicit USER INTENT actions such as tasting, clicking controls, setting onto a base, or activating a light. Keep @Image1 identity-stable in color, label, shape, scale, and contents; do not invent extra contents, claims, packaging text, or effects. Use sparse whispered/soft commentary timed to the action plus crisp close-mic tapping, rustling, button, eating, foam, and handling sounds.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/unboxing-asmr_1__creative-v2.mp4",
    type: "unboxing-asmr",
  },
  {
    title: "Virtual Try-On Sneakers",
    category: "UGC",
    description: "Virtual sneaker try-on videos",
    prompt:
      "Sneaker and footwear try-on UGC video. A single creator (@Image2, when an avatar is supplied) or an explicitly named pet in USER INTENT presents @Image1 close to camera, then uses a hard cut, hand-cover transition, or floor-level cut to show the footwear being worn by the intended wearer, followed by a pose, step, small walk, or lace/strap adjustment. Preserve @Image1's supplied color, materials, construction, labels, and pair count before and after the cut. Use casual handheld phone framing and short spoken styling or fit reaction based only on visible design and USER INTENT. Do not invent cushioning, comfort, safety, sizing, or performance claims unless USER INTENT supplies them.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/virtual-try-on-sneakers_1__creative-v2.mp4",
    type: "virtual-try-on-sneakers",
  },
  {
    title: "Couple Sharing At Home",
    category: "TikTok",
    description: "A couple sharing the product at home",
    prompt:
      "Couple-at-home UGC video. Preserve the two-person/couple cast from @Image2 or USER INTENT. Two people share @Image1 together in a casual home setting: one person introduces, samples, wears, plays, presses controls, or otherwise uses it exactly as USER INTENT describes, passes or shares it with the other person, and the pair end relaxed together continuing that same visible use or discussion side by side. Keep @Image1's supplied design and details stable through every hand-off and use beat. Use light, natural two-person dialogue, handheld or fixed phone framing, and authentic home ambience. Do not invent claims, features, results, or extra actions beyond what is shown.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/couple-sharing-at-home_1__creative-v2.mp4",
    type: "couple-sharing-at-home",
  },
  {
    title: "Selfie Testimonial",
    category: "TikTok",
    description: "Authentic selfie-style testimonials",
    prompt:
      "Selfie-style testimonial video. A single creator (@Image2, when an avatar is supplied) holds the phone at close arm's length, presents @Image1 beside their face, body, or hair, demonstrates the clicked template's exact interaction such as wearing headphones, securing a clip, holding to an ear, removing/presenting, or turning for a detail close-up, then returns to a warm direct reaction such as a thumbs-up or smile. Keep @Image1's supplied color, shape, and details stable. Use intimate handheld framing, natural available light, and a first-person spoken reaction limited to visible design and USER INTENT. Do not invent comfort, performance, anxiety, hold-time, or outcome claims not supplied.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/selfie-testimonial_1__creative-v2.mp4",
    type: "selfie-testimonial",
  },
  {
    title: "Direct-to-Camera",
    category: "TikTok",
    description: "Creator speaking straight to camera",
    prompt:
      "Direct-to-camera product pitch video. A single creator (@Image2, when an avatar is supplied) faces the phone camera in the selected setting, presents @Image1 with its main visible surface clear, and performs only the specific visible interaction in USER INTENT: pointing, tapping a screen/control, pressing a button, tilting/rotating, opening/removing an item, tasting/eating, or another explicitly named action. If USER INTENT does not name an action, limit the demo to holding, tilting, rotating, and pointing. Keep @Image1's supplied design, color, and details stable throughout. Use a steady medium close-up, natural gestures, confident conversational energy, and authentic room tone. Do not invent features, specifications, claims, or extra interactions beyond what is visibly demonstrated.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/direct-to-camera_1__creative-v2.mp4",
    type: "direct-to-camera",
  },
  {
    title: "Secret Hack Reveal",
    category: "TikTok",
    description: "Reveal a clever product hack",
    prompt:
      'Secret-hack UGC video. A single creator (@Image2, when an avatar is supplied) demonstrates one clever, easy-to-miss way of using @Image1 through the exact macro or close-up action described in USER INTENT: pressing/tapping/sliding a control, blending, pouring, applying, spraying, activating, dimming, or another explicitly named product action. Then show only the visible result that USER INTENT supplies. Keep @Image1\'s design and identity stable before and after the action; the "hack" must be a real visible use, not an invented hidden feature, mode, claim, or effect. Use a fast instructional spoken walkthrough, tight handheld or tabletop framing, and authentic handling sound.',
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/secret-hack-reveal_1__creative-v2.mp4",
    type: "secret-hack-reveal",
  },
  {
    title: "Crush Test",
    category: "Commercial",
    description: "Satisfying crush and durability tests",
    prompt:
      "Crush-test durability commercial. Show only hands/forearms interacting with @Image1 through one dramatic stress scenario explicitly named by USER INTENT: frozen in ice and torched free, soaked and heat-dried, or dropped and reassembled. Preserve the required proof beat such as opening/pouring, pressing controls, reconnecting an attachment, or operating the product only when USER INTENT states it. Keep @Image1 identity, label, color, and proportions stable through the stunt. Use tight macro-to-medium framing, dramatic practical light, rhythmic foley/music, and no dialogue or visible speaker. Do not invent extra damage, claims, packaging text, or unsupported labels.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/crush-test_1__creative-v2.mp4",
    type: "crush-test",
  },
  {
    title: "Hyper Motion",
    category: "Commercial",
    description: "High-energy product motion bursts",
    prompt:
      "Hyper-motion commercial montage. Build a fast, music-led product-led sequence of macro/CG elements visible in @Image1 or named in USER INTENT, bursting, splitting, swirling, or racing through stylized environments, then resolve into a clean hero shot of @Image1. Keep the final @Image1 package/container unchanged and recognizable; product-adjacent edible/material close-ups may appear only when USER INTENT names them or they are visible in @Image1. If @Image2 is supplied, use it only for brief hands/holder or a silent final presenter when USER INTENT shows one; do not turn this into a creator testimonial. Use vivid color grading, rapid cuts, glossy macro detail, music only, and no dialogue. Do not invent ingredients, materials, benefits, or claims.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/hyper-motion_1__creative-v2.mp4",
    type: "hyper-motion",
  },
  {
    title: "Camera POV",
    category: "TikTok",
    description: "Immersive point-of-view product moments",
    prompt:
      'Fixed security-camera POV video. Use one static, unmoving fisheye "security camera" framing over a tabletop or surface for the entire clip, with visible REC/CAM overlay throughout and no cuts, reframes, zooms, or handheld motion. A person places @Image1, or pours/spills its contents only when USER INTENT explicitly says so, then exits frame. While they are away, the explicitly requested animal or second character enters, interacts with, drinks, eats, tips, spills, or "steals" @Image1 exactly as USER INTENT describes, and the person returns to catch them. Keep @Image1\'s visual identity stable even when its contents are poured or spilled. Use natural ambient light and humorous claim-safe VOICEOVER narration tied only to the visible mishap and supplied product details.',
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/camera-pov_1__creative-v2.mp4",
    type: "camera-pov",
  },
  {
    title: "Classic Meets Modern",
    category: "TikTok",
    description: "Blend timeless and contemporary styles",
    prompt:
      "Surreal classic-meets-modern product film. Blend a classical, baroque, renaissance, or retro-futurist setting with modern materials and lighting. Hands, attendants, statues, or seated classical figures may present @Image1, pass it between reaching hands through luminous clouds, and finish with it hovering, giant, or resting on a pedestal/cushion exactly as USER INTENT describes. Keep @Image1's supplied shape, color, label, and details identical across every transition; only context and scale may shift. Use slow poetic camera movement and evocative claim-safe voice-over. Do not invent product claims, packaging, or unsupported features.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/classic-meets-modern_1__creative-v2.mp4",
    type: "classic-meets-modern",
  },
  {
    title: "Mess to Fresh",
    category: "TikTok",
    description: "From messy to fresh transformations",
    prompt:
      "Mess-to-fresh cleaning demonstration. Open on a tight close-up of a visible mess, stain, or grime on the same surface that will be cleaned, show @Image1 actively used by its visible supplied method (spraying, pumping, wiping, scrubbing, extracting, or misting), then reveal the matched surface clean in a close-up from the same angle. Keep @Image1's design, label, orientation, and applicator accurate while allowing the required product-use action and before/after surface change. Use calm step-by-step instructional voice-over or hands-only demonstration unless USER INTENT shows an on-camera presenter, close tabletop/handheld framing, and authentic spray/wipe/scrub/extractor foley. Do not invent ingredients, claims, or results beyond the visible cleaning.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/mess-to-fresh_1__creative-v2.mp4",
    type: "mess-to-fresh",
  },
  {
    title: "Mystery Box",
    category: "Commercial",
    description: "Suspenseful mystery box reveals",
    prompt:
      "Mystery-box reveal video. In a public outdoor setting, a seller/handoff person offers the @Image2 recipient (when an avatar is supplied) a choice between cash and a plain or reference-matched box; the recipient chooses the box, opens the lid/tissue, and reveals @Image1 for a close surprised reaction. Allow the seller or their hands to remain visible only for the choice and handoff, and keep @Image2 as the recipient/reaction identity. Keep @Image1's supplied design, color, label, and state stable after the reveal; if USER INTENT explicitly says the product rises, hovers, lights, or activates, preserve only that visible reveal action. Use handheld street-level framing, brief natural live dialogue offering the choice and reacting, and outdoor ambience. Do not invent claims, product features, or extra cast.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/mystery-box_1__creative-v2.mp4",
    type: "mystery-box",
  },
  {
    title: "Reboxing",
    category: "Commercial",
    description: "Repackaging and reboxing reveals",
    prompt:
      "First-person restocking commercial. From a first-person hands-only point of view, hands place many units of @Image1 into an initially empty fridge, freezer, or shelf, progressing from a few items to neat fully packed rows, with macro cutaways to labels, caps, windows, condensation, and surface detail, then close the storage door or lid. This format intentionally duplicates @Image1; when USER INTENT names colors/flavors/variants, keep them in the same brand/package family and vary only those named colors/labels, otherwise make all units visually identical to @Image1. If @Image2 is supplied, use it only as hands/forearms; no face, speaker, or dialogue. Use steady POV framing, music/foley only, and a satisfying orderly empty-to-full build.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/reboxing_1__creative-v2.mp4",
    type: "reboxing",
  },
  {
    title: "TV Spot",
    category: "Commercial",
    description: "Authentic stories, amplified",
    prompt:
      "Polished lifestyle TV-spot commercial. Preserve the clicked template's mini-story, multi-person cast, product use/share/consumption, product macro, music-led pacing, and exact end-card/title-card or notification graphics when USER INTENT supplies them. Introduce @Image1 clearly with its main surface unobstructed, then end on the memorable hero, lifestyle payoff, or exact supplied end-card. Use soft cinematic lensing, controlled practical/golden-hour light, and gentle commercial pacing. If USER INTENT says music only, no dialogue, no speech, no voiceover, or no spoken CTA, keep every person silent with no mouthed words, no quoted dialogue, no lip-sync, and no one addressing the camera; visible title-card/end-card/notification text stays graphic-only and is never spoken. Do not invent taglines, overlays, product claims, prices, or features beyond what is supplied.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/tv-spot_1__creative-v2.mp4",
    type: "tv-spot",
  },
  {
    title: "UGC Favorite Loop",
    category: "UGC",
    description: "Repeat-use favorite product reaction",
    prompt:
      "Repeat-use UGC favorite video. A single creator (@Image2, when supplied) performs the clicked template's exact quick-use loop with @Image1 — one small taste, sip, pour, second look, or repeated presentation only when the product category supports it — while leaning toward camera and reacting with playful enthusiasm. Keep @Image1 identity-stable across every use beat. Use close handheld framing, fast first-person commentary framed as a subjective flavor, texture, design, or handling reaction, with authentic product handling sound. Avoid addiction, dependency, loss-of-control, dangerous-use, or overconsumption wording. Do not invent ingredients, effects, health benefits, or factual claims beyond USER INTENT, PRODUCT DETAILS, or visible action.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/ugc-addiction_1__creative-v2.mp4",
    type: "ugc-addiction",
  },
  {
    title: "Before and After",
    category: "UGC",
    description: "Showcase transformations and results",
    prompt:
      "Before-and-after transformation video. A single creator (@Image2, when supplied) shows a real visible before state in a matched close-up, applies/uses @Image1 only by the method explicitly shown in USER INTENT or references, then reveals the visible after state in the same setting/framing. Preserve @Image1 identity and its application method while allowing the required dispense, swipe, blend, comb, wipe, pat, or pass action. Use warm close framing, natural room tone, and a spoken testimonial limited to the visible before/after change. Do not invent ingredients, medical effects, timelines, or results beyond the visible comparison.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/before-and-after_1__creative-v2.mp4",
    type: "before-and-after",
  },
  {
    title: "Tutorial",
    category: "UGC",
    description: "Step-by-step tutorials",
    prompt:
      "Creator-led tutorial video. A single creator (@Image2, when supplied) faces the phone camera in the selected setting, keeps @Image1 clearly visible, and follows the clicked template's exact step-by-step use: pointing at visible controls/parts, operating or assembling when explicitly shown, demonstrating one technique at a time, and showing the visible result. Keep @Image1 identity-stable while it is used; do not substitute parts, UI, labels, contents, or accessories. Use medium close-up framing, calm instructive narration, natural available light, and authentic use sounds. Do not invent features, instructions, results, or claims beyond USER INTENT, PRODUCT DETAILS, or visible action.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/tutorial_1__creative-v2.mp4",
    type: "tutorial",
  },
  {
    title: "Unboxing",
    category: "UGC",
    description: "High-quality unboxing",
    prompt:
      "Premium unboxing video. Use the clicked template's exact unboxing grammar: hands or a single creator open the visible shipping box, presentation case, wrapper, tissue, doors, tray, or collector packaging; remove or reveal @Image1 and any explicitly shown included accessories/cards; then display the product in flattering natural or warm light. Preserve supplied packaging/product labels only when visible in references or USER INTENT, otherwise keep invented packaging blank. Keep @Image1 identity-stable, but do not flatten the reveal into a hold-only product presentation. Use slow deliberate pacing, tactile package foley, and the dialogue mode stated by USER INTENT: no speech for sound-design/no-reliable-speech variants, otherwise only a soft satisfied reaction.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/unboxing_1__creative-v2.mp4",
    type: "unboxing",
  },
  {
    title: "UGC Virtual Try On",
    category: "UGC",
    description: "Try before you buy",
    prompt:
      "Casual UGC virtual try-on video. A single creator (@Image2, when an avatar is supplied) presents @Image1 as the featured fashion item, accessory, or wearable in hand, on body, or on a hanger as USER INTENT requires, then uses a hard cut or simple reframing into the styled look when the template asks for a transition. For garments and footwear, show the item being worn; for bags and accessories, show it carried, held, or styled with the outfit. Preserve @Image1's supplied color, construction, labels, and branding identically across the sequence. Use handheld bedroom or closet framing, a casual spoken fit-check/styling reaction, and natural room tone. Do not invent sizing, comfort, quality, or feature claims beyond what is shown or supplied.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/ugc-virtual-try-on_1__creative-v2.mp4",
    type: "ugc-virtual-try-on",
  },
  {
    title: "Pro Virtual Try On",
    category: "Commercial",
    description: "Advanced virtual try-on",
    prompt:
      "Professional cinematic try-on montage. A model (@Image2, when supplied) is already wearing @Image1 as the featured garment or outfit, preserving its color, pattern, logo/label, fit, and construction through all cuts. Use a fashion editorial sequence of motivated architectural, urban, interior, or exterior areas named in USER INTENT rather than compressing to one room: wide establishing walks, macro fabric/zipper/logo/detail shots, profile/back views, pauses, poses, and movement. Music-led, no dialogue; do not invent fit, sizing, performance, material, or styling claims.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/pro-virtual-try-on_1__creative-v2.mp4",
    type: "pro-virtual-try-on",
  },
  {
    title: "Wild Card",
    category: "Commercial",
    description: "Unique and creative video mode for custom ideas",
    prompt:
      "Open-ended creative commercial. Preserve the clicked template's distinctive concept around @Image1: surreal props, giant elements, chase movement, food delivery, product handoff, opening, eating, or another explicit narrative payoff. Keep @Image1's supplied design, color, label, and details stable while allowing stylized surroundings, CG forms, scale changes, or genre-specific motion requested by USER INTENT. Resolve into a clean recognizable hero shot or satisfying payoff. Use bold cinematography and sound design suited to the concept, with dialogue only if short and claim-safe. Do not invent product features, ingredients, claims, or extra story beats beyond what is supplied.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/__marketing-studio/wild-card_1__creative-v2.mp4",
    type: "wild-card",
  },
];

export const adHooks: readonly PromptPreset[] = [
  {
    title: "Confetti Burst",
    category: "Stunt",
    tag: "[ confetti burst ]",
    description: "Pastel confetti explodes outward revealing the hero product.",
    prompt:
      "A covered tray is lifted into frame, the cover comes away, and a celebratory burst of pastel confetti reveals the single featured product on the tray. Keep the product unchanged and clearly visible through the slow-motion confetti. Use the selected setting, bright flattering light, and joyful energy.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/confetti-burst.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/confetti-burst.webp",
    slug: "hooks__stunt__confetti-burst",
  },
  {
    title: "Liquid Splash",
    category: "Stunt",
    tag: "[ liquid splash ]",
    description: "Macro liquid splash transitions into a product reveal.",
    prompt:
      "An extreme macro shot shows a single drop of vibrant liquid splashing into a clear glass in crisp slow motion, then the splash becomes a quick visual transition to the featured product. Treat the liquid as an abstract effect and do not imply it came from or is contained in the product unless the user explicitly says so. Use crystalline light and hyper-real macro detail.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/liquid-splash.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/liquid-splash.webp",
    slug: "hooks__stunt__liquid-splash",
  },
  {
    title: "Mid-Sentence Cut",
    category: "Stunt",
    tag: "[ mid sentence cut ]",
    description: "Opens mid-laugh, like you joined two seconds late.",
    prompt:
      "Begin with the existing creator already mid-reaction, holding the featured product and laughing or gesturing as if the audience joined two seconds late. In this opening shot, use exact user-supplied dialogue only; when none is supplied, keep the entire opening reaction nonverbal and do not invent speech. Dialogue may begin later under the selected format. Keep the selected setting, handheld phone aesthetic, and fast-cut social energy.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/mid-sentence-cut.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/mid-sentence-cut.webp",
    slug: "hooks__stunt__mid-sentence-cut",
  },
  {
    title: "Mirror Smash",
    category: "Stunt",
    tag: "[ mirror smash ]",
    description: "Tap on mirror, reflection comically shatters into VFX glass.",
    prompt:
      "The existing creator taps a mirror and the reflection safely separates into stylized CGI glass-like tiles, which immediately re-form around one unchanged featured product. Make the effect clearly virtual with no real impact, damage, or sharp debris. Keep the product's known front surface visible and use the selected setting's light.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/mirror-smash.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/mirror-smash.webp",
    slug: "hooks__stunt__mirror-smash",
  },
  {
    title: "Pop-Up Surprise",
    category: "Stunt",
    tag: "[ pop up surprise ]",
    description: "Creator pops into frame holding the hero product.",
    prompt:
      "Start on an apparently empty or still frame, then the existing creator pops up suddenly from below holding the single featured product with both hands and smiles at the camera. Use one visible person, keep the product unchanged and readable, and preserve the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/pop-up-surprise.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/pop-up-surprise.webp",
    slug: "hooks__stunt__pop-up-surprise",
  },
  {
    title: "Product Hit",
    category: "Stunt",
    tag: "[ product hit ]",
    description: "Soft prop bounces into frame, prompting a product reveal.",
    prompt:
      "A small, soft, unbranded prop bounces harmlessly onto the surface beside the existing creator, prompting a quick surprised reaction before they immediately lift the featured product into clear view. The prop must never strike the person or product. Use playful timing and preserve the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/product-hit.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/product-hit.webp",
    slug: "hooks__stunt__product-hit",
  },
  {
    title: "Pyramid Tumble",
    category: "Stunt",
    tag: "[ pyramid tumble ]",
    description: "A plain prop-box pyramid topples to reveal the product.",
    prompt:
      "A neat pyramid of identical plain, unbranded prop boxes stands in front of the single featured product. The existing creator's hand nudges one bottom box when an avatar is supplied; otherwise use one anonymous hand. The lightweight pyramid topples in satisfying slow motion, revealing the unchanged product behind it. Use crisp clack audio and the selected setting; never duplicate the featured product.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/pyramid-tumble.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/pyramid-tumble.webp",
    slug: "hooks__stunt__pyramid-tumble",
  },
  {
    title: "Random Object Mic",
    category: "Stunt",
    tag: "[ random object mic ]",
    description: "Absurd object thrust in as a mic during a casual vlog.",
    prompt:
      "During a casual vlog, a safe, ordinary, unbranded object drops gently into the existing creator's hand and they deadpan-use it as a pretend microphone while keeping the featured product clearly visible in the other hand. In this opening shot, use exact user-supplied dialogue only; when none is supplied, play the joke entirely through expression and timing without speech. Dialogue may begin in a later body shot.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/random-object-mic.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/random-object-mic.webp",
    slug: "hooks__stunt__random-object-mic",
  },
  {
    title: "Vertical Drop",
    category: "Stunt",
    tag: "[ vertical drop ]",
    description: "Camera plummets straight down and snaps focus on the hero.",
    prompt:
      "The camera rapidly descends from a wide overhead view and stops above the single featured product, perfectly centered and unchanged, then snaps into sharp focus. Create the impact entirely through camera movement, a restrained whoosh, and precise focus; never move, drop, or strike the product. Use the selected setting beneath it.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/vertical-drop.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/vertical-drop.webp",
    slug: "hooks__stunt__vertical-drop",
  },
  {
    title: "Whip Pan Reveal",
    category: "Stunt",
    tag: "[ whip pan reveal ]",
    description: "Fast whip-pan lands on the creator holding the product.",
    prompt:
      "Use a fast whip-pan across the selected setting, ending on the existing creator holding the featured product toward the camera with its main surface clear. Use motion blur only during the pan, then settle into sharp focus with snappy energetic pacing. Do not introduce a stranger or a second visible speaker.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/whip-pan-reveal.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/whip-pan-reveal.webp",
    slug: "hooks__stunt__whip-pan-reveal",
  },
  {
    title: "Eye Contact Hold",
    category: "Subtle",
    tag: "[ eye contact hold ]",
    description: "Unbroken eye contact for the full first three seconds.",
    prompt:
      "The existing creator holds the featured product visibly at chest level and maintains calm, unbroken eye contact with the camera for the first three seconds, followed by a small natural smile. Use minimal movement, no invented spoken or mouthed words, and flattering light that belongs to the selected setting.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/eye-contact-hold.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/eye-contact-hold.webp",
    slug: "hooks__subtle__eye-contact-hold",
  },
  {
    title: "Hand Reach",
    category: "Subtle",
    tag: "[ hand reach ]",
    description: "A single hand slowly enters and picks up the hero product.",
    prompt:
      "The featured product rests unchanged on a surface in the selected setting. The existing creator's hand slowly enters from the right when an avatar is supplied; otherwise use one anonymous hand. It pauses, then carefully lifts the product into a warm pool of light while keeping its known main surface visible. Keep this complete opening shot nonverbal with cinematic shallow focus.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/hand-reach.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/hand-reach.webp",
    slug: "hooks__subtle__hand-reach",
  },
  {
    title: "Interview",
    category: "Subtle",
    tag: "[ interview ]",
    description: "Off-camera interviewer asks the creator about the product.",
    prompt:
      "Frame the existing creator as the sole visible interview subject with the featured product already in hand. Use an off-camera interviewer question only when USER INTENT supplies its exact words. Otherwise imply the interview through the creator's off-lens eyeline and nonverbal reaction; do not invent an interviewer voice or answer in the opening shot. On-camera dialogue may begin in a later body shot. Never add another visible person or unrelated brand reference.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/interview.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/interview.webp",
    slug: "hooks__subtle__interview",
  },
  {
    title: "Page Turn",
    category: "Subtle",
    tag: "[ page turn ]",
    description: "A journal page-turn transitions to the hero product.",
    prompt:
      "Use a top-down view of an open journal with blank or purely decorative pages and optional pressed flowers. The existing creator's hand turns the page when an avatar is supplied; otherwise use one anonymous hand. Use that movement as a match-cut transition to the single featured product in a clean hero frame. Do not place the physical product inside the book or generate readable handwriting. Use warm ambience and quiet paper-turn audio.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/page-turn.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/page-turn.webp",
    slug: "hooks__subtle__page-turn",
  },
  {
    title: "Quiet Stare",
    category: "Subtle",
    tag: "[ quiet stare ]",
    description: "Steady eye contact, slow blink, tiny smile.",
    prompt:
      "The existing creator sits almost perfectly still in the selected setting, holding the featured product visibly while maintaining direct eye contact. Use only a slow blink and the beginning of a small smile in the final beat. Keep movement minimal with a gentle ambient room tone and no invented speech.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/quiet-stare.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/quiet-stare.webp",
    slug: "hooks__subtle__quiet-stare",
  },
  {
    title: "Slow Reveal",
    category: "Subtle",
    tag: "[ slow reveal ]",
    description: "Camera drifts past blurred props, racks focus to the hero.",
    prompt:
      "The camera drifts past a few neutral, out-of-focus foreground shapes in the selected setting and gradually pulls focus onto the unchanged featured product in a clean pool of light. Props must remain unbranded and must not imply unsupported ingredients or use. Use quiet ambient sound and no dialogue.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/slow-reveal.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/slow-reveal.webp",
    slug: "hooks__subtle__slow-reveal",
  },
  {
    title: "Spicy",
    category: "Subtle",
    tag: "[ spicy close-up ]",
    description: "Beauty or fashion close-up pulls back to the product.",
    prompt:
      "For beauty, jewelry, or fashion creative, start with an elegant close-up of the relevant visible styling detail, then pull back into selfie framing as the existing creator brings the featured product clearly into view. For any other product type, begin on a close-up of the product's own visible material detail instead. Avoid sexualized framing, body claims, or invented product use.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/spicy.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/spicy.webp",
    slug: "hooks__subtle__spicy-close-up",
  },
  {
    title: "Voiceover First",
    category: "Subtle",
    tag: "[ voiceover first ]",
    description: "Calm out-of-focus shot opens, racks focus by second 3.",
    prompt:
      "Begin on a calm, deliberately out-of-focus view of the selected setting, then rack focus by second three onto the featured product in a crisp hero position. Add voiceover only when USER INTENT supplies its exact text; when none is supplied, the complete opening shot contains calm ambient sound and absolutely no voice or spoken words. On-camera dialogue may begin after the rack-focus hook. Keep the mood reflective and premium.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/voiceover-first.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/voiceover-first.webp",
    slug: "hooks__subtle__voiceover-first",
  },
  {
    title: "Whisper Confession",
    category: "Subtle",
    tag: "[ whisper confession ]",
    description: "Close, ASMR-style confidential product reaction.",
    prompt:
      "In the selected setting, the existing creator holds the featured product visibly and leans closer to the camera with a small smile. Include one quiet confidential line only when USER INTENT supplies its exact words; otherwise keep the complete opening shot nonverbal with a soft reaction, meaningful pause, and intimate ASMR-style ambience. On-camera dialogue may begin in a later body shot.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/whisper-confession.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/whisper-confession.webp",
    slug: "hooks__subtle__whisper-confession",
  },
  {
    title: "Window Look",
    category: "Subtle",
    tag: "[ window look ]",
    description: "Pensive side profile by a rain-streaked window.",
    prompt:
      "Show the existing creator in a pensive side profile looking through a window or transparent boundary that belongs naturally to the selected setting, with the featured product visible in hand or on a nearby safe surface. If the setting has no plausible boundary, keep the side-profile pause while looking across the setting instead. Never invent a second room, sill, unsafe surface, or location change. They exhale and slowly turn toward the camera. Use a restrained camera push, setting-appropriate light, a contemplative mood, and no dialogue in the opening shot.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/window-look.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/hooks/window-look.webp",
    slug: "hooks__subtle__window-look",
  },
];

export const adSettings: readonly PromptPreset[] = [
  {
    title: "Balcony",
    category: "Realistic",
    tag: "[ balcony ]",
    description: "Sunny urban balcony with potted plants",
    prompt:
      "Small urban apartment balcony in late-afternoon sun, with potted herbs, trailing vines, a folded throw, and a compact bistro table. Warm light reflects from the neighboring buildings, creating a relaxed lived-in atmosphere. Keep all props neutral and leave a clear foreground area for the featured product or creator.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/balcony.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/balcony.webp",
    slug: "settings__realistic__balcony",
  },
  {
    title: "Beach",
    category: "Realistic",
    tag: "[ beach ]",
    description: "Coastline at golden hour with soft warm light",
    prompt:
      "Golden-hour coastline with soft turquoise waves lapping at fine sand, one piece of driftwood, footprints fading toward the surf, and warm low sun at the edge of frame. Use gentle wave ambience and leave an uncluttered area near the waterline for the featured product or creator.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/beach.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/beach.webp",
    slug: "settings__realistic__beach",
  },
  {
    title: "Bed Room",
    category: "Realistic",
    tag: "[ bed room ]",
    description: "On bed or propped against pillows, soft window light",
    prompt:
      "Relaxed bedroom with a softly unmade bed, layered pillows, cozy natural textures, and gentle window or bedside-lamp light. The atmosphere should feel like an honest morning routine or evening wind-down, with a clear area on the bed or bedside surface for the featured product or creator.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/bedroom-setting.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/bedroom-setting.webp",
    slug: "settings__realistic__bedroom",
  },
  {
    title: "Cafe",
    category: "Realistic",
    tag: "[ cafe ]",
    description: "Window seat with ambient cafe sounds",
    prompt:
      "Cozy independent cafe window seat with a warm wood table, latte with simple leaf art, an open blank notebook, and a laptop. Sunlight angles through the window as gentle steam rises, with soft cafe chatter in the background. Keep branding and readable screen or notebook text out of view.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/cafe.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/cafe.webp",
    slug: "settings__realistic__cafe",
  },
  {
    title: "Garden",
    category: "Realistic",
    tag: "[ garden ]",
    description: "Lush sunlit garden with dappled greenery",
    prompt:
      "Sunlit private garden in late spring with lush foliage, wildflowers in soft focus, a small woven picnic blanket, and a simple ceramic vase on the grass. Dappled light filters through the leaves while a gentle breeze moves the plants and birdsong fills the background.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/garden.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/garden.webp",
    slug: "settings__realistic__garden",
  },
  {
    title: "Gym",
    category: "Realistic",
    tag: "[ gym ]",
    description: "Moody premium gym with neon accents",
    prompt:
      "Modern premium gym with a workout bench in the foreground, neatly arranged strength equipment in the background, clean rubber flooring, and bright overhead light with restrained cool-blue accents. The environment should feel active and recently used without implying that the featured product provides fitness, performance, or recovery benefits.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/gym.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/gym.webp",
    slug: "settings__realistic__gym",
  },
  {
    title: "Kitchen",
    category: "Realistic",
    tag: "[ kitchen ]",
    description: "Counter or breakfast bar with morning daylight",
    prompt:
      "Bright modern kitchen focused on a clean counter or breakfast bar in soft morning daylight. Include a neutral coffee cup, subtle cookware, and minimal everyday details in the background, with warm highlights and an uncluttered surface reserved for the featured product or creator.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/kitchen.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/kitchen.webp",
    slug: "settings__realistic__kitchen",
  },
  {
    title: "Library",
    category: "Realistic",
    tag: "[ library ]",
    description: "Warm library nook with golden lamp light",
    prompt:
      "Quiet old library nook with tall wooden shelves, rows of worn books, and a brass desk lamp casting a warm pool of light onto a wooden table with an open blank journal. Add subtle dust motes and a hushed ambient room tone while keeping book titles and page text unreadable.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/library.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/library.webp",
    slug: "settings__realistic__library",
  },
  {
    title: "Rooftop Pool",
    category: "Realistic",
    tag: "[ rooftop pool ]",
    description: "Luxury rooftop infinity pool at golden hour",
    prompt:
      "Luxury rooftop infinity pool at golden hour, with calm aquamarine water reflecting a sweeping skyline, a folded plush towel, a chilled unbranded drink, and a teak deck chair. Soft warm sunlight falls across the deck, leaving a clean foreground position for the featured product or creator.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/rooftop-pool.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/rooftop-pool.webp",
    slug: "settings__realistic__rooftop-pool",
  },
  {
    title: "Studio White",
    category: "Realistic",
    tag: "[ studio white ]",
    description: "Clean cyclorama white seamless backdrop",
    prompt:
      "Clean seamless white cyclorama studio with a soft key light from the left, gentle fill from the right, and a faint natural floor shadow. Keep the background neutral, evenly exposed, and free of visible equipment, text, branding, or decorative props so the featured product or creator remains the clear focus.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/studio-white.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/studio-white.webp",
    slug: "settings__realistic__studio-white",
  },
  {
    title: "Airplane Wing",
    category: "Unrealistic",
    tag: "[ airplane wing ]",
    description: "Surreal mid-flight scene above the clouds",
    prompt:
      "Clearly surreal, impossible mid-flight scene on the broad wing of a passenger airplane high above bright white clouds, with blue sky, strong wind, and distant engine ambience. Provide a stable visual area near the fuselage for the featured product or existing creator, and present the entire scene as fantasy rather than a real or repeatable activity.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/airplane.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/airplane.webp",
    slug: "settings__unrealistic__airplane-wing",
  },
  {
    title: "Cloud Castle",
    category: "Unrealistic",
    tag: "[ cloud castle ]",
    description: "Floating marble castle on pastel clouds",
    prompt:
      "Surreal white marble fantasy castle floating on pastel pink-and-lavender clouds high above the world, with soft sun rays, ornate towers, and a broad balcony suitable for the featured product or creator. Use a luminous dreamlike palette with no readable flags, crests, or signage.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/cloud-castle.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/cloud-castle.webp",
    slug: "settings__unrealistic__cloud-castle",
  },
  {
    title: "Desert Mirage",
    category: "Unrealistic",
    tag: "[ desert mirage ]",
    description: "Endless dunes at burning sunset",
    prompt:
      "Endless rolling desert dunes at a vivid sunset, with surreal heat shimmer on the horizon, a trail of footprints, and an uncluttered patch of sand for the featured product or creator. Use saturated orange and violet light while keeping the landscape dreamlike and free of readable signs or unrelated objects.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/desert-mirage.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/desert-mirage.webp",
    slug: "settings__unrealistic__desert-mirage",
  },
  {
    title: "Jungle Canopy",
    category: "Unrealistic",
    tag: "[ jungle canopy ]",
    description: "High in tropical jungle canopy at dawn",
    prompt:
      "Dense tropical jungle canopy at dawn, with mist rolling between giant ferns and vines, a few distant birds, and dappled gold-green light filtering through the leaves. Include a stable wooden platform as a clear hero area for the featured product or creator, surrounded by lush but non-obscuring foliage.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/jungle-canopy.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/jungle-canopy.webp",
    slug: "settings__unrealistic__jungle-canopy",
  },
  {
    title: "Neon Cyberpunk City",
    category: "Unrealistic",
    tag: "[ neon cyberpunk city ]",
    description: "Rain-slick cyberpunk street at night",
    prompt:
      "Rain-slick cyberpunk city street at night with tall abstract neon panels in pink, cyan, and yellow, subtle holographic light, and reflections shimmering across wet pavement. Use cinematic depth and an open central path for the featured product or creator. Neon elements must contain abstract symbols only, with no readable words, logos, or real-world brand marks.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/neon-cyberpunk-city.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/neon-cyberpunk-city.webp",
    slug: "settings__unrealistic__neon-cyberpunk-city",
  },
  {
    title: "Skyscraper Rooftop",
    category: "Unrealistic",
    tag: "[ skyscraper rooftop ]",
    description: "Surreal rooftop helipad above a twilight city",
    prompt:
      "Clearly surreal skyscraper rooftop helipad at twilight, with the city glittering far below, clean helipad markings, and light mist around the protected perimeter. Keep the featured product or existing creator centered well inside the safe helipad area, never standing on or leaning over an exposed ledge. Use dramatic cinematic depth without presenting risky behavior.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/skyscraper-rooftop.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/skyscraper-rooftop.webp",
    slug: "settings__unrealistic__rooftop",
  },
  {
    title: "Space Station",
    category: "Unrealistic",
    tag: "[ space station ]",
    description: "Zero-G inside a sleek space station window",
    prompt:
      "Interior of a sleek modern space station with a large curved window showing Earth below, soft cool LED lighting, brushed-metal panels, and faint starlight reflections. Leave a clear zero-gravity hero area where the featured product can float gently or the existing creator can appear, with no readable control labels or agency logos.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/space-station.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/space-station.webp",
    slug: "settings__unrealistic__space-station",
  },
  {
    title: "Tiny Reviewer",
    category: "Unrealistic",
    tag: "[ tiny reviewer ]",
    description: "15cm-tall person next to a full-size product",
    prompt:
      "Surreal tabletop-scale world built around one full-size featured product. When an avatar is supplied, show that same person at approximately 15 cm tall beside the unchanged product, reacting to its scale without climbing on, opening, or altering it. Keep ordinary room details in the background to make the impossible size difference immediately clear.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/tine-review.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/tine-review.webp",
    slug: "settings__unrealistic__tiny-reviewer",
  },
  {
    title: "Underwater",
    category: "Unrealistic",
    tag: "[ underwater ]",
    description: "Deep-blue cinematic underwater with godrays",
    prompt:
      "Cinematic deep-blue underwater environment with sun rays cutting through clear water, tiny bubbles drifting upward, and distant fish silhouettes. Keep the featured product suspended weightlessly with its known main surface facing the camera, or provide clear space for the existing creator. Use a premium dreamlike look without rotating or deforming the product.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/underwater.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/underwater.webp",
    slug: "settings__unrealistic__underwater",
  },
  {
    title: "Volcano Rim",
    category: "Unrealistic",
    tag: "[ volcano rim ]",
    description: "Active volcano rim with glowing lava",
    prompt:
      "Clearly surreal active-volcano landscape viewed from a broad, stable rock platform above a glowing crater. Lava bubbles in the distance while smoke and red light move through the scene. Keep the featured product and existing creator centered well inside the stable platform and safely separated from the crater; never place either on a ledge, sill, exposed edge, or unstable rock. Present the environment as impossible cinematic fantasy rather than real or repeatable behavior.",
    previewUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/volcano-rim.mp4",
    imageUrl:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/_ugc_studio/settings/volcano-rim.webp",
    slug: "settings__unrealistic__volcano-rim",
  },
];

export const galleryTemplates: readonly GalleryTemplate[] = [
  {
    type: "ugc",
    category: "UGC",
    templateName: "Creator Style",
    title: "UGC 01",
    description: "Realistic social media videos",
    videoName: "ugc_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld phone-shot UGC testimonial in a warm walk-in closet with shelves behind her: the young woman holds the blue NOVA handled tumbler with gold star logo, amber lid, clear straw, and visible handle very close to the lens. She keeps the tumbler large in the foreground, speaks with animated selfie expressions and free-hand gestures, tilts it to show the star and lid, grips the handle in the final beat, then takes a clear visible sip through the already-inserted straw. Natural selfie crop, slight handheld sway, room tone, no captions or overlays.",
    slug: "ugc-01",
    templateKey: "tpl-ugc-01",
    productReference: "product-images/tpl-ugc-01__product.png",
    imageReference: "character-images/tpl-ugc-01__character.png",
  },
  {
    type: "ugc",
    category: "UGC",
    templateName: "Creator Style",
    title: "UGC 02",
    description: "Realistic social media videos",
    videoName: "ugc_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second creator video in an indoor warm wood-paneled racket room, not an outdoor court: a young woman in a lime tennis dress presents the burgundy-purple LUMA racket close to the phone, cuts to a wider full-body side stance against the wood backdrop, completes one visible practice-swing arc with the racket before returning to a tight selfie close-up, and brings the racket face back toward the lens. Spoken recommendation about the visible colour, balance, and grip; natural room tone, no captions.",
    slug: "ugc-02",
    templateKey: "tpl-ugc-02",
    productReference: "product-images/tpl-ugc-02__product.png",
    imageReference: "character-images/tpl-ugc-02__character.png",
  },
  {
    type: "ugc",
    category: "UGC",
    templateName: "Creator Style",
    title: "UGC 03",
    description: "Realistic social media videos",
    videoName: "ugc_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second bright-bedroom selfie UGC: a young woman repeatedly brings a clear phone case filled with glitter, smiley faces, tiny dinosaur charms, and duck charms into extreme close-up until it nearly fills the frame. She tilts and rocks the case so the loose pieces visibly slide, reacts with delight, then holds the case beside her face for the final close-up. Playful spoken reaction, gentle handheld sway, room tone, no overlays.",
    slug: "ugc-03",
    templateKey: "tpl-ugc-03",
    productReference: "product-images/tpl-ugc-03__product.png",
    imageReference: "character-images/tpl-ugc-03__character.png",
  },
  {
    type: "this-gadget-saved-me",
    category: "TikTok",
    templateName: "This Gadget Saved Me",
    title: "This Gadget Saved Me 01",
    description: "Turn product features into a creator-led recommendation",
    videoName: "this-gadget-saved-me_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld selfie recommendation inside a glass observation corridor overlooking an active volcanic lava field outside the windows: a young woman looks overheated, wipes her forehead, reveals the dark blue EMBER handheld fan with black grille and lime flame label, holds it toward her face, and smiles in relief as the lava glows safely beyond the glass. Short spoken line that the mini fan helped her cool down; keep the corridor glass, reflections, and environmental ambience visible.",
    slug: "this-gadget-saved-me-01",
    templateKey: "tpl-this-gadget-saved-me-01",
    productReference: "product-images/tpl-this-gadget-saved-me-01__product.png",
    imageReference: "character-images/tpl-this-gadget-saved-me-01__character.png",
  },
  {
    type: "this-gadget-saved-me",
    category: "TikTok",
    templateName: "This Gadget Saved Me",
    title: "This Gadget Saved Me 02",
    description: "Turn product features into a creator-led recommendation",
    videoName: "this-gadget-saved-me_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second rainy-day selfie outside modern shops: a young woman reacts to sudden rain, holds up a structured lavender mini handbag, visibly opens and converts the bag into a matching umbrella canopy, then walks under the opened canopy while keeping the bag/umbrella identity clear. Spoken creator recommendation explaining the bag-and-umbrella transformation; do not replace the conversion with a hold-only bag shot.",
    slug: "this-gadget-saved-me-02",
    templateKey: "tpl-this-gadget-saved-me-02",
    productReference: "product-images/tpl-this-gadget-saved-me-02__product.png",
    imageReference: "character-images/tpl-this-gadget-saved-me-02__character.png",
  },
  {
    type: "this-gadget-saved-me",
    category: "TikTok",
    templateName: "This Gadget Saved Me",
    title: "This Gadget Saved Me 03",
    description: "Turn product features into a creator-led recommendation",
    videoName: "this-gadget-saved-me_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld creator demo in a bright modern living room: open on empty pet bowls and scattered kibble beside a golden retriever, then the young woman points out the olive-green automatic feeder. Show the feeder dispensing or presenting kibble, the dog eating from the bowl, and the creator reacting while the feeder remains visible. Spoken recommendation with home ambience; keep the problem and feeder payoff clear.",
    slug: "this-gadget-saved-me-03",
    templateKey: "tpl-this-gadget-saved-me-03",
    productReference: "product-images/tpl-this-gadget-saved-me-03__product.png",
    imageReference: "character-images/tpl-this-gadget-saved-me-03__character.png",
  },
  {
    type: "giant-figure",
    category: "UGC",
    templateName: "Giant Figure",
    title: "Giant Figure 01",
    description: "Oversized, scroll-stopping product moments",
    videoName: "giant-figure_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld UGC reveal in a bright designer gallery room: a curly red-haired young woman presents a small blue superhero-style figure with orange eyes very close to camera, steps back to reveal an enormous identical blue figure behind her, points out its mask, jacket, boots, and tiny companion, then ends on a tight close-up of her hands clipping the small figure charm onto her blue jacket. Excited direct-to-camera sales pitch, soft gallery light, no extra variants.",
    slug: "giant-figure-01",
    templateKey: "tpl-giant-figure-01",
    productReference: "product-images/tpl-giant-figure-01__product.png",
    imageReference: "character-images/tpl-giant-figure-01__character.png",
  },
  {
    type: "giant-figure",
    category: "UGC",
    templateName: "Giant Figure",
    title: "Giant Figure 02",
    description: "Oversized, scroll-stopping product moments",
    videoName: "giant-figure_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second creator reveal inside an indoor lobby with warm wood walls and skylight daylight: a young woman holds a miniature purple LUMA cosmetic bottle, reframes to a building-height duplicate inside the lobby, pulls out or points to the mint applicator, compares cap, label, and applicator details between the small and giant purple versions, and reacts in disbelief. Energetic spoken promotion over indoor ambience.",
    slug: "giant-figure-02",
    templateKey: "tpl-giant-figure-02",
    productReference: "product-images/tpl-giant-figure-02__product.png",
    imageReference: "character-images/tpl-giant-figure-02__character.png",
  },
  {
    type: "giant-figure",
    category: "UGC",
    templateName: "Giant Figure",
    title: "Giant Figure 03",
    description: "Oversized, scroll-stopping product moments",
    videoName: "giant-figure_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second creator video in an industrial concrete-and-glass showroom: a young man holds a small glossy green thorny-vine desk lamp, walks beside a room-height identical lamp with the same curved stem and droplet shade, touches the giant stem, then compares both sizes in frame. Direct-to-camera product pitch with showroom ambience; preserve the green lamp shape and scale-only change.",
    slug: "giant-figure-03",
    templateKey: "tpl-giant-figure-03",
    productReference: "product-images/tpl-giant-figure-03__product.png",
    imageReference: "character-images/tpl-giant-figure-03__character.png",
  },
  {
    type: "unboxing-virtual-try-on",
    category: "UGC",
    templateName: "Unboxing Virtual Try-On",
    title: "Unboxing Virtual Try-On 01",
    description: "Unbox and try on in one take",
    videoName: "unboxing-virtual-try-on_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second gym UGC unboxing and try-on filmed as a normal phone camera, with no phone UI overlay: a young woman pulls a folded pale-blue athletic set from a blue EMBER/Lume shopping bag, presents the fabric close to camera, hard-cuts into wearing the matching crop top and cycling shorts, then poses and performs one squat. Spoken review about the visible colour and fit; preserve the bag reveal and hard cut.",
    slug: "unboxing-virtual-try-on-01",
    templateKey: "tpl-unboxing-virtual-try-on-01",
    productReference: "product-images/tpl-unboxing-virtual-try-on-01__product.png",
    imageReference: "character-images/tpl-unboxing-virtual-try-on-01__character.png",
  },
  {
    type: "unboxing-virtual-try-on",
    category: "UGC",
    templateName: "Unboxing Virtual Try-On",
    title: "Unboxing Virtual Try-On 02",
    description: "Unbox and try on in one take",
    videoName: "unboxing-virtual-try-on_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second UGC unboxing on a pastel covered walkway: a young man opens an opaque black-and-orange KINETIQ/Base Camp cardboard box with top flap and tissue, not a clear plastic or acrylic display case, lifts out a red-and-pale-lavender baseball cap, shows the two-tone crown, brim, and patch details close to camera, then hard-cuts to a standing outfit wearing the cap along the walkway. Spoken recommendation about the visible colour and outdoor styling; keep the box and cap close-ups clear.",
    slug: "unboxing-virtual-try-on-02",
    templateKey: "tpl-unboxing-virtual-try-on-02",
    productReference: "product-images/tpl-unboxing-virtual-try-on-02__product.png",
    imageReference: "character-images/tpl-unboxing-virtual-try-on-02__character.png",
  },
  {
    type: "unboxing-virtual-try-on",
    category: "UGC",
    templateName: "Unboxing Virtual Try-On",
    title: "Unboxing Virtual Try-On 03",
    description: "Unbox and try on in one take",
    videoName: "unboxing-virtual-try-on_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second UGC reveal for a green Orbit hoodie: a young woman presents and opens a clear red display case, reveals the folded green hoodie inside, shows front embroidery, sleeve detail, and back detail in close-ups, then hard-cuts into wearing the hoodie and poses. Excited spoken unboxing review; align to the supplied green hoodie, not a red skeleton hoodie, and preserve the red case opening.",
    slug: "unboxing-virtual-try-on-03",
    templateKey: "tpl-unboxing-virtual-try-on-03",
    productReference: "product-images/tpl-unboxing-virtual-try-on-03__product.png",
    imageReference: "character-images/tpl-unboxing-virtual-try-on-03__character.png",
  },
  {
    type: "unboxing-asmr",
    category: "UGC",
    templateName: "Unboxing ASMR",
    title: "Unboxing ASMR 01",
    description: "Satisfying ASMR unboxing experiences",
    videoName: "unboxing-asmr_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second close-mic ASMR unboxing at a glass table in an eclectic loft: a young man keeps a large microphone centered beside a pastel Cloud Chew box, taps the box, opens a tray of six colorful round confections, lifts a lavender piece close to the lens, tastes it, and presents the tray. Soft sparse commentary plus close-mic tapping, tray, package, and eating sounds.",
    slug: "unboxing-asmr-01",
    templateKey: "tpl-unboxing-asmr-01",
    productReference: "product-images/tpl-unboxing-asmr-01__product.png",
    imageReference: "character-images/tpl-unboxing-asmr-01__character.png",
  },
  {
    type: "unboxing-asmr",
    category: "UGC",
    templateName: "Unboxing ASMR",
    title: "Unboxing ASMR 02",
    description: "Satisfying ASMR unboxing experiences",
    videoName: "unboxing-asmr_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second tabletop ASMR unboxing in a bright minimalist apartment: a young man speaks softly into a centered black microphone, removes the lid from a black PIXL box, lifts out a black handheld game console horizontally with the vivid gradient screen facing camera, presents it close, and clicks its controls in macro. Soft voice, packaging foley, and crisp button-click audio.",
    slug: "unboxing-asmr-02",
    templateKey: "tpl-unboxing-asmr-02",
    productReference: "product-images/tpl-unboxing-asmr-02__product.png",
    imageReference: "character-images/tpl-unboxing-asmr-02__character.png",
  },
  {
    type: "unboxing-asmr",
    category: "UGC",
    templateName: "Unboxing ASMR",
    title: "Unboxing ASMR 03",
    description: "Satisfying ASMR unboxing experiences",
    videoName: "unboxing-asmr_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second close-mic unboxing at a wooden desk in a softly lit bedroom: a young woman taps the white NIMBUS/Aera box near a large black microphone, lifts a silver-white spherical orb from foam, sets it onto the circular base, then activates the warm ring light with an orb-to-base close-up. Whispered commentary with taps, foam, handling, and activation ASMR.",
    slug: "unboxing-asmr-03",
    templateKey: "tpl-unboxing-asmr-03",
    productReference: "product-images/tpl-unboxing-asmr-03__product.png",
    imageReference: "character-images/tpl-unboxing-asmr-03__character.png",
  },
  {
    type: "virtual-try-on-sneakers",
    category: "UGC",
    templateName: "Virtual Try-On Sneakers",
    title: "Virtual Try-On Sneakers 01",
    description: "Virtual sneaker try-on videos",
    videoName: "virtual-try-on-sneakers_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second bedroom or industrial-studio sneaker try-on: a young woman holds pale-blue running shoes very close to the phone, hard-cuts to a floor-level worn-shoe close-up, stands in a cream fitted top and light-blue tennis skirt, poses, then pushes both worn shoes toward the lens for the final beat. Spoken styling reaction focused on the visible shoe design; no captions.",
    slug: "virtual-try-on-sneakers-01",
    templateKey: "tpl-virtual-try-on-sneakers-01",
    productReference: "product-images/tpl-virtual-try-on-sneakers-01__product.png",
    imageReference: "character-images/tpl-virtual-try-on-sneakers-01__character.png",
  },
  {
    type: "virtual-try-on-sneakers",
    category: "UGC",
    templateName: "Virtual Try-On Sneakers",
    title: "Virtual Try-On Sneakers 02",
    description: "Virtual sneaker try-on videos",
    videoName: "virtual-try-on-sneakers_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second pastel-room UGC clip with a woman and Cavalier spaniel: she holds tiny black-and-white sneakers toward the lens, uses a hand-cover transition, shows the dog walking in all four matching shoes, kneels to adjust a lace or strap, and ends on a close dog portrait. Playful spoken styling narration; keep the pet walk and adjustment beat clear.",
    slug: "virtual-try-on-sneakers-02",
    templateKey: "tpl-virtual-try-on-sneakers-02",
    productReference: "product-images/tpl-virtual-try-on-sneakers-02__product.png",
    imageReference: "character-images/tpl-virtual-try-on-sneakers-02__character.png",
  },
  {
    type: "virtual-try-on-sneakers",
    category: "UGC",
    templateName: "Virtual Try-On Sneakers",
    title: "Virtual Try-On Sneakers 03",
    description: "Virtual sneaker try-on videos",
    videoName: "virtual-try-on-sneakers_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second curtain-studio fit-check starting on a floor-level close-up of green-and-burgundy split-toe shoes being worn: use a hand-cover transition into the full outfit with an emerald green jacket, matching cropped trousers, and cream crop top, alternate full-body studio poses and shoe close-ups against olive curtains and a wood floor, then end with the shoes angled toward the lens. Spoken styling reaction calling the split-toe detail unusual but chic; do not switch to a black outfit or beige bedroom.",
    slug: "virtual-try-on-sneakers-03",
    templateKey: "tpl-virtual-try-on-sneakers-03",
    productReference: "product-images/tpl-virtual-try-on-sneakers-03__product.png",
    imageReference: "character-images/tpl-virtual-try-on-sneakers-03__character.png",
  },
  {
    type: "couple-sharing-at-home",
    category: "TikTok",
    templateName: "Couple Sharing At Home",
    title: "Couple Sharing At Home 01",
    description: "A couple sharing the product at home",
    videoName: "couple-sharing-at-home_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld home ad in a sunny modern living room: a young woman opens the green Gutsy Bears pouch, removes and eats a heart gummy, passes one to a young man, shows the gummies in a white bowl, and the couple relax together on an orange sofa sharing the open pouch. Light two-person dialogue about the visible berry gummies; do not keep the pouch sealed.",
    slug: "couple-sharing-at-home-01",
    templateKey: "tpl-couple-sharing-at-home-01",
    productReference: "product-images/tpl-couple-sharing-at-home-01__product.png",
    imageReference: "character-images/tpl-couple-sharing-at-home-01__character.png",
  },
  {
    type: "couple-sharing-at-home",
    category: "TikTok",
    templateName: "Couple Sharing At Home",
    title: "Couple Sharing At Home 02",
    description: "A couple sharing the product at home",
    videoName: "couple-sharing-at-home_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second home UGC sequence focused on a purple Luma pocket game console: a seated woman plays and shows the lit screen and controls, passes the device to a man, close-ups show his hands pressing buttons during gameplay, and the pair continue playing together on a navy sofa. Casual couple dialogue about the visible pocket size, screen, and buttons.",
    slug: "couple-sharing-at-home-02",
    templateKey: "tpl-couple-sharing-at-home-02",
    productReference: "product-images/tpl-couple-sharing-at-home-02__product.png",
    imageReference: "character-images/tpl-couple-sharing-at-home-02__character.png",
  },
  {
    type: "couple-sharing-at-home",
    category: "TikTok",
    templateName: "Couple Sharing At Home",
    title: "Couple Sharing At Home 03",
    description: "A couple sharing the product at home",
    videoName: "couple-sharing-at-home_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld sneaker-sharing clip in a bright blue-and-white living room: a young man helps a young woman put on chunky neon-green knit sneakers, tight shots show the shoe sliding on and being adjusted, then they test a visible bounce/cushion moment and stand together reacting. Playful couple dialogue; do not keep the shoes unworn or sealed.",
    slug: "couple-sharing-at-home-03",
    templateKey: "tpl-couple-sharing-at-home-03",
    productReference: "product-images/tpl-couple-sharing-at-home-03__product.png",
    imageReference: "character-images/tpl-couple-sharing-at-home-03__character.png",
  },
  {
    type: "selfie-testimonial",
    category: "TikTok",
    templateName: "Selfie Testimonial",
    title: "Selfie Testimonial 01",
    description: "Authentic selfie-style testimonials",
    videoName: "selfie-testimonial_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second close handheld testimonial in a metallic glass-and-steel industrial room with teal and orange accent lighting: a young man holds dark EMBER over-ear headphones beside his face, puts them on while seated, turns for a tight ear-cup close-up showing the lime label, removes them to his neck, and gives a thumbs-up. Spoken pitch limited to visible design and wearing reaction; no unrelated headphone brand, room, or color drift.",
    slug: "selfie-testimonial-01",
    templateKey: "tpl-selfie-testimonial-01",
    productReference: "product-images/tpl-selfie-testimonial-01__product.png",
    imageReference: "character-images/tpl-selfie-testimonial-01__character.png",
  },
  {
    type: "selfie-testimonial",
    category: "TikTok",
    templateName: "Selfie Testimonial",
    title: "Selfie Testimonial 02",
    description: "Authentic selfie-style testimonials",
    videoName: "selfie-testimonial_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second mint-and-orange balcony-kitchen selfie: a young woman with a short dark bob and bangs presents a large orange-and-lavender translucent butterfly claw clip with a gold hinge, lifts her hair into a twist, secures it, rotates to reveal macro close-ups of the translucent wings and teeth, then returns to camera. Spoken testimonial about the visible clip design and secure hold; keep the colorful kitchen backdrop and do not change the clip to mint or white.",
    slug: "selfie-testimonial-02",
    templateKey: "tpl-selfie-testimonial-02",
    productReference: "product-images/tpl-selfie-testimonial-02__product.png",
    imageReference: "character-images/tpl-selfie-testimonial-02__character.png",
  },
  {
    type: "selfie-testimonial",
    category: "TikTok",
    templateName: "Selfie Testimonial",
    title: "Selfie Testimonial 03",
    description: "Authentic selfie-style testimonials",
    videoName: "selfie-testimonial_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second apartment selfie testimonial: a young woman wears green-and-maroon Orbit over-ear headphones, taps an ear cup while speaking, turns in profile, removes and presents the headphones close to camera, then puts them back on and gives a thumbs-up. Spoken reaction limited to the visible pads and design; no unrelated cap, brand, or color drift.",
    slug: "selfie-testimonial-03",
    templateKey: "tpl-selfie-testimonial-03",
    productReference: "product-images/tpl-selfie-testimonial-03__product.png",
    imageReference: "character-images/tpl-selfie-testimonial-03__character.png",
  },
  {
    type: "direct-to-camera",
    category: "TikTok",
    templateName: "Direct-to-Camera",
    title: "Direct-to-Camera 01",
    description: "Creator speaking straight to camera",
    videoName: "direct-to-camera_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second direct-to-camera pitch in a warm shelf-lined room: a curly red-haired young woman in a blue striped top presents the blue NOVA earbud charging case with gold trim and a tiny amber music-control screen, rotates it for close-ups of the front screen, back, and side, taps the visible screen, and holds the closed case toward the lens. Spoken explanation of the visible screen control and glossy blue finish; do not swap to a white or pink case.",
    slug: "direct-to-camera-01",
    templateKey: "tpl-direct-to-camera-01",
    productReference: "product-images/tpl-direct-to-camera-01__product.png",
    imageReference: "character-images/tpl-direct-to-camera-01__character.png",
  },
  {
    type: "direct-to-camera",
    category: "TikTok",
    templateName: "Direct-to-Camera",
    title: "Direct-to-Camera 02",
    description: "Creator speaking straight to camera",
    videoName: "direct-to-camera_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second tabletop creator video in a dim upscale bedroom: a young man leans toward a small deep-purple desktop robot with teal LED face beside its open blue-and-white box, taps it as the LED face changes, gently tips and rights it, then lifts it beside the open box. Excited spoken pitch about the visible glow and animated face; keep the body purple and LED teal.",
    slug: "direct-to-camera-02",
    templateKey: "tpl-direct-to-camera-02",
    productReference: "product-images/tpl-direct-to-camera-02__product.png",
    imageReference: "character-images/tpl-direct-to-camera-02__character.png",
  },
  {
    type: "direct-to-camera",
    category: "TikTok",
    templateName: "Direct-to-Camera",
    title: "Direct-to-Camera 03",
    description: "Creator speaking straight to camera",
    videoName: "direct-to-camera_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second seated table candy demo in a green-lit room: a young man unwraps or opens a bright-green sour candy, tastes the green stick at the table, presents the package close to camera, the lights briefly dim to reveal a glowing green tongue, then he smiles with both candy and wrapper visible. Energetic spoken pitch about the visible sour candy and glow effect.",
    slug: "direct-to-camera-03",
    templateKey: "tpl-direct-to-camera-03",
    productReference: "product-images/tpl-direct-to-camera-03__product.png",
    imageReference: "character-images/tpl-direct-to-camera-03__character.png",
  },
  {
    type: "secret-hack-reveal",
    category: "TikTok",
    templateName: "Secret Hack Reveal",
    title: "Secret Hack Reveal 01",
    description: "Reveal a clever product hack",
    videoName: "secret-hack-reveal_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second kitchen hack video: a young woman fills the silver VORTX blender with leafy greens and fruit, preserves the front logo/control layout, presses two visible controls for PRO mode, shows a clear blending vortex, pours the green smoothie into a tall glass, and presents the result. Fast spoken tutorial with appliance and pouring sounds.",
    slug: "secret-hack-reveal-01",
    templateKey: "tpl-secret-hack-reveal-01",
    productReference: "product-images/tpl-secret-hack-reveal-01__product.png",
    imageReference: "character-images/tpl-secret-hack-reveal-01__character.png",
  },
  {
    type: "secret-hack-reveal",
    category: "TikTok",
    templateName: "Secret Hack Reveal",
    title: "Secret Hack Reveal 02",
    description: "Reveal a clever product hack",
    videoName: "secret-hack-reveal_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second bathroom beauty hack: a young woman in a blue robe treats the amber perfume bottle as the hero product and a moisturizer as a supporting prop, applies cream to her wrist, sprays the perfume onto the moisturized wrist without rubbing, then smells the wrist. Calm spoken step-by-step tip; keep the perfume bottle and moisturizer visually separate.",
    slug: "secret-hack-reveal-02",
    templateKey: "tpl-secret-hack-reveal-02",
    productReference: "product-images/tpl-secret-hack-reveal-02__product.png",
    imageReference: "character-images/tpl-secret-hack-reveal-02__character.png",
  },
  {
    type: "secret-hack-reveal",
    category: "TikTok",
    templateName: "Secret Hack Reveal",
    title: "Secret Hack Reveal 03",
    description: "Reveal a clever product hack",
    videoName: "secret-hack-reveal_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second desk-lamp hack in a warm wood-paneled home office: a young man points to a pale-blue circular ring lamp on a flexible stem, gives a thumbs-up, then macro shots show a fingertip sliding across the top ring as the light visibly brightens and softens before he reacts to camera. Spoken tutorial explaining the touch-slider dimmer.",
    slug: "secret-hack-reveal-03",
    templateKey: "tpl-secret-hack-reveal-03",
    productReference: "product-images/tpl-secret-hack-reveal-03__product.png",
    imageReference: "character-images/tpl-secret-hack-reveal-03__character.png",
  },
  {
    type: "crush-test",
    category: "Commercial",
    templateName: "Crush Test",
    title: "Crush Test 01",
    description: "Satisfying crush and durability tests",
    videoName: "crush-test_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second hands-only warm industrial tabletop durability reveal: a blue Nova candy pouch is frozen inside a clear ice block; hands/forearms only sweep a blowtorch flame across it until the package is exposed, lift the pouch, tear it open, and pour amber gem-shaped candies into a palm. Sound-design and foley only; no face, no torso, no mouth movement, no dialogue.",
    slug: "crush-test-01",
    templateKey: "tpl-crush-test-01",
    productReference: "product-images/tpl-crush-test-01__product.png",
    imageReference: "character-images/tpl-crush-test-01__character.png",
  },
  {
    type: "crush-test",
    category: "Commercial",
    templateName: "Crush Test",
    title: "Crush Test 02",
    description: "Satisfying crush and durability tests",
    videoName: "crush-test_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second hands-only industrial tabletop stress test: a burgundy music-production pad/controller sits in a stainless tray while hands heat it with a blowtorch and pour liquid over it, then lift, towel-dry, rotate, and press its multicolor pads in macro to prove operation. Dramatic music and bell-like accents only; no face, no visible speaker, no dialogue.",
    slug: "crush-test-02",
    templateKey: "tpl-crush-test-02",
    productReference: "product-images/tpl-crush-test-02__product.png",
    imageReference: "character-images/tpl-crush-test-02__character.png",
  },
  {
    type: "crush-test",
    category: "Commercial",
    templateName: "Crush Test",
    title: "Crush Test 03",
    description: "Satisfying crush and durability tests",
    videoName: "crush-test_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second hands-only workshop drop-and-reassembly test: hands hold a pink hair dryer, drop it onto a concrete floor so the nozzle separates, gather the pieces, reconnect the attachment with a visible snap, and power on the rebuilt dryer close to camera. Rhythmic sound-design only; no face, no mouth movement, no dialogue.",
    slug: "crush-test-03",
    templateKey: "tpl-crush-test-03",
    productReference: "product-images/tpl-crush-test-03__product.png",
    imageReference: "character-images/tpl-crush-test-03__character.png",
  },
  {
    type: "hyper-motion",
    category: "Commercial",
    templateName: "Hyper Motion",
    title: "Hyper Motion 01",
    description: "High-energy product motion bursts",
    videoName: "hyper-motion_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second product-led CG beverage commercial: a whole orange bursts into slices and juice, citrus wedges race through glossy macro splashes, orange and lime fruit spin into a vortex, and the glass bottle of Tropical Elixir emerges among floating citrus for a final hero shot. Music only, no face, no presenter, no spoken CTA.",
    slug: "hyper-motion-01",
    templateKey: "tpl-hyper-motion-01",
    productReference: "product-images/tpl-hyper-motion-01__product.png",
    imageReference: "character-images/tpl-hyper-motion-01__character.png",
  },
  {
    type: "hyper-motion",
    category: "Commercial",
    templateName: "Hyper Motion",
    title: "Hyper Motion 02",
    description: "High-energy product motion bursts",
    videoName: "hyper-motion_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second stylized CG Fruite chocolate-bar ad: mango cubes, berries, kiwi, and pistachios fly through a pink-purple landscape; an anonymous hand briefly holds a partially unwrapped bar to reveal exposed chocolate and inclusions, macro droplets bead over the wrapper, and the Fruite package resolves in a fruit-filled hero shot. Upbeat music only, no dialogue.",
    slug: "hyper-motion-02",
    templateKey: "tpl-hyper-motion-02",
    productReference: "product-images/tpl-hyper-motion-02__product.png",
    imageReference: null,
  },
  {
    type: "hyper-motion",
    category: "Commercial",
    templateName: "Hyper Motion",
    title: "Hyper Motion 03",
    description: "High-energy product motion bursts",
    videoName: "hyper-motion_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second macro CG candy ad in a lush green set: red, orange, and pink sugar-coated gummies burst through mist and fruit, a Chew pouch appears among passion fruit and dragon fruit, extreme close-ups show sugar crystals and gummy surfaces, and a silent final presenter/tabletop hero keeps the pack visible. Upbeat music only, no spoken CTA.",
    slug: "hyper-motion-03",
    templateKey: "tpl-hyper-motion-03",
    productReference: "product-images/tpl-hyper-motion-03__product.png",
    imageReference: "character-images/tpl-hyper-motion-03__character.png",
  },
  {
    type: "camera-pov",
    category: "TikTok",
    templateName: "Camera POV",
    title: "Camera POV 01",
    description: "Immersive point-of-view product moments",
    videoName: "camera-pov_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second fixed fisheye security-camera view over a white table in a colourful modern room, with only REC/CAM-style overlay and no filenames or @Image labels: a man opens and pours a pale-pink Slay strawberry drink from its can into a tall glass, exits, a capuchin monkey climbs up and drinks, and the man returns to catch it. Humorous claim-safe voice-over about the visible drink thief; no purchase CTA and no captions, subtitles, quoted-text overlays, or overlay text except the REC/CAM UI.",
    slug: "camera-pov-01",
    templateKey: "tpl-camera-pov-01",
    productReference: "product-images/tpl-camera-pov-01__product.png",
    imageReference: "character-images/tpl-camera-pov-01__character.png",
  },
  {
    type: "camera-pov",
    category: "TikTok",
    templateName: "Camera POV",
    title: "Camera POV 02",
    description: "Immersive point-of-view product moments",
    videoName: "camera-pov_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second fixed fisheye security-camera angle in a bright high-rise living room: a man opens a green Juicitos bag and pours orange snack pieces into a bowl on the table, leaves, a golden retriever approaches and eats, and the man returns to catch the dog. Humorous voice-over only; keep the same open bag and bowl visible, no live dialogue.",
    slug: "camera-pov-02",
    templateKey: "tpl-camera-pov-02",
    productReference: "product-images/tpl-camera-pov-02__product.png",
    imageReference: "character-images/tpl-camera-pov-02__character.png",
  },
  {
    type: "camera-pov",
    category: "TikTok",
    templateName: "Camera POV",
    title: "Camera POV 03",
    description: "Immersive point-of-view product moments",
    videoName: "camera-pov_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second fixed fisheye living-room security view: a pink Wisp Crisp snack bag stands beside a bowl on a sculptural glass table; a man exits, a golden retriever approaches, tips the bag open, spills pale round crisps across the tabletop, and the man returns. Claim-safe voice-over only; preserve the table/bowl layout and no purchase-link CTA.",
    slug: "camera-pov-03",
    templateKey: "tpl-camera-pov-03",
    productReference: "product-images/tpl-camera-pov-03__product.png",
    imageReference: "character-images/tpl-camera-pov-03__character.png",
  },
  {
    type: "classic-meets-modern",
    category: "TikTok",
    templateName: "Classic Meets Modern",
    title: "Classic Meets Modern 01",
    description: "Blend timeless and contemporary styles",
    videoName: "classic-meets-modern_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second surreal baroque product film: gloved hands present the pink Slay strawberry drink can in a candlelit salon, a luminous cloud pass moves it between hands, a seated retro-classical presenter holds it beside busts and red velvet, then the can appears giant and floating over a palace courtyard pedestal. Poetic voice-over only; reduce talking-head behavior and keep the can label facing camera.",
    slug: "classic-meets-modern-01",
    templateKey: "tpl-classic-meets-modern-01",
    productReference: "product-images/tpl-classic-meets-modern-01__product.png",
    imageReference: "character-images/tpl-classic-meets-modern-01__character.png",
  },
  {
    type: "classic-meets-modern",
    category: "TikTok",
    templateName: "Classic Meets Modern",
    title: "Classic Meets Modern 02",
    description: "Blend timeless and contemporary styles",
    videoName: "classic-meets-modern_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second surreal renaissance product film: peach-and-lavender over-ear headphones float between reaching hands in luminous painted clouds, then a sharply dressed figure in a peach-and-lavender period-modern suit examines them in a pastel grand hall while attendants remain in the background, and the headphones hover over a velvet cushion in the final hero shot. Poetic voice-over only; preserve the examiner/attendant cast and do not collapse the film into one on-camera speaker.",
    slug: "classic-meets-modern-02",
    templateKey: "tpl-classic-meets-modern-02",
    productReference: "product-images/tpl-classic-meets-modern-02__product.png",
    imageReference: "character-images/tpl-classic-meets-modern-02__character.png",
  },
  {
    type: "classic-meets-modern",
    category: "TikTok",
    templateName: "Classic Meets Modern",
    title: "Classic Meets Modern 03",
    description: "Blend timeless and contemporary styles",
    videoName: "classic-meets-modern_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second surreal classical product film: a candlelit renaissance woman holds the Picklehaus dill-pickle jar, it floats between hands before a sunlit cloud portal, a seated nobleman presents it among busts, and the final shot is a product-only close-up hovering over a red velvet cushion in a marble courtyard with the label facing camera. Poetic voice-over only.",
    slug: "classic-meets-modern-03",
    templateKey: "tpl-classic-meets-modern-03",
    productReference: "product-images/tpl-classic-meets-modern-03__product.png",
    imageReference: "character-images/tpl-classic-meets-modern-03__character.png",
  },
  {
    type: "mess-to-fresh",
    category: "TikTok",
    templateName: "Mess to Fresh",
    title: "Mess to Fresh 01",
    description: "From messy to fresh transformations",
    videoName: "mess-to-fresh_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second close cleaning demo on a cream sofa: fingers indicate a dark paw-shaped mix of coffee, mud, and hair, a black-and-yellow handheld upholstery extractor actively mists and makes slow wet extraction passes, dirty water is visible in the nozzle, the same-angle stain disappears, and the device rests on the clean cushion. Instructional voice-over only; no mouth cue.",
    slug: "mess-to-fresh-01",
    templateKey: "tpl-mess-to-fresh-01",
    productReference: "product-images/tpl-mess-to-fresh-01__product.png",
    imageReference: "character-images/tpl-mess-to-fresh-01__character.png",
  },
  {
    type: "mess-to-fresh",
    category: "TikTok",
    templateName: "Mess to Fresh",
    title: "Mess to Fresh 02",
    description: "From messy to fresh transformations",
    videoName: "mess-to-fresh_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second dusty travertine/stone countertop cleaning tutorial: a hand traces through dusty streaks on the counter, sprays blue glass cleaner, wipes vertically and across with a white cloth, dry-buffs the same surface, and ends with the bottle on the clean counter. Spoken two-pass cleaning instructions with spray and wiping foley; use countertop, not a window pane.",
    slug: "mess-to-fresh-02",
    templateKey: "tpl-mess-to-fresh-02",
    productReference: "product-images/tpl-mess-to-fresh-02__product.png",
    imageReference: "character-images/tpl-mess-to-fresh-02__character.png",
  },
  {
    type: "mess-to-fresh",
    category: "TikTok",
    templateName: "Mess to Fresh",
    title: "Mess to Fresh 03",
    description: "From messy to fresh transformations",
    videoName: "mess-to-fresh_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second tabletop sneaker-cleaning demonstration: keep the first six seconds hands-only in macro as a dirty blue-and-white sneaker toe is sprayed from a white Sneaker Cleaner bottle, scrubbed with a small brush, and wiped clean; only the final beat may show the presenter beside the clean pair and bottle in warm window light. Step-by-step voice-over, no early face-led pitch.",
    slug: "mess-to-fresh-03",
    templateKey: "tpl-mess-to-fresh-03",
    productReference: "product-images/tpl-mess-to-fresh-03__product.png",
    imageReference: "character-images/tpl-mess-to-fresh-03__character.png",
  },
  {
    type: "mystery-box",
    category: "Commercial",
    templateName: "Mystery Box",
    title: "Mystery Box 01",
    description: "Suspenseful mystery box reveals",
    videoName: "mystery-box_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld street mystery-box reveal on a busy pedestrian shopping street: an unseen seller offers a young man in a yellow number-12 jersey cash or a white-and-lime EMBER box with matching tissue, he chooses the box, opens the tissue, and lifts out a futuristic grey hard-shell backpack/device with cyan illuminated accents. Brief live dialogue for the choice and surprised reaction; keep the box/tissue styling clear.",
    slug: "mystery-box-01",
    templateKey: "tpl-mystery-box-01",
    productReference: "product-images/tpl-mystery-box-01__product.png",
    imageReference: "character-images/tpl-mystery-box-01__character.png",
  },
  {
    type: "mystery-box",
    category: "Commercial",
    templateName: "Mystery Box",
    title: "Mystery Box 02",
    description: "Suspenseful mystery box reveals",
    videoName: "mystery-box_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld plaza mystery-box clip with two visible people: one young man offers another cash or an orange Kinetiq box, the recipient takes the box, opens the lid and purple tissue, and a compact white-and-black drone rises out and hovers beside his face as both react. Short live dialogue asks the choice and celebrates the reveal; preserve the two-person street interaction.",
    slug: "mystery-box-02",
    templateKey: "tpl-mystery-box-02",
    productReference: "product-images/tpl-mystery-box-02__product.png",
    imageReference: "character-images/tpl-mystery-box-02__character.png",
  },
  {
    type: "mystery-box",
    category: "Commercial",
    templateName: "Mystery Box",
    title: "Mystery Box 03",
    description: "Suspenseful mystery box reveals",
    videoName: "mystery-box_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second handheld sidewalk mystery-box reveal: a young man offers a blonde woman cash or a grey box outside an industrial storefront, she chooses the box, opens it, discovers an oversized rainbow swirl lollipop, lifts it out, and smiles at camera. Brief live dialogue asks the choice and records her surprised reaction; avoid extra cash emphasis beyond the opening choice.",
    slug: "mystery-box-03",
    templateKey: "tpl-mystery-box-03",
    productReference: "product-images/tpl-mystery-box-03__product.png",
    imageReference: "character-images/tpl-mystery-box-03__character.png",
  },
  {
    type: "reboxing",
    category: "Commercial",
    templateName: "Reboxing",
    title: "Reboxing 01",
    description: "Repackaging and reboxing reveals",
    videoName: "reboxing_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second first-person hands-only retail display stocking film: hands place blue, green, and silver NOVA glass drink bottles onto initially sparse warm wood shelves, moving from a few bottles to tightly packed rows inside the display cabinet; macro views show condensation, labels, and caps before the final stocked-shelf hero. Foley-led track only; no face, no mouth movement, no dialogue.",
    slug: "reboxing-01",
    templateKey: "tpl-reboxing-01",
    productReference: "product-images/tpl-reboxing-01__product.png",
    imageReference: "character-images/tpl-reboxing-01__character.png",
  },
  {
    type: "reboxing",
    category: "Commercial",
    templateName: "Reboxing",
    title: "Reboxing 02",
    description: "Repackaging and reboxing reveals",
    videoName: "reboxing_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second first-person hands-only refrigerator stocking sequence: hands fill an empty white fridge with JELI fruit-marmalade jars in red, orange, yellow, green, and dark flavours, cut to macro label close-ups, reveal shelves packed in orderly rows, then close the stainless door. Upbeat music only; no presenter, no visible face, no dialogue.",
    slug: "reboxing-02",
    templateKey: "tpl-reboxing-02",
    productReference: "product-images/tpl-reboxing-02__product.png",
    imageReference: "character-images/tpl-reboxing-02__character.png",
  },
  {
    type: "reboxing",
    category: "Commercial",
    templateName: "Reboxing",
    title: "Reboxing 03",
    description: "Repackaging and reboxing reveals",
    videoName: "reboxing_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second first-person hands-only freezer-stocking film: hands place yellow, green, and pink MOMO mochi-ice-cream boxes into an empty blue-lit drawer and shelves, arrange many packs in rows, show a macro package window with pastel mochi, then close the stocked freezer. Upbeat music and freezer foley only; no face or dialogue.",
    slug: "reboxing-03",
    templateKey: "tpl-reboxing-03",
    productReference: "product-images/tpl-reboxing-03__product.png",
    imageReference: "character-images/tpl-reboxing-03__character.png",
  },
  {
    type: "tv-spot",
    category: "Commercial",
    templateName: "TV Spot",
    title: "TV Spot 01",
    description: "Authentic stories, amplified",
    videoName: "tv-spot_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second cinematic travel-style TV spot on a Mediterranean coast: a young man in an orange shirt and straw hat drinks espresso at a cliffside cafe, a young woman in matching warm tones arrives by bicycle, the couple smile and leave together, and an aerial shot of a terracotta-roofed seaside town ends with the exact title card COTE LIBRE. Music only; no spoken or mouthed dialogue.",
    slug: "tv-spot-01",
    templateKey: "tpl-tv-spot-01",
    productReference: "product-images/tpl-tv-spot-01__product.png",
    imageReference: "character-images/tpl-tv-spot-01__character.png",
  },
  {
    type: "tv-spot",
    category: "Commercial",
    templateName: "TV Spot",
    title: "TV Spot 02",
    description: "Authentic stories, amplified",
    videoName: "tv-spot_2__creative-v2.mp4",
    prompt:
      "Silent vertical 8-second upbeat poolside beverage commercial: non-identifiable adult friends in floral swimwear enjoy orange KINETIQ iced tea soda, toast cans and peach-filled glasses in a turquoise resort pool, and show orange can macro hero shots with condensation. Frame the cast as hands, backs, profiles, cropped shoulders, or distant group silhouettes; avoid face close-ups and avoid recreating any recognizable individual from the avatar reference. Nobody speaks, mouths words, narrates, lip-syncs, faces camera for a line, or acts as a spokesperson. The final shot is only an overhead graphic title-card pool layout with exactly visible readable text: Reach for ice cold KINETIQ. Keep this end-card text visual-only; do not convert it into voiceover, speech, or a quoted CTA.",
    slug: "tv-spot-02",
    templateKey: "tpl-tv-spot-02",
    productReference: "product-images/tpl-tv-spot-02__product.png",
    imageReference: "character-images/tpl-tv-spot-02__character.png",
  },
  {
    type: "tv-spot",
    category: "Commercial",
    templateName: "TV Spot",
    title: "TV Spot 03",
    description: "Authentic stories, amplified",
    videoName: "tv-spot_3__creative-v2.mp4",
    prompt:
      "Silent vertical 8-second cinematic ORBIT cookie ad: a green wrapper sits beside a coffee, a young woman walks through an office/campus surrounded by floating message and social notification icons, exits into daylight, tears a filled cookie open in macro, and shares the snack with a young man outdoors. Music-led only: nobody speaks, mouths words, narrates, lip-syncs, faces camera for a line, or says a tagline. Preserve the wrapper opening, notification graphics, outdoor share beat, and product-first story without turning it into talking-head dialogue or inventing an ORBIT slogan.",
    slug: "tv-spot-03",
    templateKey: "tpl-tv-spot-03",
    productReference: "product-images/tpl-tv-spot-03__product.png",
    imageReference: "character-images/tpl-tv-spot-03__character.png",
  },
  {
    type: "ugc-addiction",
    category: "UGC",
    templateName: "UGC Favorite Loop",
    title: "UGC Favorite Loop 01",
    description: "Repeat-use favorite product reaction",
    videoName: "ugc-addiction_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second selfie UGC in a sunlit loft with a terracotta sofa: a curly red-haired young woman opens the blue Nova pouch with gold star logo, removes one amber gem-shaped candy piece, tastes it with a delighted smile, then lifts the open pouch close to the lens so the logo and front window stay readable. Fast playful spoken reaction about the visible soft candy texture and flavor; keep it to normal tasting, no addiction, warning, or overconsumption language, and do not keep the pouch sealed.",
    slug: "ugc-addiction-01",
    templateKey: "tpl-ugc-addiction-01",
    productReference: "product-images/tpl-ugc-addiction-01__product.png",
    imageReference: "character-images/tpl-ugc-addiction-01__character.png",
  },
  {
    type: "ugc-addiction",
    category: "UGC",
    templateName: "UGC Favorite Loop",
    title: "UGC Favorite Loop 02",
    description: "Repeat-use favorite product reaction",
    videoName: "ugc-addiction_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second close creator video in a warm high-rise living room at sunset: a brunette woman leans toward camera, holds the purple Luma pouch clearly, pours round purple fruit pieces into a white bowl on a low table, tastes one piece with a pleased reaction, then brings the pouch back toward camera. Excited spoken reaction about the visible round pieces and juicy-looking texture; keep it to normal tasting with no addiction, warning, or overconsumption language.",
    slug: "ugc-addiction-02",
    templateKey: "tpl-ugc-addiction-02",
    productReference: "product-images/tpl-ugc-addiction-02__product.png",
    imageReference: "character-images/tpl-ugc-addiction-02__character.png",
  },
  {
    type: "ugc-addiction",
    category: "UGC",
    templateName: "UGC Favorite Loop",
    title: "UGC Favorite Loop 03",
    description: "Repeat-use favorite product reaction",
    videoName: "ugc-addiction_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second direct-to-camera UGC hydration favorite in a warm modern kitchen: an anonymous young man starts with the green-and-gold Aera bottle in the foreground, takes a quick sip from a clear glass, sets the glass down, touches the bottle cap, gives a thumbs-up, and presents the bottle close to camera so its round front detail and green label stay clear. Energetic spoken pitch about the visible bottle design and everyday hydration moment; no screen or camera overlay, no celebrity/public-figure resemblance, and no addiction or overuse language.",
    slug: "ugc-addiction-03",
    templateKey: "tpl-ugc-addiction-03",
    productReference: "product-images/tpl-ugc-addiction-03__product.png",
    imageReference: "character-images/tpl-ugc-addiction-03__character.png",
  },
  {
    type: "before-and-after",
    category: "UGC",
    templateName: "Before and After",
    title: "Before and After 01",
    description: "Showcase transformations and results",
    videoName: "before-and-after_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second bathroom hair-care before/after in matched close-ups: the same young woman in a teal-and-burgundy jacket shows long wet dark hair with silver highlights and a towel, presents the blue EMBER treatment bottle, then parts the wet hair and shows a clear macro shot of the glass pipette/dropper tip touching the scalp so drops land at the roots. After the required scalp-dropper close-up, she combs through wet strands in macro close-ups, then reveals the same framing with visibly smooth glossy straight hair and holds the bottle. Spoken tutorial only; keep the matched before/after hair states clear, do not skip or replace the scalp-dropper application with only holding or combing, and do not add a purchase CTA.",
    slug: "before-and-after-01",
    templateKey: "tpl-before-and-after-01",
    productReference: "product-images/tpl-before-and-after-01__product.png",
    imageReference: "character-images/tpl-before-and-after-01__character.png",
  },
  {
    type: "before-and-after",
    category: "UGC",
    templateName: "Before and After",
    title: "Before and After 02",
    description: "Showcase transformations and results",
    videoName: "before-and-after_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second warm-room beauty before/after: a young man points at a dull-looking cheek, presents a small gold sculptural cosmetic balm, performs one visible cheek swipe, blends with fingertips, then turns in the same angle to show an immediate glow before holding the gold product close. Spoken reaction about the visible one-swipe upgrade; do not keep the product unused.",
    slug: "before-and-after-02",
    templateKey: "tpl-before-and-after-02",
    productReference: "product-images/tpl-before-and-after-02__product.png",
    imageReference: "character-images/tpl-before-and-after-02__character.png",
  },
  {
    type: "before-and-after",
    category: "UGC",
    templateName: "Before and After",
    title: "Before and After 03",
    description: "Showcase transformations and results",
    videoName: "before-and-after_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second sunlit bathroom skincare before/after: a young woman shows redness and textured skin, dispenses pink glow toner from the tall translucent bottle onto a cotton pad, wipes and pats her face, reveals hydrated smooth-looking skin in matched framing, then presents the bottle. Spoken testimonial about the visible refreshed look; preserve dispensing and cotton-pad use.",
    slug: "before-and-after-03",
    templateKey: "tpl-before-and-after-03",
    productReference: "product-images/tpl-before-and-after-03__product.png",
    imageReference: "character-images/tpl-before-and-after-03__character.png",
  },
  {
    type: "tutorial",
    category: "UGC",
    templateName: "Tutorial",
    title: "Tutorial 01",
    description: "Step-by-step tutorials",
    videoName: "tutorial_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second bathroom tutorial: a young woman in a pink wrap dress presents a pink-and-silver sonic facial tool, then makes visible contact passes in sequence: slow upward cheek passes, side-to-side forehead strokes, gentle under-eye movement, and neck movement, before showing glowing skin. Detailed spoken usage instructions mention only visible buzzing/heat cues; no captions, subtitles, or floating text.",
    slug: "tutorial-01",
    templateKey: "tpl-tutorial-01",
    productReference: "product-images/tpl-tutorial-01__product.png",
    imageReference: "character-images/tpl-tutorial-01__character.png",
  },
  {
    type: "tutorial",
    category: "UGC",
    templateName: "Tutorial",
    title: "Tutorial 02",
    description: "Step-by-step tutorials",
    videoName: "tutorial_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second minimalist hair tutorial: a woman with glasses presents a silver French hair pin close to camera, gathers her long brown hair, twists it upward into a roll, slides the pin down through the twist, then turns fully around so the finished bun is shown from behind with the pin visibly locking the twist. Calm spoken instructions explain grip, twist, and insertion.",
    slug: "tutorial-02",
    templateKey: "tpl-tutorial-02",
    productReference: "product-images/tpl-tutorial-02__product.png",
    imageReference: "character-images/tpl-tutorial-02__character.png",
  },
  {
    type: "tutorial",
    category: "UGC",
    templateName: "Tutorial",
    title: "Tutorial 03",
    description: "Step-by-step tutorials",
    videoName: "tutorial_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second bright-kitchen blender tutorial: a young woman presents a dark-green glass-jar blender, adds orange pieces, greens, and liquid into the jar, locks the lid, turns the single front knob, blends a smooth green drink, pours it or holds a full glass toward camera. Spoken review praises the visible one-knob control and glass jar; preserve the ingredient and blending steps.",
    slug: "tutorial-03",
    templateKey: "tpl-tutorial-03",
    productReference: "product-images/tpl-tutorial-03__product.png",
    imageReference: "character-images/tpl-tutorial-03__character.png",
  },
  {
    type: "unboxing",
    category: "UGC",
    templateName: "Unboxing",
    title: "Unboxing 01",
    description: "High-quality unboxing",
    videoName: "unboxing_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second top-down dark jewellery unboxing on a graphite stone tabletop: two hands open a black EMBER book-style box, unfold its doors to reveal a dark insert with neon green bat/cloud artwork, lift a fine silver key pendant necklace, display it in a palm, and lay the chain neatly beside the open box. Silent foley/typing-like sound design only; no face, no mouth movement, no dialogue, final nonverbal product hero; no red box, white satin, or heart necklace.",
    slug: "unboxing-01",
    templateKey: "tpl-unboxing-01",
    productReference: "product-images/tpl-unboxing-01__product.png",
    imageReference: "character-images/tpl-unboxing-01__character.png",
  },
  {
    type: "unboxing",
    category: "UGC",
    templateName: "Unboxing",
    title: "Unboxing 02",
    description: "High-quality unboxing",
    videoName: "unboxing_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second seated lap-level unboxing in a dim luxury bedroom: a young man opens a large cream shipping box on his lap, removes a beige presentation case, opens it to reveal a refined watch set, tilts the case until the watches fill the frame, and examines the details. One brief soft spoken reaction only; creator face secondary to the case/product close-up, with package foley.",
    slug: "unboxing-02",
    templateKey: "tpl-unboxing-02",
    productReference: "product-images/tpl-unboxing-02__product.png",
    imageReference: "character-images/tpl-unboxing-02__character.png",
  },
  {
    type: "unboxing",
    category: "UGC",
    templateName: "Unboxing",
    title: "Unboxing 03",
    description: "High-quality unboxing",
    videoName: "unboxing_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second hands-only tabletop toy unboxing: hands open a turquoise illustrated Frog Friends box, peel back white paper, lift out a glossy green frog character with pink cheeks and crown-like accents, rotate it, and arrange colourful collector cards and stickers around the figure. Quiet rhythmic sound-design only; face never visible, no mouth movement, no dialogue or CTA speech.",
    slug: "unboxing-03",
    templateKey: "tpl-unboxing-03",
    productReference: "product-images/tpl-unboxing-03__product.png",
    imageReference: "character-images/tpl-unboxing-03__character.png",
  },
  {
    type: "ugc-virtual-try-on",
    category: "UGC",
    templateName: "UGC Virtual Try On",
    title: "UGC Virtual Try On 01",
    description: "Try before you buy",
    videoName: "ugc-virtual-try-on_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second bedroom virtual try-on: start with close creator/outfit energy, then briefly show a black satin top and black-and-white striped mini skirt on hangers while she wears sleepwear, hard-cut into the outfit with bright-yellow tights and amber sunglasses, step back, turn, pose, and return close to camera. Spoken fit reaction focused on the stripes-and-yellow-tights styling.",
    slug: "ugc-virtual-try-on-01",
    templateKey: "tpl-ugc-virtual-try-on-01",
    productReference: "product-images/tpl-ugc-virtual-try-on-01__product.png",
    imageReference: "character-images/tpl-ugc-virtual-try-on-01__character.png",
  },
  {
    type: "ugc-virtual-try-on",
    category: "UGC",
    templateName: "UGC Virtual Try On",
    title: "UGC Virtual Try On 02",
    description: "Try before you buy",
    videoName: "ugc-virtual-try-on_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second bedroom fashion UGC: a young woman in a coordinated dark-red leather look holds a structured red leather handbag toward camera, rotates it to show the handle and silver clasp, steps back for a full-body modeling beat while carrying the bag at her side, then returns for a final close-up. Spoken testimonial limited to the visible rich colour, shape, and clasp.",
    slug: "ugc-virtual-try-on-02",
    templateKey: "tpl-ugc-virtual-try-on-02",
    productReference: "product-images/tpl-ugc-virtual-try-on-02__product.png",
    imageReference: "character-images/tpl-ugc-virtual-try-on-02__character.png",
  },
  {
    type: "ugc-virtual-try-on",
    category: "UGC",
    templateName: "UGC Virtual Try On",
    title: "UGC Virtual Try On 03",
    description: "Try before you buy",
    videoName: "ugc-virtual-try-on_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second casual bedroom outfit transition: a red-haired young woman in a yellow/white star-print top setup reacts to an interruption, hard-cuts into the top styled with camouflage trousers and red boots, then turns to show the back and poses. Casual spoken fit-check describes the look as chaotic but workable; preserve the interruption, camo trousers, red boots, and back turn.",
    slug: "ugc-virtual-try-on-03",
    templateKey: "tpl-ugc-virtual-try-on-03",
    productReference: "product-images/tpl-ugc-virtual-try-on-03__product.png",
    imageReference: "character-images/tpl-ugc-virtual-try-on-03__character.png",
  },
  {
    type: "pro-virtual-try-on",
    category: "Commercial",
    templateName: "Pro Virtual Try On",
    title: "Pro Virtual Try On 01",
    description: "Advanced virtual try-on",
    videoName: "pro-virtual-try-on_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second cinematic fashion montage in a contemporary art museum: a woman walks through a vast skylit atrium wearing a bronze-black sequin halter top and black trousers, passes an information kiosk, studies a book, moves through a warm museum cafe, and reads inside an elevator. Dark editorial gaze and poses, wide architecture plus tight garment details. Music only; no speech, no lip movement, no CTA line.",
    slug: "pro-virtual-try-on-01",
    templateKey: "tpl-pro-virtual-try-on-01",
    productReference: "product-images/tpl-pro-virtual-try-on-01__product.png",
    imageReference: "character-images/tpl-pro-virtual-try-on-01__character.png",
  },
  {
    type: "pro-virtual-try-on",
    category: "Commercial",
    templateName: "Pro Virtual Try On",
    title: "Pro Virtual Try On 02",
    description: "Advanced virtual try-on",
    videoName: "pro-virtual-try-on_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second cinematic activewear film: a woman runs through a futuristic city plaza wearing an orange-and-lavender zip crop top, matching lavender shorts, and a pink/lavender cap that remains on her head in every wide, running, and pose shot; alternate aerial/wide plaza shots with macro zipper and fabric details, then track running and city-overlook poses. Upbeat instrumental music only; no spoken line or lip movement.",
    slug: "pro-virtual-try-on-02",
    templateKey: "tpl-pro-virtual-try-on-02",
    productReference: "product-images/tpl-pro-virtual-try-on-02__product.png",
    imageReference: "character-images/tpl-pro-virtual-try-on-02__character.png",
  },
  {
    type: "pro-virtual-try-on",
    category: "Commercial",
    templateName: "Pro Virtual Try On",
    title: "Pro Virtual Try On 03",
    description: "Advanced virtual try-on",
    videoName: "pro-virtual-try-on_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second indoor editorial fashion montage in an elegant wood-paneled arched lobby: preserve this beat order as a woman walks along the paneled wall, macro shots show the white-and-green cropped zip jacket, burgundy ruffled mini skirt, and green chain bag, then she poses in the arched corridor and turns for full-body hero shots. She wears green slouchy leg warmers or boots with heeled shoes. Music only; no dialogue; do not shift to alleys, neon rooms, or downtown streets.",
    slug: "pro-virtual-try-on-03",
    templateKey: "tpl-pro-virtual-try-on-03",
    productReference: "product-images/tpl-pro-virtual-try-on-03__product.png",
    imageReference: "character-images/tpl-pro-virtual-try-on-03__character.png",
  },
  {
    type: "wild-card",
    category: "Commercial",
    templateName: "Wild Card",
    title: "Wild Card 01",
    description: "Unique and creative video mode for custom ideas",
    videoName: "wild-card_1__creative-v2.mp4",
    prompt:
      "Vertical 8-second surreal candy commercial at sunset: a young woman moves and spars playfully beside three smooth towering translucent red, purple, and yellow candy columns on a palm-lined street, not gummy-bear or character shapes; macro candy spheres explode around her, then she presents the supplied bright pouch for the final hero shot. Brief neutral voice line over stylized sound design; avoid stale Chew naming if the product image differs.",
    slug: "wild-card-01",
    templateKey: "tpl-wild-card-01",
    productReference: "product-images/tpl-wild-card-01__product.png",
    imageReference: "character-images/tpl-wild-card-01__character.png",
  },
  {
    type: "wild-card",
    category: "Commercial",
    templateName: "Wild Card",
    title: "Wild Card 02",
    description: "Unique and creative video mode for custom ideas",
    videoName: "wild-card_2__creative-v2.mp4",
    prompt:
      "Vertical 8-second surreal JELI marmalade chase film: a young man runs down a city street while a building-sized orange-red fruit jelly mass with embedded strawberries and citrus rolls behind him; include a macro skim just above its gelatin surface, then hard-cut to an isolated polished product-card/render hero shot of the JELI jar with colored swirl graphics. Music-led only; no speech, narration, voiceover, mouthed words, or dialogue.",
    slug: "wild-card-02",
    templateKey: "tpl-wild-card-02",
    productReference: "product-images/tpl-wild-card-02__product.png",
    imageReference: "character-images/tpl-wild-card-02__character.png",
  },
  {
    type: "wild-card",
    category: "Commercial",
    templateName: "Wild Card",
    title: "Wild Card 03",
    description: "Unique and creative video mode for custom ideas",
    videoName: "wild-card_3__creative-v2.mp4",
    prompt:
      "Vertical 8-second fisheye narrative food clip in a warm apartment: prioritize continuous POV beats as a young man waits on a sofa, reacts to a knock, walks down the hallway, receives a red-checkered pizza box from the delivery point of view, opens the branded box on the table, lifts a slice, and takes a visible bite facing camera. Minimal muffled satisfaction sound plus knock, footsteps, and food foley.",
    slug: "wild-card-03",
    templateKey: "tpl-wild-card-03",
    productReference: "product-images/tpl-wild-card-03__product.png",
    imageReference: "character-images/tpl-wild-card-03__character.png",
  },
];
