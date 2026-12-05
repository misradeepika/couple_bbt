import AsyncStorage from "@react-native-async-storage/async-storage";

import { PartnerProfile, Settings } from "@src/types";

const SETTINGS_KEY = "couple_bbt_settings_v1";

const DEFAULT_SETTINGS: Settings = {
  onboardingComplete: false,
  units: "F",
  cyclingPartner: "A",
  baselineWindowDays: 12,
  partnerA: {
    name: "Partner A",
    gender: "prefer_not_to_say",
    age: null
  },
  partnerB: {
    name: "Partner B",
    gender: "prefer_not_to_say",
    age: null
  }
};

let cached: Settings | null = null;
const listeners = new Set<(settings: Settings) => void>();

export async function getSettings(): Promise<Settings> {
  if (cached) return cached;
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<Settings>;
    cached = {
      ...DEFAULT_SETTINGS,
      ...parsed,
      partnerA: mergePartner(DEFAULT_SETTINGS.partnerA, parsed.partnerA),
      partnerB: mergePartner(DEFAULT_SETTINGS.partnerB, parsed.partnerB),
      baselineWindowDays: clampBaselineWindow(
        parsed.baselineWindowDays ?? DEFAULT_SETTINGS.baselineWindowDays
      )
    };
    return cached;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(next: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  const merged: Settings = {
    ...current,
    ...next,
    baselineWindowDays: clampBaselineWindow(
      next.baselineWindowDays ?? current.baselineWindowDays
    )
  };
  const normalized = normalizeSettings(merged);
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
  cached = normalized;
  for (const l of listeners) l(normalized);
}

export function subscribeSettings(listener: (settings: Settings) => void): () => void {
  listeners.add(listener);
  if (cached) listener(cached);
  return () => listeners.delete(listener);
}

function clampBaselineWindow(n: number): number {
  if (Number.isFinite(n) === false) return DEFAULT_SETTINGS.baselineWindowDays;
  if (n < 7) return 7;
  if (n > 21) return 21;
  return Math.round(n);
}

function mergePartner(
  defaults: PartnerProfile,
  incoming: Partial<PartnerProfile> | undefined
): PartnerProfile {
  const p = incoming ?? {};
  return {
    ...defaults,
    ...p,
    name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : defaults.name,
    gender:
      p.gender === "female" ||
      p.gender === "male" ||
      p.gender === "nonbinary" ||
      p.gender === "other" ||
      p.gender === "prefer_not_to_say"
        ? p.gender
        : defaults.gender,
    age: typeof p.age === "number" && Number.isFinite(p.age) && p.age >= 0 && p.age <= 120 ? Math.round(p.age) : defaults.age
  };
}

function normalizeSettings(s: Settings): Settings {
  return {
    ...s,
    baselineWindowDays: clampBaselineWindow(s.baselineWindowDays),
    partnerA: mergePartner(DEFAULT_SETTINGS.partnerA, s.partnerA),
    partnerB: mergePartner(DEFAULT_SETTINGS.partnerB, s.partnerB)
  };
}


