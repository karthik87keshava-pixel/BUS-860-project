"use client";
// The two controls shown with every car photo (owner's request, 2026-12-10): the payment choice above the photo and
// the purchase price below it. The answer card and the car columns both use these, so changing one changes the other.
import type { Col } from "./CompareGrid";
import { NumberField } from "./controls";

/** Loan / Lease / Cash. A model year no longer sold new can't be leased, so that choice isn't offered. */
export function PaymentButtons({ c, name, where = "", full = false }: { c: Col; name: string; where?: string; full?: boolean }) {
  return (
    <div className={`${full ? "flex w-full" : "inline-flex"} rounded-full border border-line bg-white p-0.5 text-xs`} role="group" aria-label={`Payment option for ${name}${where}`}>
      {(["loan", "lease", "cash"] as const)
        .filter((p) => p !== "lease" || c.canLease)
        .map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={c.inputs.payment === p && !c.inputs.owned}
            onClick={() => c.setPayment(p)}
            className={`min-h-8 rounded-full py-1 capitalize ${full ? "flex-1 px-1" : "px-2 sm:px-3"} ${c.inputs.payment === p && !c.inputs.owned ? "bg-accent text-on-accent" : "text-muted hover:text-fg print:hidden"}`}
          >
            {p}
          </button>
        ))}
    </div>
  );
}

/** Where the price comes from: verified, official, estimated, used or typed in by the person. */
export function priceTag(c: Col): { text: string; verified: boolean } {
  if (c.inputs.owned) return { text: "price" in c.overrides ? "Worth today (your number)" : "Worth today (our estimate)", verified: false };
  if ("price" in c.overrides) return { text: "Your price", verified: false };
  if (c.inputs.condition === "used") return { text: "Estimated used price today", verified: false };
  if (c.v.msrpStatus === "official") return { text: `✓ Official price${c.trim ? ` · ${c.trim}` : ""}`, verified: true };
  return c.v.msrpStatus === "verified" ? { text: "✓ Verified price", verified: true } : { text: "Estimated price", verified: false };
}

/** The purchase price, editable: the same number as "Price" in the full breakdown. */
export function PriceBox({ c, name, where = "", small = false }: { c: Col; name: string; where?: string; small?: boolean }) {
  const tag = priceTag(c);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className={`self-start pt-2 font-medium text-fg ${small ? "text-xs" : "text-[13px]"}`}>{c.inputs.owned ? "Worth today" : "Purchase price"}</span>
        <NumberField
          label={`Purchase price, ${name}${where}`}
          value={c.inputs.price}
          changed={"price" in c.overrides}
          onChange={(val) => c.setOverride("price", val)}
          onReset={() => c.resetOverride("price")}
          prefix="$"
          min={500}
          max={20_000_000}
          step={100}
        />
      </div>
      <p className={`mt-1 text-[11px] ${tag.verified ? "font-medium text-accent" : "text-muted"}`}>{tag.text}</p>
    </div>
  );
}
