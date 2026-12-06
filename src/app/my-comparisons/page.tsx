import type { Metadata } from "next";
import { MyComparisons } from "@/components/MyComparisons";

export const metadata: Metadata = { title: "My comparisons" };

export default function MyComparisonsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-28">
      <p className="label text-accent">Saved to your account</p>
      <h1 className="mt-5 font-display text-6xl font-light leading-none">My comparisons</h1>
      <hr className="gold-rule mt-8 w-24" />
      <MyComparisons />
    </div>
  );
}
