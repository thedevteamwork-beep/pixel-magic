import { PricingPage } from "@/components/pricing/PricingPage";
import { Container } from "@/ui/Container";

export const metadata = {
  title: "Plans & Pricing",
  description: "Compare Pixel Magic plans, monthly credits, and add-ons for creating AI images and videos.",
  alternates: { canonical: "/pricing" },
};

export default function Page() {
  return (
    <Container>
      <PricingPage />
    </Container>
  );
}
