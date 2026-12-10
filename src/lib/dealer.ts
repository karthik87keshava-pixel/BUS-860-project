// "Questions to ask the dealer": simple rules that pick 4 to 6 questions from the comparison.
// The team can edit the wording here. Each rule says when it applies and what to ask; {placeholders} are filled in.
import type { ColumnInputs, ColumnResult, InsuranceIndex } from "./calc";
import { money } from "./format";

export interface DealerCar {
  name: string; // short name, e.g. "Toyota RAV4"
  inputs: ColumnInputs;
  result: ColumnResult;
  ins?: InsuranceIndex;
}

interface Rule {
  id: string;
  /** Returns the question for this comparison, or null when the rule doesn't apply. */
  ask: (cars: DealerCar[], years: number) => string | null;
}

const bought = (c: DealerCar) => !c.inputs.owned;
const pctText = (x: number) => `${(Math.round(x * 1000) / 10).toString()}%`;
const listNames = (cs: DealerCar[]) => (cs.length === 1 ? `the ${cs[0].name}` : cs.map((c) => `the ${c.name}`).join(" and "));

export const DEALER_RULES: Rule[] = [
  {
    id: "all-in",
    // Always, unless every car is one the person already owns
    ask: (cars) => (cars.some(bought) ? "What's the all-in price, including freight, PDI, the documentation fee and levies?" : null),
  },
  {
    id: "luxury-tax",
    // Price over $100,000 (the federal luxury tax applies to cars over that amount)
    ask: (cars) => {
      const lux = cars.filter((c) => bought(c) && (c.result.luxuryTax > 0 || c.inputs.price > 100000));
      return lux.length ? `Is the federal luxury tax included in the price of ${listNames(lux)}?` : null;
    },
  },
  {
    id: "loan-rate",
    ask: (cars) => {
      const loans = cars.filter((c) => c.inputs.payment === "loan");
      if (!loans.length) return null;
      const rate = Math.min(...loans.map((c) => c.inputs.apr));
      return `Can you match or beat ${pctText(rate)} APR? What's the total interest over the loan?`;
    },
  },
  {
    id: "loan-longer",
    // Loan term longer than the ownership period: money is still owed when the car is sold
    ask: (cars, years) => {
      const owing = cars.filter((c) => c.inputs.payment === "loan" && c.inputs.loanTermMonths > years * 12 && c.result.loanBalanceAtEnd > 0);
      if (!owing.length) return null;
      const c = owing.sort((a, b) => b.result.loanBalanceAtEnd - a.result.loanBalanceAtEnd)[0];
      const loanYears = Math.round((c.inputs.loanTermMonths / 12) * 10) / 10;
      return `I plan to sell in ${years} year${years > 1 ? "s" : ""}, but this is a ${loanYears}-year loan. What will I still owe then? (We estimate ${money(c.result.loanBalanceAtEnd)} on the ${c.name}.)`;
    },
  },
  {
    id: "lease",
    ask: (cars) => (cars.some((c) => c.inputs.payment === "lease") ? "What's the residual value, and what's the charge per extra kilometre?" : null),
  },
  {
    id: "rebate",
    // An electric or plug-in car that could get the federal rebate
    ask: (cars) => {
      const eligible = cars.filter((c) => (c.inputs.rebateOffered ?? 0) > 0);
      return eligible.length ? `Does ${listNames(eligible)} qualify for the federal EV rebate, and is it taken off at the time of sale?` : null;
    },
  },
  {
    id: "insurance",
    // Insurance higher than average: IBC comprehensive claims (which include theft) above the average of 100
    ask: (cars) => {
      const high = cars.filter((c) => bought(c) && c.ins && c.ins.comp > 100);
      return high.length ? `Is ${listNames(high)} on insurers' high-theft lists? Get an insurance quote before you sign.` : null;
    },
  },
];

/** The questions for this comparison, in the order above, at most six. */
export function dealerQuestions(cars: DealerCar[], years: number): string[] {
  return DEALER_RULES.map((r) => r.ask(cars, years))
    .filter((q): q is string => !!q)
    .slice(0, 6);
}
