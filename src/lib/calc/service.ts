// Carmakers' service schedules, warranties and free maintenance in Canada, by brand.
// Each brand's numbers come from its own Canadian website (links below). Every value is editable on the site.

export interface BrandService {
  /** a scheduled visit every `months` or `km`, whichever comes first (normal driving); km 0 = set by the car's monitor */
  months: number;
  km: number;
  /** basic (bumper-to-bumper) warranty */
  warrantyYears: number;
  warrantyKm: number;
  /** scheduled maintenance included with a new car */
  free?: { years: number; km: number; covers: string };
  url: string;
}

const GM_BOOKLET =
  "https://www.chevrolet.ca/content/dam/chevrolet/na/canada/english/index/warranty/02-pdfs/2026-warranty/26_MUL_Canadian_WM_en_CA_U_19680743B_CA_2025OCT02_2P-EN.pdf";

// km: 0 means the car's oil-life monitor or service indicator sets the visit, with at most `months` between visits.
// Warranty km: Infinity means no km limit. Brands whose schedule we couldn't find use 12 months / 16,000 km.
export const SERVICE_BY_MAKE: Record<string, BrandService> = {
  Toyota: {
    months: 6,
    km: 8000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.toyota.ca/en/owners/warranty-and-coverage/new-vehicle",
  },
  Lexus: {
    months: 6,
    km: 8000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.lexus.ca/en/electrified/electric-vehicle-ownership/",
  },
  Honda: {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.honda.ca/en/honda-plus/standard-warranty",
  },
  Acura: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://acura.ca/owners/standard-warranty",
  },
  Nissan: {
    months: 12,
    km: 12000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.nissan.ca/service/pricing-plans.html",
  },
  Infiniti: {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 48000,
    url: "https://www.infiniti.ca/owners/warranties.html",
  },
  Mazda: {
    months: 6,
    km: 8000,
    warrantyYears: 3,
    warrantyKm: Infinity,
    url: "https://www.mazda.ca/en/mazda-owners/Overview/warranty/warranty-coverage/",
  },
  Subaru: {
    months: 6,
    km: 10000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.subaru.ca/warranty",
  },
  Mitsubishi: {
    months: 5,
    km: 8000,
    warrantyYears: 5,
    warrantyKm: 100000,
    url: "https://www.mitsubishi-motors.ca/en/warranty/",
  },
  Hyundai: {
    months: 12,
    km: 12000,
    warrantyYears: 5,
    warrantyKm: 100000,
    url: "https://www.hyundaicanada.com/en/shopping-tools/warranty-marketing-dealer",
  },
  Kia: {
    months: 12,
    km: 13000,
    warrantyYears: 5,
    warrantyKm: 100000,
    url: "https://www.kia.ca/en/owners/kia-ownership/warranty",
  },
  Genesis: {
    months: 12,
    km: 12000,
    warrantyYears: 5,
    warrantyKm: 100000,
    free: { years: 5, km: 100000, covers: "all scheduled maintenance" },
    url: "https://www.genesis.com/ca/en/owners/owners-experience/warranty.html",
  },
  VinFast: {
    months: 12,
    km: 16000,
    warrantyYears: 10,
    warrantyKm: 200000,
    url: "https://vinfastauto.ca/en/service",
  },
  Tesla: {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.tesla.com/en_ca/support/annual-and-recall-service",
  },
  Rivian: {
    months: 18,
    km: 30000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://rivian.com/support/article/what-is-the-warranty-coverage-on-a-new-rivian-in-canada",
  },
  Lucid: {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://lucidmotors.com/knowledge/ownership/maintenance-and-warranty/lucid-limited-warranty",
  },
  Polestar: {
    months: 24,
    km: 30000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.polestar.com/en-ca/owning-a-polestar/service-and-maintenance",
  },
  Ford: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.ford.ca/support/how-tos/warranty/warranties-and-coverage/what-is-covered-by-fords-warranty",
  },
  Lincoln: {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.lincolncanada.com/warranty/new-vehicle",
  },
  Chevrolet: {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: GM_BOOKLET,
  },
  GMC: {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: GM_BOOKLET,
  },
  Buick: {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: GM_BOOKLET,
  },
  Cadillac: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    free: {
      years: 4,
      km: 80000,
      covers:
        "Premium Care Maintenance: oil changes, tire rotations, air filters, inspections",
    },
    url: "https://www.cadillaccanada.ca/en/advantage",
  },
  Jeep: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.jeep.ca/en/faq/maintenance",
  },
  Dodge: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.jeep.ca/en/faq/maintenance",
  },
  Ram: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.ramtruck.ca/en/warranty",
  },
  Chrysler: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.jeep.ca/en/faq/maintenance",
  },
  FIAT: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 60000,
    url: "https://www.jeep.ca/en/faq/maintenance",
  },
  "Alfa Romeo": {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.alfaromeo.ca/en/owners/warranty",
  },
  Volkswagen: {
    months: 12,
    km: 15000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.vw.ca/en/owners-and-drivers/warranties-and-coverage.html",
  },
  Audi: {
    months: 12,
    km: 15000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.audi.ca/en/customer-area/warranty-audi-after-care/audi-warranty/layer/warranty-new/",
  },
  MINI: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    free: { years: 2, km: 40000, covers: "No-Charge Scheduled Maintenance" },
    url: "https://www.mini.ca/en/owners/mini-service",
  },
  BMW: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    free: {
      years: 2,
      km: 40000,
      covers: "BMW Maintenance Program: oil service, filters and checks",
    },
    url: "https://www.bmw.ca/en/service-portal/service-inclusive.html",
  },
  "Mercedes-Benz": {
    months: 12,
    km: 20000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.mercedes-benz.ca/en/owners/service-maintenance",
  },
  Porsche: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.porsche.com/canada/en/accessoriesandservice/porscheservice/",
  },
  Volvo: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.volvocars.com/en-ca/l/warranty/",
  },
  "Land Rover": {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.landrover.ca/en/ownership/warranty/warranty-and-roadside-assistance.html",
  },
  Jaguar: {
    months: 12,
    km: 16000,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.jaguar.com/en-ca/jdx/ownership/warranties/index.html",
  },
  Maserati: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: 80000,
    url: "https://www.maserati.com/ca/en",
  },
  "Rolls-Royce": {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: Infinity,
    url: "https://www.rolls-roycemotorcars.com",
  },
  Ferrari: {
    months: 12,
    km: 20000,
    warrantyYears: 3,
    warrantyKm: Infinity,
    free: {
      years: 7,
      km: Infinity,
      covers: "Genuine Maintenance: labour, parts, oil and brake fluid",
    },
    url: "https://www.ferrari.com/en-CA/auto/car-part-services-warranty-maintenance",
  },
  Bentley: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: Infinity,
    url: "https://www.bentleymotors.com",
  },
  "Aston Martin": {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: Infinity,
    url: "https://www.astonmartin.com",
  },
  Lamborghini: {
    months: 12,
    km: 0,
    warrantyYears: 3,
    warrantyKm: Infinity,
    url: "https://www.lamborghini.com/en-en/warranty-extension",
  },
  Lotus: {
    months: 12,
    km: 16000,
    warrantyYears: 3,
    warrantyKm: 58000,
    url: "https://lotuscars.com/en-GB/lotus-cars-warranty",
  },
  INEOS: {
    months: 12,
    km: 15000,
    warrantyYears: 5,
    warrantyKm: 100000,
    url: "https://ineosgrenadier.com/en/warranty",
  },
  Bugatti: {
    months: 12,
    km: 0,
    warrantyYears: 4,
    warrantyKm: Infinity,
    free: { years: 4, km: Infinity, covers: "servicing for the first 4 years" },
    url: "https://www.bugatti.com/en/customer-service/warranty",
  },
};

/** Used when a brand has no published schedule: the most common schedule and warranty among the brands above. */
export const SERVICE_DEFAULT: BrandService = {
  months: 12,
  km: 16000,
  warrantyYears: 3,
  warrantyKm: 60000,
  url: "",
};

export interface ServiceDefaults {
  serviceMonths: number;
  serviceKm: number;
  warrantyYears: number;
  warrantyKm: number;
  freeMaintYears: number;
  freeMaintKm: number;
}

export function serviceFor(make: string): ServiceDefaults {
  const b = SERVICE_BY_MAKE[make] ?? SERVICE_DEFAULT;
  return {
    serviceMonths: b.months,
    serviceKm: b.km,
    warrantyYears: b.warrantyYears,
    warrantyKm: b.warrantyKm,
    freeMaintYears: b.free?.years ?? 0,
    freeMaintKm: b.free?.km ?? 0,
  };
}
