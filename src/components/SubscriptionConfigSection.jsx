import {
  Activity,
  Calendar,
  DollarSign,
  GraduationCap,
  PlusCircle,
  UserCheck,
  Users,
} from "lucide-react";
import { computeEffectiveLimit, formatLimitLabel, isUnlimitedLimit } from "../utils/planUtils";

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
}) => {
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
      <div className="bg-white rounded-xl border border-gray-200/80 p-3 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-gray-600">
          <span className="flex items-center gap-1">
            <Icon className="w-3.5 h-3.5 text-primary" />
            {label}
          </span>
          <span className="text-[11px] text-gray-400">
            Base: {formatLimitLabel(baseLimit)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-emerald-600 shrink-0">+</span>
          <input
            type="number"
            min={0}
            disabled={unlimited}
            placeholder="0"
            className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm disabled:bg-gray-100 disabled:text-gray-400"
            value={unlimited ? 0 : addonValue}
            onChange={(e) => onAddonChange(fieldKey, Math.max(0, Number(e.target.value) || 0))}
          />
        </div>
        <div className="text-[11px] font-semibold text-primary flex items-center justify-between pt-0.5">
          <span>Total Allowed:</span>
          <span>{formatLimitLabel(effectiveLimit)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          SaaS Subscription & Per-Madrasa Add-ons
        </h3>
        {plansLoading && (
          <span className="text-[11px] text-gray-400">Loading plans...</span>
        )}
      </div>

      {/* Plan Tier & Billing Cycle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-primary" /> Dynamic Package
          </label>
          <select
            className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all bg-white cursor-pointer text-sm"
            value={formData.planId || ""}
            onChange={(e) => onPlanOrCycleChange("planId", e.target.value)}
          >
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({formatLimitLabel(p.studentLimit, "S")} /{" "}
                {formatLimitLabel(p.teacherLimit, "T")} /{" "}
                {formatLimitLabel(p.staffLimit, "St")})
              </option>
            ))}
            {plans.length === 0 && (
              <option value="">
                {formData.plan || "Basic"} ({formatLimitLabel(formData.baseStudentLimit)} Students)
              </option>
            )}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Billing Cycle
          </label>
          <select
            className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all bg-white cursor-pointer text-sm"
            value={formData.billingCycle}
            onChange={(e) => onPlanOrCycleChange("billingCycle", e.target.value)}
          >
            <option value="monthly">Monthly Cycle</option>
            <option value="yearly">Yearly Cycle</option>
          </select>
        </div>
      </div>

      {/* Per-Madrasa Capacity Add-ons */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
          <PlusCircle className="w-3.5 h-3.5 text-primary" />
          Extra Capacity Add-ons (Specific to this Madrasa)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {renderAddonField({
            label: "Students",
            Icon: Users,
            baseLimit: formData.baseStudentLimit,
            addonValue: formData.extraStudents,
            effectiveLimit: effectiveStudents,
            fieldKey: "extraStudents",
          })}
          {renderAddonField({
            label: "Teachers",
            Icon: GraduationCap,
            baseLimit: formData.baseTeacherLimit,
            addonValue: formData.extraTeachers,
            effectiveLimit: effectiveTeachers,
            fieldKey: "extraTeachers",
          })}
          {renderAddonField({
            label: "Staff",
            Icon: UserCheck,
            baseLimit: formData.baseStaffLimit,
            addonValue: formData.extraStaff,
            effectiveLimit: effectiveStaff,
            fieldKey: "extraStaff",
          })}
        </div>
      </div>

      {/* Pricing & Due Date */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Add-on Fee (BDT)
          </label>
          <input
            type="number"
            min={0}
            className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm bg-white"
            value={formData.addonPrice}
            onChange={(e) =>
              onAddonPriceChange(Math.max(0, Number(e.target.value) || 0))
            }
          />
          <p className="text-[11px] text-gray-400 mt-1">
            Base Plan: ৳{Number(formData.basePrice || 0)}
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-primary" /> Total Price (BDT)
          </label>
          <input
            type="number"
            min={0}
            required
            className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm bg-white font-semibold"
            value={formData.price}
            onChange={(e) =>
              onFieldChange("price", Math.max(0, Number(e.target.value) || 0))
            }
          />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-primary" /> Due Date
          </label>
          <input
            type="date"
            required
            className="w-full px-4 py-2 rounded-xl border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm bg-white"
            value={formData.nextBillingDate}
            onChange={(e) => onFieldChange("nextBillingDate", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
};

export default SubscriptionConfigSection;
