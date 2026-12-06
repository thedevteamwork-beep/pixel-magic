import { Suspense } from "react";
import { CheckoutView } from "@/components/pricing/CheckoutView";
import { Container } from "@/ui/Container";

export const metadata = { title: "Checkout — Pixel Magic" };

export default function CheckoutPage() {
  return (
    <Container>
      <Suspense>
        <CheckoutView />
      </Suspense>
    </Container>
  );
}
