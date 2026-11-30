export type PortalTab = "home" | "workshops" | "bookings" | "profile";

export type ServiceCategory = "Routine service" | "Oil change" | "Tire repair";

export interface Service {
  id: string;
  name: string;
  price: string;
  icon: string;
  category: ServiceCategory;
  description: string;
}

export interface Workshop {
  id: string;
  name: string;
  rating: number;
  reviews: number;
  area: string;
  distance: string;
  openToday: boolean;
  icon: string;
  services: ServiceCategory[];
}

export interface BookingRequest {
  id: string;
  workshopId: string;
  workshopName: string;
  service: ServiceCategory;
  date: string;
  notes: string;
  createdAt: string;
}

export interface BookingSeed {
  workshopId?: string;
  service?: ServiceCategory;
}

export interface BookingFormValues {
  workshopId: string;
  service: ServiceCategory;
  date: string;
  notes: string;
}

export const DEFAULT_WORKSHOP_ID = "riverside";
export const DEFAULT_SERVICE: ServiceCategory = "Routine service";

export const NAV_ITEMS: ReadonlyArray<{
  id: PortalTab;
  label: string;
  icon: string;
}> = [
  { id: "home", label: "Home", icon: "bi-house" },
  { id: "workshops", label: "Workshops", icon: "bi-gear" },
  { id: "bookings", label: "Bookings", icon: "bi-calendar3" },
  { id: "profile", label: "Profile", icon: "bi-person" },
];

export const SERVICES: ReadonlyArray<Service> = [
  {
    id: "routine",
    name: "Routine Service",
    price: "From $89",
    icon: "⚙️",
    category: "Routine service",
    description: "Full inspection, fluid check, and a safety tune-up.",
  },
  {
    id: "oil",
    name: "Oil Change",
    price: "From $49",
    icon: "🛢️",
    category: "Oil change",
    description: "Fresh oil and filter for smoother, cooler running.",
  },
  {
    id: "tire",
    name: "Tire Repair",
    price: "From $35",
    icon: "🛞",
    category: "Tire repair",
    description: "Puncture repair, balancing, and tread checks.",
  },
];

export const WORKSHOPS: ReadonlyArray<Workshop> = [
  {
    id: "riverside",
    name: "Riverside Auto Care",
    rating: 4.9,
    reviews: 128,
    area: "River District",
    distance: "1.2 mi away",
    openToday: true,
    icon: "🔧",
    services: ["Routine service", "Oil change", "Tire repair"],
  },
  {
    id: "westside",
    name: "Westside Motor Works",
    rating: 4.8,
    reviews: 96,
    area: "West End",
    distance: "2.4 mi away",
    openToday: true,
    icon: "🚗",
    services: ["Routine service", "Tire repair"],
  },
  {
    id: "northpoint",
    name: "North Point Garage",
    rating: 4.7,
    reviews: 74,
    area: "North Point",
    distance: "3.1 mi away",
    openToday: true,
    icon: "🛞",
    services: ["Oil change", "Tire repair"],
  },
];

export const WORKSHOP_FILTERS = [
  "All workshops",
  "Routine service",
  "Oil change",
  "Tire repair",
] as const;

export type WorkshopFilter = (typeof WORKSHOP_FILTERS)[number];

export function matchesSearch(values: ReadonlyArray<string>, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return values.some((value) => value.toLowerCase().includes(normalized));
}

export function filterServices(query: string): Service[] {
  return SERVICES.filter((service) =>
    matchesSearch([service.name, service.category, service.description], query)
  );
}

export function filterWorkshops(query: string): Workshop[] {
  return WORKSHOPS.filter((workshop) =>
    matchesSearch(
      [workshop.name, workshop.area, workshop.distance, ...workshop.services],
      query
    )
  );
}

export function formatBookingDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function getTodayDateValue(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function getTomorrowDateValue(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toLocaleDateString("en-CA");
}
