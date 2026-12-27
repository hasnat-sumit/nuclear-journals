import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Create an account</h1>
      <SignUpForm />
    </>
  );
}
