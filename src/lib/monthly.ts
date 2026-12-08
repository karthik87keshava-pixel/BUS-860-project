// "What will I pay each month?" in the three senses a buyer means it. These only regroup numbers the calculation
// module already produced; nothing new is calculated.
import type { ColumnResult } from "./calc";

export interface MonthlyMoney {
  payment: number; // the loan or lease payment itself (0 for cash)
  biweekly: number; // the same payment if it were taken every two weeks (26 a year)
  bills: number; // fuel or electricity, insurance, maintenance, registration and parking in a typical month of year 1
  leavesAccount: number; // payment + bills
}

/**
 * The regular money that leaves a bank account in the first year. One-off or occasional costs (the winter tire set,
 * a home charger, repairs, replacement tires) are left out, because they don't come every month.
 */
export function monthlyMoney(r: ColumnResult): MonthlyMoney {
  const y1 = r.years[0];
  const bills = y1 ? (y1.energy + y1.insurance + y1.maintenance + y1.registration + y1.parking) / 12 : 0;
  return { payment: r.monthlyPayment, biweekly: (r.monthlyPayment * 12) / 26, bills, leavesAccount: r.monthlyPayment + bills };
}
