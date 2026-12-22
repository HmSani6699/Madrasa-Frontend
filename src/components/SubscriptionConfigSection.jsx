import {
  Activity,
  Calendar,
  DollarSign,
  GraduationCap,
  PlusCircle,
  UserCheck,
  Users,
} from "lucide-react";
import {
  computeEffectiveLimit,
  formatBanglaPrice,
  formatLimitLabel,
  isUnlimitedLimit,
  toBanglaDigits,
} from "../utils/planUtils";

/**
 * Shared SaaS subscription & per-madrasa add-on configuration block
 * used by both AddMadrasaModal and EditMadrasaModal.
 */
const SubscriptionConfigSection = ({
  plans = [],
  plansLoading = false,
  formData,
  onPlanOrCycleChange,
  onAddonChange,
  onAddonPriceChange,
  onFieldChange,
  language = "en",
  hideDueDate = false,
}) => {
  const isBn = language === "bn";

  const labels = isBn
    ? {
      sectionTitle: "সাবস্ক্রিপশন ও অতিরিক্ত সুবিধা (অ্যাড-অন)",
      loadingPlans: "প্ল্যান লোড হচ্ছে...",
      packageLabel: "প্যাকেজ নির্বাচন করুন",
      billingCycleLabel: "বিলিং চক্র",
      monthly: "মাসিক",
      yearly: "বার্ষিক",
      addonsTitle: "অতিরিক্ত ধারণক্ষমতা (এই মাদ্রাসার জন্য)",
      students: "শিক্ষার্থী",
      teachers: "শিক্ষক",
      staff: "স্টাফ",
      studentShort: "শিক্ষার্থী",
      teacherShort: "শিক্ষক",
      staffShort: "স্টাফ",
      baseLimit: "মূল সীমা",
      totalAllowed: "মোট অনুমোদিত:",
      addonFee: "অ্যাড-অন ফি (টাকা)",
      basePlan: "মূল প্ল্যান:",
      totalPrice: "মোট মূল্য (টাকা)",
      dueDate: "পরিশোধের শেষ তারিখ",
      unlimited: "আনলিমিটেড",
      fallbackPlan: "বেসিক",
    }
    : {
      sectionTitle: "SaaS Subscription & Per-Madrasa Add-ons",
      loadingPlans: "Loading plans...",
      packageLabel: "Dynamic Package",
      billingCycleLabel: "Billing Cycle",
      monthly: "Monthly Cycle",
      yearly: "Yearly Cycle",
      addonsTitle: "Extra Capacity Add-ons (Specific to this Madrasa)",
      students: "Students",
      teachers: "Teachers",
      staff: "Staff",
      studentShort: "S",
      teacherShort: "T",
      staffShort: "St",
      baseLimit: "Base",
      totalAllowed: "Total Allowed:",
      addonFee: "Add-on Fee (BDT)",
      basePlan: "Base Plan:",
      totalPrice: "Total Price (BDT)",
      dueDate: "Due Date",
      unlimited: "Unlimited",
      fallbackPlan: "Basic",
    };

  const formatLimit = (value, unit = "") => {
    if (!isBn) return formatLimitLabel(value, unit);
    if (isUnlimitedLimit(value)) return labels.unlimited;
    const num = Number(value);
    const display = toBanglaDigits(Number.isFinite(num) ? num : 0);
    return unit ? `${display} ${unit}` : display;
  };

  const effectiveStudents = computeEffectiveLimit(
    formData.baseStudentLimit,
    formData.extraStudents
  );
  const effectiveTeachers = computeEffectiveLimit(
    formData.baseTeacherLimit,
    formData.extraTeachers
  );
  const effectiveStaff = computeEffectiveLimit(
    formData.baseStaffLimit,
    formData.extraStaff
  );

  const renderAddonField = ({
    label,
    Icon,
    baseLimit,
    addonValue,
    effectiveLimit,
    fieldKey,
  }) => {
    const unlimited = isUnlimitedLimit(baseLimit);
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1">
            <Icon className="w-3.5 h-3.5 text-primary" />
            {label}
          </span>
          <span className="text-[11px] text-slate-400">
            {labels.baseLimit}: {formatLimit(baseLimit)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            disabled={unlimited}
            placeholder="0"
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-sm disabled:bg-slate-100 disabled:text-slate-400"
            value={unlimited ? 0 : addonValue}
            onChange={(e) =>
              onAddonChange(fieldKey, Math.max(0, Number(e.target.value) || 0))
            }
          />
        </div>

      </div>
    );
  };

  return (
    <div className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200/70 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-1">
        <h3
          className={
            isBn
              ? "text-sm font-semibold text-slate-700 flex items-center gap-2"
              : "text-xs font-semibold text-gray-400 uppercase tracking-wider"
          }
        >
          {isBn && <Activity className="w-4 h-4 text-primary" />}
          {labels.sectionTitle}
        </h3>
        {plansLoading && (
          <span className="text-[11px] text-slate-400">
            {labels.loadingPlans}
          </span>
        )}
      </div>

      {/* Plan Tier & Billing Cycle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-primary" />{" "}
            {labels.packageLabel}
          </label>
          <select
            className="w-full px-4 py-2 rounded-[8px]  border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all bg-white cursor-pointer text-sm text-slate-800"
            value={formData.planId || ""}
            onChange={(e) => onPlanOrCycleChange("planId", e.target.value)}
          >
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({formatLimit(p.studentLimit, labels.studentShort)} /{" "}
                {formatLimit(p.teacherLimit, labels.teacherShort)} /{" "}
                {formatLimit(p.staffLimit, labels.staffShort)})
              </option>
            ))}
            {plans.length === 0 && (
              <option value="">
                {formData.plan || labels.fallbackPlan} (
                {formatLimit(formData.baseStudentLimit)} {labels.students})
              </option>
            )}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            {labels.billingCycleLabel}
          </label>
          <select
            className="w-full px-4 py-2 rounded-[8px]  border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all bg-white cursor-pointer text-sm text-slate-800"
            value={formData.billingCycle}
            onChange={(e) => onPlanOrCycleChange("billingCycle", e.target.value)}
          >
            <option value="monthly">{labels.monthly}</option>
            <option value="yearly">{labels.yearly}</option>
          </select>
        </div>
      </div>

      {/* Per-Madrasa Capacity Add-ons */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
          <PlusCircle className="w-3.5 h-3.5 text-primary" />
          {labels.addonsTitle}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {renderAddonField({
            label: labels.students,
            Icon: Users,
            baseLimit: formData.baseStudentLimit,
            addonValue: formData.extraStudents,
            effectiveLimit: effectiveStudents,
            fieldKey: "extraStudents",
          })}
          {renderAddonField({
            label: labels.teachers,
            Icon: GraduationCap,
            baseLimit: formData.baseTeacherLimit,
            addonValue: formData.extraTeachers,
            effectiveLimit: effectiveTeachers,
            fieldKey: "extraTeachers",
          })}
          {renderAddonField({
            label: labels.staff,
            Icon: UserCheck,
            baseLimit: formData.baseStaffLimit,
            addonValue: formData.extraStaff,
            effectiveLimit: effectiveStaff,
            fieldKey: "extraStaff",
          })}
        </div>
      </div>

      {/* Pricing & Due Date */}
      <div className={`grid grid-cols-1 ${hideDueDate ? "sm:grid-cols-2" : "sm:grid-cols-3"} gap-4`}>
        <div>
          <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />{" "}
            {labels.addonFee}
          </label>
          <input
            type="number"
            min={0}
            className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all text-sm bg-white"
            value={formData.addonPrice}
            onChange={(e) =>
              onAddonPriceChange(Math.max(0, Number(e.target.value) || 0))
            }
          />
          <p className="text-[11px] text-slate-400 mt-1">
            {labels.basePlan}{" "}
            {isBn
              ? formatBanglaPrice(formData.basePrice || 0, true)
              : `৳${Number(formData.basePrice || 0)}`}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-primary" />{" "}
            {labels.totalPrice}
          </label>
          <input
            type="number"
            min={0}
            required
            className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all text-sm bg-white font-semibold"
            value={formData.price}
            onChange={(e) =>
              onFieldChange("price", Math.max(0, Number(e.target.value) || 0))
            }
          />
        </div>

        {!hideDueDate && (
          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-primary" /> {labels.dueDate}
            </label>
            <input
              type="date"
              required
              className="w-full px-4 py-2.5 rounded-[8px] border border-slate-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all text-sm bg-white"
              value={formData.nextBillingDate}
              onChange={(e) => onFieldChange("nextBillingDate", e.target.value)}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default SubscriptionConfigSection;
