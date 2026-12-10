// Carmakers' service schedules, warranties and free maintenance in Canada, by brand.
// Each brand's numbers come from its own Canadian website (links below). Every value is editable on the site.
import type { FuelType } from "./types";

export interface BrandService {
  /** a scheduled visit every `months` or `km`, whichever comes first (normal driving) */
  months: number;
  km: number;
  /** the brand's electric cars, when their schedule differs */
  ev?: { months: number; km: number };
  /** basic (bumper-to-bumper) warranty */
  warrantyYears: number;
  warrantyKm: number;
  /** scheduled maintenance included with a new car */
  free?: { years: number; km: number; covers: string };
  url: string;
}

export const SERVICE_BY_MAKE: Record<string, BrandService> = {};

/** Used when a brand has no published schedule: the most common schedule and warranty among the brands above. */
export const SERVICE_DEFAULT: BrandService = { months: 12, km: 16000, warrantyYears: 3, warrantyKm: 60000, url: "" };

export interface ServiceDefaults {
  serviceMonths: number;
  serviceKm: number;
  warrantyYears: number;
  warrantyKm: number;
  freeMaintYears: number;
  freeMaintKm: number;
}

export function serviceFor(make: string, fuelType: FuelType): ServiceDefaults {
  const b = SERVICE_BY_MAKE[make] ?? SERVICE_DEFAULT;
  const sched = fuelType === "ev" && b.ev ? b.ev : b;
  return {
    serviceMonths: sched.months,
    serviceKm: sched.km,
    warrantyYears: b.warrantyYears,
    warrantyKm: b.warrantyKm,
    freeMaintYears: b.free?.years ?? 0,
    freeMaintKm: b.free?.km ?? 0,
  };
}
