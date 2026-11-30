import { useSyncExternalStore } from "react";

export type TrialView = "trial" | "account";

export const TRIAL_NAV_ITEMS: ReadonlyArray<{
  id: TrialView;
  label: string;
  icon: string;
}> = [
  { id: "trial", label: "Trial", icon: "bi-house" },
  { id: "account", label: "Account", icon: "bi-person" },
];

export const TRIAL_SESSION_KEY = "servisroda.trial.session";
export const PREVIEW_SESSION_KEY = "servisroda.account.preview";
export const TRIAL_DURATION_MS = 24 * 60 * 60 * 1000;

export interface PreviewVehicle {
  token: string;
  label: string;
  plate: string;
  vehicleType: string;
  fuelType: string;
  preferredService: string;
  workshopNote?: string;
}

export interface PreviewProfileInput {
  name: string;
  email: string;
  phone: string;
  vehicleToken: string | null;
  vehicle: PreviewVehicle | null;
  isDemo?: boolean;
}

export interface PreviewSessionProfile extends PreviewProfileInput {
  createdAt: string;
}

export type VehicleTokenResolution =
  | { status: "empty"; normalizedToken: null; vehicle: null }
  | { status: "resolved"; normalizedToken: string; vehicle: PreviewVehicle }
  | { status: "unrecognized"; normalizedToken: string; vehicle: null };

export const DEFAULT_DEMO_VEHICLE: PreviewVehicle = {
  token: "SR-CIVIC-19",
  label: "2019 Honda Civic",
  plate: "B 1945 SR",
  vehicleType: "Sedan",
  fuelType: "Petrol",
  preferredService: "Routine service",
  workshopNote: "Last checked at Riverside Auto Care",
};

export const SAMPLE_VEHICLE_TOKENS: ReadonlyArray<PreviewVehicle> = [
  DEFAULT_DEMO_VEHICLE,
  {
    token: "SR-AVANZA-22",
    label: "2022 Toyota Avanza",
    plate: "B 2288 AVZ",
    vehicleType: "MPV",
    fuelType: "Petrol",
    preferredService: "Oil change",
    workshopNote: "Last checked at Westside Motor Works",
  },
  {
    token: "SR-BRIO-21",
    label: "2021 Honda Brio RS",
    plate: "D 4120 BR",
    vehicleType: "Hatchback",
    fuelType: "Petrol",
    preferredService: "Tire repair",
    workshopNote: "Last checked at North Point Garage",
  },
];

const MOCK_TRACKING_VEHICLES: ReadonlyArray<PreviewVehicle> = [
  {
    token: "demo-token-antre-001",
    label: "2020 Toyota Yaris",
    plate: "B 1234 ABC",
    vehicleType: "Hatchback",
    fuelType: "Petrol",
    preferredService: "Routine service",
    workshopNote: "Linked from ticket #SR-0001 (In Queue)",
  },
  {
    token: "demo-token-dikerjakan-002",
    label: "2021 Honda Vario 160",
    plate: "BE 5678 DEF",
    vehicleType: "Scooter",
    fuelType: "Petrol",
    preferredService: "Routine service",
    workshopNote: "Linked from ticket #SR-0002 (In Progress)",
  },
  {
    token: "demo-token-sparepart-003",
    label: "2019 Yamaha Vixion",
    plate: "D 9012 GHI",
    vehicleType: "Motorcycle",
    fuelType: "Petrol",
    preferredService: "Routine service",
    workshopNote: "Linked from ticket #SR-0003 (Waiting Parts)",
  },
  {
    token: "demo-token-approval-004",
    label: "2018 Mitsubishi Xpander",
    plate: "B 4321 XYZ",
    vehicleType: "MPV",
    fuelType: "Petrol",
    preferredService: "Routine service",
    workshopNote: "Linked from ticket #SR-0004 (Cost Approval)",
  },
  {
    token: "demo-token-selesai-005",
    label: "2022 Suzuki Ertiga",
    plate: "B 8765 JKL",
    vehicleType: "MPV",
    fuelType: "Hybrid",
    preferredService: "Tire repair",
    workshopNote: "Linked from ticket #SR-0005 (Ready)",
  },
  {
    token: "demo-token-diambil-006",
    label: "2017 Daihatsu Xenia",
    plate: "BE 2468 MNO",
    vehicleType: "MPV",
    fuelType: "Petrol",
    preferredService: "Oil change",
    workshopNote: "Linked from ticket #SR-0006 (Picked Up)",
  },
];

const VEHICLE_TOKEN_LOOKUP = new Map<string, PreviewVehicle>(
  [...SAMPLE_VEHICLE_TOKENS, ...MOCK_TRACKING_VEHICLES].map((vehicle) => [
    vehicle.token.toLowerCase(),
    vehicle,
  ])
);

export function resolveVehicleToken(rawToken: string): VehicleTokenResolution {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    return { status: "empty", normalizedToken: null, vehicle: null };
  }

  const matched = VEHICLE_TOKEN_LOOKUP.get(trimmed.toLowerCase());
  if (!matched) {
    return { status: "unrecognized", normalizedToken: trimmed, vehicle: null };
  }

  return {
    status: "resolved",
    normalizedToken: matched.token,
    vehicle: matched,
  };
}

export const DEMO_PREVIEW_PROFILE: PreviewProfileInput = {
  name: "Alex Morgan",
  email: "alex@servisroda.demo",
  phone: "+62 812 3456 7890",
  vehicleToken: DEFAULT_DEMO_VEHICLE.token,
  vehicle: DEFAULT_DEMO_VEHICLE,
  isDemo: true,
};

const PREVIEW_SESSION_EVENT = "servisroda:preview-session-updated";

let cachedPreviewRaw: string | null | undefined;
let cachedPreviewValue: PreviewSessionProfile | null = null;

function parsePreviewSessionRaw(raw: string | null): PreviewSessionProfile | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<PreviewSessionProfile> | null;
    if (!parsed || typeof parsed.name !== "string" || !parsed.name.trim()) {
      return null;
    }

    const tokenValue =
      typeof parsed.vehicleToken === "string" && parsed.vehicleToken.trim()
        ? parsed.vehicleToken.trim()
        : null;

    const resolvedFromToken = tokenValue ? resolveVehicleToken(tokenValue).vehicle : null;
    const storedVehicle =
      parsed.vehicle && typeof parsed.vehicle.label === "string" ? parsed.vehicle : null;

    return {
      name: parsed.name.trim(),
      email: typeof parsed.email === "string" ? parsed.email.trim() : "",
      phone: typeof parsed.phone === "string" ? parsed.phone.trim() : "",
      vehicleToken: tokenValue,
      vehicle: storedVehicle ?? resolvedFromToken,
      isDemo: Boolean(parsed.isDemo),
      createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : "",
    };
  } catch {
    return null;
  }
}

export function loadPreviewSession(): PreviewSessionProfile | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(PREVIEW_SESSION_KEY);
    if (raw === cachedPreviewRaw) {
      return cachedPreviewValue;
    }
    cachedPreviewRaw = raw;
    cachedPreviewValue = parsePreviewSessionRaw(raw);
    return cachedPreviewValue;
  } catch {
    return null;
  }
}

function getPreviewServerSnapshot(): PreviewSessionProfile | null {
  return null;
}

function subscribeToPreviewSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleChange = () => callback();
  window.addEventListener("storage", handleChange);
  window.addEventListener(PREVIEW_SESSION_EVENT, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(PREVIEW_SESSION_EVENT, handleChange);
  };
}

/**
 * Subscribe to the browser session's account preview profile without SSR hydration mismatches.
 */
export function usePreviewSession(): PreviewSessionProfile | null {
  return useSyncExternalStore(
    subscribeToPreviewSession,
    loadPreviewSession,
    getPreviewServerSnapshot
  );
}

function notifyPreviewSessionChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PREVIEW_SESSION_EVENT));
}

export function saveSessionValue(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
    if (key === PREVIEW_SESSION_KEY) {
      notifyPreviewSessionChanged();
    }
  } catch {
    // Session storage can be unavailable in strict privacy modes; the demo continues.
  }
}

export function clearSessionValue(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
    if (key === PREVIEW_SESSION_KEY) {
      notifyPreviewSessionChanged();
    }
  } catch {
    // Session storage can be unavailable in strict privacy modes; the demo continues.
  }
}

export function clearAllDemoSession(): void {
  try {
    window.sessionStorage.removeItem(TRIAL_SESSION_KEY);
    window.sessionStorage.removeItem(PREVIEW_SESSION_KEY);
    notifyPreviewSessionChanged();
  } catch {
    // Session storage can be unavailable in strict privacy modes; the demo continues.
  }
}
