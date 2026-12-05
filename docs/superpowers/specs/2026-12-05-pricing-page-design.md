# Pricing page, Pixelbin-style — design

Approved in conversation on 2026-12-05.

## Intent

Rebuild `/pricing` in the style of https://www.pixelbin.io/pricing, so visitors can see what their credits buy, not only the price. Show only what Pixel Magic actually offers.

## Goals

1. **Hero:** the headline "Pay only for what you create". For signed-out visitors, a line below it reads "Start free with N credits a month" with a **Try free** link that opens the auth dialog. N is the Free plan's credits.
2. **Tabs: Monthly · Yearly · One-time credits.**
   - The Yearly tab carries a "save up to X%" label. X is computed from the real monthly and yearly prices.
   - Yearly shows only if yearly plans exist, and One-time only if add-ons exist.
   - One-time shows the add-on cards.
3. **Paid plan cards** (Starter, Pro, Max, from `/v1/plans`). Each card shows:
   - the name and description
   - the price per month. A yearly card shows the per-month figure, with "$X billed yearly" under it.
   - credits per month
   - "≈ N Nano Banana Pro images" and "≈ N Seedance 2.5 Flash videos", computed as credits ÷ that model's `credits.min` from `/v1/models`. A line is hidden if its model is missing.
   - shared lines: "All image and video models" and "Every studio: image, video, upscale, influencer, ads".
   - the existing actions: Get started (signed out), Current plan, Switch to…, and the confirm step.
4. **Free stays reachable.** Signed-in users see a slim Free row under the cards: it says "Current plan" for Free users, and offers "Switch to Free" with the existing confirm step for paid users. This is how paid users cancel, because `/account` links here to change plans.
5. **Model strip:** "All models in every plan", reusing the landing `ModelMarquee` content.
6. **Cost table:** "What each generation costs", built from `/v1/models` and grouped by kind:
   - tabs for Image, Video, and Upscale
   - one row per model: its name and its credits. A model with a single price shows "N credits"; a model whose price varies shows "from N credits".
   - after 8 rows, the rest are behind "Show all (N)".
7. **FAQ** (Accordion), with answers that match the backend:
   - **Credits:** a credit pays for one run. The cost depends on the model and settings; see the table.
   - **Unused credits:** plan credits expire at the end of each month, and they don't roll over at renewal.
   - **Switching plans:** unused plan credits stay usable for 30 days after an upgrade or downgrade. Upgrades start now. Monthly downgrades start at the end of the cycle.
   - **Canceling:** switch to Free; the plan ends at the end of the billing cycle.
   - **Yearly:** you pay once a year, and credits arrive every month.
   - **Running out:** buy one-time credits, which are valid for 30 days, or upgrade.
   - **Models per plan:** all models are on every plan.
8. **No dead ends.** Loading, load errors with "Try again", and the success message all keep working as they do today.

## Non-goals and anti-goals

- No Enterprise tab, no strikethrough "original" prices, no generation times, no "Most popular" badge, no testimonials. None of these exist for us.
- No backend changes. Leave the uncommitted `catalog.ts` price edits alone.
- **Anti-goal:** any price, credit count or saving on the page that isn't computed from live API data. The FAQ's 30-day figures are the only exception, as written text.
- **Anti-goal:** breaking checkout, plan change, current-plan display or sign-in.

## Approaches

1. **Live cost table from `/v1/models`. Chosen.** It is always correct, and long lists are cut off behind "Show all".
2. **A hand-picked short list**, like Pixelbin's. It is tidier, but it goes stale and shows wrong prices when models or prices change. Rejected.

## Left to the builder

- The visual styling uses the existing UI kit and tokens (Button, Badge, Accordion, Container, `font-display`).
- Component split, all inside `src/app/pricing/`.
- The exact FAQ wording, within the facts above.
