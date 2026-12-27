import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/auth-forms";
import { AuthSplit } from "@/components/auth/auth-split";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function SignInPage() {
  return (
    <AuthSplit title="Sign in" messageTitle="Welcome back" message="Your articles, reviews and saved reading are waiting for you.">
      <SignInForm />
    </AuthSplit>
  );
}
