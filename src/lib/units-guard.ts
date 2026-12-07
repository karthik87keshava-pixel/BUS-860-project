// Catches the two most common unit mistakes in the price boxes. Electricity is entered in cents per kWh
// (Alberta bills show ¢/kWh); a number under 2 can only be dollars, so it is read as dollars. Gas is entered in
// dollars per litre (pump signs show $1.55); a number over 20 can only be cents, so it is read as cents.
// Either way the box says how it read the number.
export interface Read {
  dollars: number;
  note: string | null;
}

export function electricityFromCents(cents: number): Read {
  if (cents > 0 && cents < 2) return { dollars: cents, note: `Read as ${round(cents * 100, 1)}¢/kWh` };
  return { dollars: round(cents / 100, 4), note: null };
}

export function gasFromTyped(dollars: number): Read {
  if (dollars > 20) return { dollars: round(dollars / 100, 3), note: `Read as $${(dollars / 100).toFixed(2)}/L` };
  return { dollars, note: null };
}

function round(n: number, d: number) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
