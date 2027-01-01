import type { Metadata } from "next";
import { AuthPage, type AuthSearchParams } from "@/components/auth/AuthPage";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Make a little magic. Create your Pixel Magic account and find your next creative direction.",
  robots: { index: false, follow: false },
};

export default function SignUpPage({ searchParams }: { searchParams: AuthSearchParams }) {
  return <AuthPage mode="sign-up" searchParams={searchParams} />;
}
