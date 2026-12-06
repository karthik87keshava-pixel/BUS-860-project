import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/SignInForm";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6 sm:py-28">
      <p className="label text-accent">Your account</p>
      <h1 className="title mt-5 text-4xl sm:text-5xl">Sign in</h1>
      <hr className="gold-rule mt-8 w-24" />
      <p className="mt-8 text-muted">Sign in to save comparisons and open them later. You don&rsquo;t need an account to compare.</p>
      <Suspense>
        <SignInForm />
      </Suspense>
    </div>
  );
}
