import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/PolicyPage";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Terms & Conditions",
  path: "/terms",
  description:
    "The terms for using openmatte: your account, acceptable use, rights in your content and results, and how plans, credits and billing work.",
});

export default function TermsPage() {
  return (
    <PolicyPage title="Terms & Conditions" updated="December 26, 2026">
      <p>These Terms apply when you use openmatte, a browser based AI creative studio. openmatte lets you generate and edit images and videos, upscale images, create AI influencer content, and make marketing creatives. Paid plans and one-time credit packs are available as shown on the pricing page and at checkout. By using the service, you agree to these Terms. If you do not agree, do not use the service.</p>
      <section><h2>1. Who provides openmatte</h2><p>openmatte is the product brand operated by Sahil Aggarwal, an individual based in India.</p></section>
      <section><h2>2. Your account</h2><p>You are responsible for the accuracy of the information you provide, keeping your sign-in credentials secure, and activity under your account. You must be legally able to enter into these Terms. Contact us promptly if you believe your account has been used without permission.</p></section>
      <section><h2>3. Acceptable use</h2><p>Use openmatte lawfully and follow the rules that apply to the AI models and services made available in the product. Do not use the service to violate another person’s rights, create or distribute unlawful or harmful content, interfere with the service, or bypass usage limits or security controls.</p></section>
      <section><h2>4. Your content and generated results</h2><p>You keep the rights you have in prompts, uploads, and other content you provide. You give openmatte permission to process that content as needed to operate the service, fulfill your requests, maintain security, and provide support. You are responsible for having the rights and permissions needed to submit your content.</p><p>AI-generated results may be similar to results produced for other users, may contain errors, and may not be suitable for every use. Review results before relying on or publishing them. Rights in results can depend on applicable law and third-party model terms.</p></section>
      <section><h2>5. Plans, credits, and billing</h2><p>Available plans, included credits, one-time credit packs, prices, and credit expiry are shown on the pricing page or at checkout. Paid subscriptions renew for the period shown at checkout until canceled. You can request cancellation through your account. Unless checkout says otherwise, cancellation stops future renewals and paid access continues through the current billing period.</p><p>Payments are processed by Paddle as payment provider and merchant of record. Checkout shows the transaction terms that apply to your purchase. Refund requests are handled under our <a className="underline" href="/refunds">Refund Policy</a> and any mandatory consumer rights.</p></section>
      <section><h2>6. Availability and changes</h2><p>We may update features, models, limits, or these Terms as the service changes. We will post updated Terms here and update the date above. We may suspend access when reasonably needed to protect users, the service, or comply with law.</p></section>
      <section><h2>7. Disclaimers and liability</h2><p>To the extent allowed by law, openmatte is provided as available and without promises that every output will be accurate, uninterrupted, or fit for a particular purpose. Nothing in these Terms limits rights or liability that cannot legally be limited.</p></section>
      <section><h2>8. Contact</h2><p>For questions about these Terms, email <a className="underline" href="mailto:thedevteam.work@gmail.com">thedevteam.work@gmail.com</a>.</p></section>
    </PolicyPage>
  );
}
