import { Suspense } from "react";
import { PaymentStatus } from "@/components/pricing/PaymentStatus";
import { Container } from "@/ui/Container";

export const metadata = { title: "Payment — Pixel Magic" };

export default function CheckoutFinishPage() {
  return (
    <Container>
      <Suspense>
        <PaymentStatus />
      </Suspense>
    </Container>
  );
}
