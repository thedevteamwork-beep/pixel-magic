import { Suspense } from "react";
import { CheckoutView } from "@/components/pricing/CheckoutView";
import { Container } from "@/ui/Container";

export const metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <Container>
      <Suspense>
        <CheckoutView />
      </Suspense>
    </Container>
  );
}
