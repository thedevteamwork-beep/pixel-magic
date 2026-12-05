import { PricingPage } from "@/components/pricing/PricingPage";
import { Container } from "@/ui/Container";

export const metadata = { title: "Pricing — Pixel Magic" };

export default function Page() {
  return (
    <Container>
      <PricingPage />
    </Container>
  );
}
