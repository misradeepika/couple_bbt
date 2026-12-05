export type CyclingPartner = "A" | "B";

export type PartnerGender =
  | "female"
  | "male"
  | "nonbinary"
  | "other"
  | "prefer_not_to_say";

export type PartnerProfile = {
  name: string;
  gender: PartnerGender;
  age: number | null;
};

export type DailyEntry = {
  date: string; // YYYY-MM-DD
  tempA: number | null;
  tempB: number | null;
  bleeding: 0 | 1;
  notes: string | null;
};

export type Settings = {
  onboardingComplete: boolean;
  units: "F" | "C";
  cyclingPartner: CyclingPartner;
  baselineWindowDays: number;
  partnerA: PartnerProfile;
  partnerB: PartnerProfile;
};


