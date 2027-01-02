import type { Metadata } from "next";
import { PolicyPage } from "@/components/legal/PolicyPage";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  path: "/privacy",
  description:
    "How openmatte handles your account details, prompts, uploads and generated results, which providers help run the service, and your choices.",
});

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy Policy" updated="December 26, 2026">
      <p>This policy explains how openmatte handles information when you use our browser based AI creative studio to generate and edit images and videos, upscale images, create AI influencer content, and make marketing creatives. openmatte is operated by Sahil Aggarwal, an individual based in India (“openmatte,” “we,” or “us”).</p>
      <section><h2>Information we handle</h2><ul><li>Account details such as your email address and account identifiers.</li><li>Prompts, uploaded files, generated results, and related settings needed to provide creative tools and save your work.</li><li>Plan, credit, subscription, and transaction identifiers and status. Paddle processes checkout and payment details; openmatte does not need your full card number to manage your account.</li><li>Technical information such as request logs and service diagnostics needed for operation, troubleshooting, and security.</li></ul></section>
      <section><h2>How we use information</h2><p>We use information to provide and secure accounts, run generation and editing requests, save and display work, manage plans and credits, process billing events, respond to support requests, and meet legal obligations.</p></section>
      <section><h2>Service providers</h2><p>We share information with providers as needed to run the service. These include Supabase for authentication and data services, Paddle for checkout and billing, hosting and storage providers, and AI model providers needed to fulfill a generation request. A request may send its prompt and selected input files to the relevant model provider. Their handling may also be governed by their own terms and privacy information.</p></section>
      <section><h2>Cookies and storage</h2><p>openmatte uses browser storage and cookies needed for sign-in, session security, and core site operation.</p></section>
      <section><h2>Retention and security</h2><p>We keep information for as long as needed to provide the service, maintain account and billing records, resolve disputes, and meet legal requirements. Retention periods depend on the data and applicable requirements. We use safeguards intended to protect information, but no online service can guarantee absolute security.</p></section>
      <section><h2>Your choices and rights</h2><p>Depending on where you live, you may have rights to access, correct, export, or delete personal information, or object to or restrict some processing. Contact us to make a request. We may need to verify your identity and retain some records where the law requires it.</p></section>
      <section><h2>Children</h2><p>openmatte is not intended for children who are not legally able to use the service or make a purchase in their location. If you believe a child has provided personal information, contact us so we can review it.</p></section>
      <section><h2>Changes and contact</h2><p>We may update this policy as the service or legal requirements change. The current version and its date are shown here. For privacy questions or requests, email <a className="underline" href="mailto:thedevteam.work@gmail.com">thedevteam.work@gmail.com</a>.</p></section>
    </PolicyPage>
  );
}
