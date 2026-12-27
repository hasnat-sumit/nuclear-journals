import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";
import { AuthSplit } from "@/components/auth/auth-split";

export const metadata: Metadata = { title: "Sign up", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthSplit title="Sign up" messageTitle="Share what you know" message="Write or review articles on nuclear science, in English and Bangla.">
      <SignUpForm />
    </AuthSplit>
  );
}
