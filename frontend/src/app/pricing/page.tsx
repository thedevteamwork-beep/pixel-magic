import { PricingPage } from "@/components/pricing/PricingPage";
import { pageMetadata } from "@/lib/seo/metadata";
import { Container } from "@/ui/Container";

export const metadata = pageMetadata({
  title: "Plans & Pricing",
  path: "/pricing",
  description: "Compare openmatte plans, monthly credits, and add-ons for creating AI images and videos.",
});

export default function Page() {
  return (
    <Container>
      <PricingPage />
    </Container>
  );
}
