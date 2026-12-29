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

const PLAN_ALIAS_GROUPS = [
  ["basic", "বেসিক"],
  ["standard", "স্ট্যান্ডার্ড"],
  ["premium", "প্রিমিয়াম", "প্রিমিয়াম"],
];

export const isUnlimitedLimit = (value) => Number(value) === -1;

export const formatLimitLabel = (value, unit = "") => {
  if (isUnlimitedLimit(value)) return "Unlimited";
  const num = Number(value);
  const display = Number.isFinite(num) ? num : 0;
  return unit ? `${display} ${unit}` : `${display}`;
};

export const computeEffectiveLimit = (baseLimit, addonCount = 0) => {
  const base = Number(baseLimit);
  if (base === -1) return -1;
  const safeBase = Number.isFinite(base) && base >= 0 ? Math.floor(base) : 0;
  const safeAddon = Number.isFinite(Number(addonCount)) && Number(addonCount) > 0
    ? Math.floor(Number(addonCount))
    : 0;
  return safeBase + safeAddon;
};

export const matchPlanFromList = (plans = [], { planId, plan } = {}) => {
  if (!Array.isArray(plans) || plans.length === 0) return null;
  if (planId) {
    const byId = plans.find((p) => String(p._id) === String(planId));
    if (byId) return byId;
  }
  const norm = String(plan || "").trim().toLowerCase();
  if (!norm) return plans[0];

  const candidates = new Set([norm]);
  for (const group of PLAN_ALIAS_GROUPS) {
    if (group.includes(norm)) {
      group.forEach((a) => candidates.add(a));
    }
  }

  return (
    plans.find((p) => candidates.has(String(p.slug || "").trim().toLowerCase())) ||
    plans.find((p) => candidates.has(String(p.name || "").trim().toLowerCase())) ||
    plans[0]
  );
};

const BANGLA_MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

export const formatBanglaDateLabel = (dateStr) => {
  if (!dateStr) return "";
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(dateStr);
  const [, year, month, day] = match;
  const monthIdx = Number(month) - 1;
  const monthName = BANGLA_MONTHS[monthIdx] || month;
  return `${toBanglaDigits(Number(day))} ${monthName} ${toBanglaDigits(Number(year))}`;
};

export const getPlanPricingDisplay = (plan, billingCycle = "monthly") => {
  const isYearly = billingCycle === "yearly";
  const originalMonthly = Number(plan?.originalPriceMonthly ?? plan?.priceMonthly ?? 0);
  const originalYearly = Number(plan?.originalPriceYearly ?? plan?.priceYearly ?? plan?.yearlyPrice ?? 0);
  const effectiveMonthly = Number(plan?.effectivePriceMonthly ?? originalMonthly);
  const effectiveYearly = Number(plan?.effectivePriceYearly ?? originalYearly);

  const hasDiscount = isYearly
    ? Boolean(plan?.hasYearlyDiscount && effectiveYearly < originalYearly)
    : Boolean(plan?.hasMonthlyDiscount && effectiveMonthly < originalMonthly);

  const originalPerMonth = isYearly ? getYearlyMonthlyRate(originalYearly) : originalMonthly;
  const effectivePerMonth = isYearly ? getYearlyMonthlyRate(effectiveYearly) : effectiveMonthly;

  return {
    originalMonthly,
    originalYearly,
    effectiveMonthly,
    effectiveYearly,
    hasDiscount,
    originalPerMonthFormatted: formatBanglaPrice(originalPerMonth, true),
    effectivePerMonthFormatted: formatBanglaPrice(effectivePerMonth, true),
    yearlyBilledOriginal: `${formatBanglaPrice(originalYearly, true)}/বছর`,
    yearlyBilledEffective: `${formatBanglaPrice(effectiveYearly, true)}/বছর`,
    discountPercent: Number(plan?.offer?.discountPercent || 0),
    offerTitle: plan?.offer?.title || "",
    offerEndDateLabel: formatBanglaDateLabel(plan?.offer?.endDate),
  };
};
