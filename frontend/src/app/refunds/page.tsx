import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/PolicyPage";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Refund Policy",
  path: "/refunds",
  description:
    "How to cancel an openmatte subscription, request a refund for a subscription or credit pack, and what happens to your credits.",
});

export default function RefundPolicyPage() {
  return (
    <PolicyPage title="Refund Policy" updated="December 26, 2026">
      <p>This policy covers subscriptions and one-time credit purchases for openmatte’s browser based AI creative studio, including image and video generation, image upscaling, AI influencer content, and marketing creatives. Paddle processes payments and may appear on your payment statement as merchant of record. Your checkout receipt contains transaction details.</p>
      <section><h2>Subscription cancellation</h2><p>You can request cancellation through your openmatte account. Cancellation stops future renewals. Unless checkout states otherwise, you can continue using paid plan features through the end of the current billing period. Canceling does not automatically refund a payment already made.</p></section>
      <section><h2>Refund requests</h2><p>If a purchase was accidental, duplicated, unauthorized, or the paid service did not work as described, contact us promptly with the account email and transaction details. We review requests individually and will explain the outcome. Where Paddle provides the relevant buyer support or refund flow, you can also use the support link in your Paddle receipt.</p><p>This policy does not remove any refund, withdrawal, or other consumer rights that apply by law. If local law gives you a right to a refund, that right takes precedence.</p></section>
      <section><h2>Credits and access</h2><p>Credit amounts and any expiry are shown on the pricing page or at checkout. When a refund is approved, we may remove unused credits or access associated with the refunded purchase where permitted by law. We will not remove credits or access in a way that overrides mandatory consumer rights.</p></section>
      <section><h2>Contact</h2><p>For cancellation or refund help, email <a className="underline" href="mailto:thedevteam.work@gmail.com">thedevteam.work@gmail.com</a>. Include the account email and transaction details, but do not email full payment card details.</p></section>
    </PolicyPage>
  );
}
