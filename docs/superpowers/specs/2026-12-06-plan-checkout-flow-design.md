# Plan checkout flow — design

Approved in conversation on 2026-12-06. The user asked for it to be "attractive", designed "like a developer and designer".

## Intent

Clicking a plan takes the user straight to Paddle checkout. After they pay (Paddle sandbox, test card), the plan is active and they know it. Today the flow has a confusing confirm box that never mentions payment, a bare checkout page, a lost click after sign-in, and a success page that points to a developer form.

## The flow

```
/pricing  [Get Starter]
   signed out → sign in → carries on by itself (dialog: resume callback; Google: ?plan= on the return link)
   preview says the change is paid now (action "now", not a cancel) → POST → /checkout?_ptxn=…&plan=…
   anything else (scheduled downgrade, cancel) → keep the confirm box
/checkout     order summary (left) + Paddle inline form (right), "Back to plans"
/checkout/finish   "Confirming your payment…" → "You're on Starter" + credits → [Start creating → /image] [View account]
```

## Goals

1. No confirm box before a paid change. Paddle's form shows the price and is the confirmation. Downgrades and cancels that are scheduled keep the box.
2. While it works, the button says "Opening checkout…". Errors stay on the card in plain words.
3. Sign-in from a plan button continues to checkout without a second click.
4. The checkout page shows what is being bought:
   - From our catalog, via `plan` in the URL: the plan name and interval, its description, its credits, and the "≈ N images / videos" lines.
   - From Paddle's `checkout.loaded` / `checkout.updated` events: subtotal, tax, due today, and the renewal ("then $9.00/month").
   - A "Back to plans" link, and a note that payments are secure with Paddle.
   - If `plan` is missing, it falls back to Paddle's data alone.
5. The finish page:
   - **Waiting:** a two-step progress, "Payment received by Paddle" then "Activating your plan".
   - **Success:** "You're on {plan}", plus the credits available from `/v1/me`. "Start creating" goes to `/image`.
   - **Still waiting:** unchanged in substance, with "Check again" and a link to the account page.
6. On a phone, the summary is compact above the form.

## Non-goals

- Backend changes. It already creates the checkout and activates the plan from Paddle's webhook.
- Making a real payment in this session without the user's go-ahead.

## Approaches

- **Chosen:** our own `/checkout` page wrapping Paddle's inline frame, with our own summary. The user stays in our app, and Paddle requires its frame on an approved domain anyway.
- **Rejected:** Paddle's overlay on the pricing page. The overlay hides the context and offers no room for our summary.

## Left to the builder

- Markup and styles, using the existing tokens and the pricing components (`IncludedList`, `planExamples`).
- The checkout components live in `src/components/pricing/`, since buying a plan is part of the same feature.
