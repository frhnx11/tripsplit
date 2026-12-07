export const TRAVEL_MODES = ["car", "bus", "train", "flight", "bike", "walk", "ferry", "other"] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const TRAVEL_MODE_LABEL: Record<TravelMode, string> = {
  car: "Car / cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike / two-wheeler",
  walk: "Walking",
  ferry: "Ferry",
  other: "Other",
};

/** Short label used on route chips. */
export const TRAVEL_MODE_SHORT: Record<TravelMode, string> = {
  car: "Cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike",
  walk: "Walk",
  ferry: "Ferry",
  other: "Other",
};

export const CATEGORIES = ["stay", "food", "transport", "activities", "shopping", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
};

/** CSS colour tokens per category (match --chart-N in globals.css). */
export const CATEGORY_COLOR: Record<Category, string> = {
  stay: "var(--pop-lilac)",
  food: "var(--tangerine)",
  transport: "var(--cobalt)",
  activities: "var(--pop-mint)",
  shopping: "var(--pop-pink)",
  other: "var(--pop-yellow)",
};

export const SPLIT_TYPES = ["equal", "exact", "shares", "percent"] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

export const SPLIT_TYPE_LABEL: Record<SplitType, string> = {
  equal: "Equally",
  exact: "Exact amounts",
  shares: "By shares",
  percent: "By percent",
};

export const PARTICIPANT_MODES = ["auto", "custom"] as const;
export type ParticipantMode = (typeof PARTICIPANT_MODES)[number];

/** Pastel avatar palette (index stored on member.color). */
export const MEMBER_COLORS = [
  "var(--pop-yellow)",
  "var(--pop-mint)",
  "var(--pop-pink)",
  "var(--pop-lilac)",
  "var(--pop-sky)",
  "#ffc59a",
  "#d5f08a",
  "#f5c2ff",
] as const;

export const CURRENCIES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SGD",
  "THB",
  "JPY",
  "AUD",
  "CAD",
  "NPR",
  "LKR",
] as const;
