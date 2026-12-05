import { Rocket, Sparkles, Crown, Award, ShieldCheck, Zap, Layers } from "lucide-react";

export const PLAN_ICON_MAP = {
  Rocket,
  Sparkles,
  Crown,
  Award,
  ShieldCheck,
  Zap,
  Layers,
};

export const PLAN_ICON_OPTIONS = [
  { value: "Rocket", label: "Rocket", Icon: Rocket },
  { value: "Sparkles", label: "Sparkles", Icon: Sparkles },
  { value: "Crown", label: "Crown", Icon: Crown },
  { value: "Award", label: "Award", Icon: Award },
  { value: "ShieldCheck", label: "Shield", Icon: ShieldCheck },
  { value: "Zap", label: "Zap", Icon: Zap },
  { value: "Layers", label: "Layers", Icon: Layers },
];

const DEFAULT_ICONS_BY_INDEX = [Rocket, Sparkles, Crown];

export const getPlanIcon = (iconName, index = 0) => {
  if (iconName && PLAN_ICON_MAP[iconName]) {
    return PLAN_ICON_MAP[iconName];
  }
  return DEFAULT_ICONS_BY_INDEX[index % DEFAULT_ICONS_BY_INDEX.length] || Rocket;
};

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const toBanglaDigits = (value, useCommas = false) => {
  if (value === undefined || value === null || value === "") return "০";
  const num = Number(value);
  if (Number.isNaN(num)) {
    return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[d]);
  }
  const formatted = useCommas ? num.toLocaleString("en-US") : String(num);
  return formatted.replace(/\d/g, (d) => BANGLA_DIGITS[d]);
};

export const formatBanglaPrice = (value, useCommas = false) => {
  return `৳${toBanglaDigits(value, useCommas)}`;
};

export const getYearlyMonthlyRate = (priceYearly) => {
  const num = Number(priceYearly);
  if (Number.isNaN(num) || num <= 0) return 0;
  return Math.round(num / 12);
};

/**
 * Ensures the popular plan ("সবচেয়ে জনপ্রিয়") is positioned in the middle
 * slot (index 1 in a 3-column layout) while preserving relative order of others.
 */
export const orderPlansWithPopularMiddle = (plans = []) => {
  if (!Array.isArray(plans) || plans.length <= 1) {
    return Array.isArray(plans) ? plans : [];
  }

  const popularIndex = plans.findIndex((plan) => Boolean(plan?.isPopular));
  if (popularIndex === -1) {
    return plans;
  }

  const popularPlan = plans[popularIndex];
  const remainingPlans = plans.filter((_, idx) => idx !== popularIndex);
  const middleIndex = Math.min(1, remainingPlans.length);

  return [
    ...remainingPlans.slice(0, middleIndex),
    popularPlan,
    ...remainingPlans.slice(middleIndex),
  ];
};
