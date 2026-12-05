import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Layers,
  Check,
  ShieldAlert,
  Loader2,
  DollarSign,
  Users,
  Award,
  AlignLeft,
  Eye,
  EyeOff,
  Sparkles,
  ListOrdered,
  X,
  GraduationCap,
  UserCheck
} from "lucide-react";
import adminService from "../../services/adminService";
import toast from "react-hot-toast";
import {
  PLAN_ICON_OPTIONS,
  getPlanIcon,
  formatBanglaPrice,
  getYearlyMonthlyRate,
  formatLimitLabel,
  isUnlimitedLimit
} from "../../utils/planUtils";

const INITIAL_FORM = {
  name: "",
  priceMonthly: "",
  priceYearly: "",
  studentLimit: "",
  teacherLimit: "",
  staffLimit: "",
  description: "",
  featuresText: "",
  icon: "Rocket",
  isPopular: false,
  badgeText: "সবচেয়ে জনপ্রিয়",
  isActive: true,
  order: 1
};

const PlanList = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [billingCycle, setBillingCycle] = useState("monthly"); // "monthly" | "yearly"
  const [submitting, setSubmitting] = useState(false);

  // Modals state
  const [modalMode, setModalMode] = useState(null); // "add" | "edit" | null
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const res = await adminService.getPlans();
      setPlans(res.data || []);
    } catch (err) {
      console.error("Failed to fetch plans", err);
      toast.error("Failed to fetch subscription plans.");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setSelectedPlan(null);
    setFormData({
      ...INITIAL_FORM,
      order: plans.length + 1
    });
    setModalMode("add");
  };

  const handleOpenEdit = (plan) => {
    setSelectedPlan(plan);
    setFormData({
      name: plan.name || "",
      priceMonthly: plan.priceMonthly ?? "",
      priceYearly: plan.priceYearly ?? "",
      studentLimit: plan.studentLimit ?? "",
      teacherLimit: plan.teacherLimit ?? 10,
      staffLimit: plan.staffLimit ?? 5,
      description: plan.description || "",
      featuresText: Array.isArray(plan.features) ? plan.features.join("\n") : "",
      icon: plan.icon || "Rocket",
      isPopular: Boolean(plan.isPopular),
      badgeText: plan.badgeText || "সবচেয়ে জনপ্রিয়",
      isActive: plan.isActive !== false,
      order: plan.order ?? 1
    });
    setModalMode("edit");
  };

  const handleOpenDelete = (plan) => {
    setSelectedPlan(plan);
    setIsDeleteOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        name: formData.name.trim(),
        priceMonthly: Number(formData.priceMonthly),
        priceYearly: Number(formData.priceYearly),
        studentLimit: Number(formData.studentLimit),
        teacherLimit: Number(formData.teacherLimit === "" ? 10 : formData.teacherLimit),
        staffLimit: Number(formData.staffLimit === "" ? 5 : formData.staffLimit),
        description: formData.description.trim(),
        features: formData.featuresText
          .split("\n")
          .map((f) => f.trim())
          .filter(Boolean),
        icon: formData.icon,
        isPopular: Boolean(formData.isPopular),
        badgeText: formData.badgeText.trim() || "সবচেয়ে জনপ্রিয়",
        isActive: Boolean(formData.isActive),
        order: Number(formData.order) || 0
      };

      if (modalMode === "edit" && selectedPlan?._id) {
        await adminService.updatePlan(selectedPlan._id, payload);
        toast.success("Subscription plan updated! Home page synced.");
      } else {
        await adminService.createPlan(payload);
        toast.success("Subscription plan created! Now visible on Home page.");
      }

      setModalMode(null);
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (plan) => {
    const nextActive = plan.isActive === false;
    try {
      await adminService.togglePlanStatus(plan._id, nextActive);
      toast.success(nextActive ? "Plan visible on Home page" : "Plan hidden from Home page");
      setPlans((prev) =>
        prev.map((p) => (p._id === plan._id ? { ...p, isActive: nextActive } : p))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update visibility.");
    }
  };

  const handleDeleteSubmit = async () => {
    try {
      await adminService.deletePlan(selectedPlan._id);
      toast.success("Subscription plan deleted successfully!");
      setIsDeleteOpen(false);
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete plan.");
    }
  };

  const filteredPlans = plans.filter(
    (plan) =>
      plan.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in font-bangla">
      {/* Header section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#1C7D5A]" /> SaaS Subscription Plans
          </h1>

        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Home-style Monthly / Yearly preview toggle */}
          <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-full border border-slate-200/80 shadow-2xs">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${billingCycle === "monthly"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              মাসিক
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${billingCycle === "yearly"
                  ? "bg-white text-[#1C7D5A] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <span>বার্ষিক</span>
              <span className="bg-[#e8f6f0] text-[#1C7D5A] text-[10px] font-bold px-2 py-0.5 rounded-full">
                -১৭%
              </span>
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search plans..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 w-full sm:w-56 text-sm shadow-2xs"
            />
          </div>

          <button
            onClick={handleOpenAdd}
            className="bg-[#1C7D5A] hover:bg-[#156346] text-white px-5 py-2.5 rounded-xl font-semibold text-sm shadow-md shadow-emerald-800/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Dynamic Plan
          </button>
        </div>
      </div>

      {/* Plan Grid (Matching Home Page Package.jsx design) */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-20 space-y-4">
          <Loader2 className="w-10 h-10 text-[#1C7D5A] animate-spin" />
          <p className="text-slate-500 text-sm">Fetching subscriptions data...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8 items-stretch pt-4">
          {filteredPlans.map((plan, index) => {
            const IconComponent = getPlanIcon(plan.icon, index);
            const isPopular = Boolean(plan.isPopular);
            const isActive = plan.isActive !== false;
            const monthlyFormatted = formatBanglaPrice(plan.priceMonthly);
            const yearlyMonthlyRate = getYearlyMonthlyRate(plan.priceYearly);
            const currentPrice =
              billingCycle === "yearly"
                ? formatBanglaPrice(yearlyMonthlyRate)
                : monthlyFormatted;
            const yearlyBilled = `${formatBanglaPrice(plan.priceYearly, true)}/বছর`;

            return (
              <div
                key={plan._id}
                className={`relative bg-white rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 ${isPopular
                    ? "border-2 border-[#1C7D5A] shadow-[0_12px_36px_-6px_rgba(28,125,90,0.12)]"
                    : "border border-slate-200/80 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.03)] hover:shadow-xl hover:border-slate-300"
                  } ${!isActive ? "opacity-65" : ""}`}
              >
                {/* Popular badge (same as Home Page) */}
                {isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#f59e0b] text-slate-950 font-bold text-xs px-4 py-0.5 rounded-full shadow-xs whitespace-nowrap tracking-wide">
                    {plan.badgeText || "সবচেয়ে জনপ্রিয়"}
                  </div>
                )}

                <div>
                  {/* Top Row: Icon Box + Super Admin Status Controls */}
                  <div className="flex items-start justify-between gap-2 mb-5">
                    <div className="w-11 h-11 rounded-xl bg-[#fdf8ec] flex items-center justify-center text-[#d97706] shadow-2xs shrink-0">
                      <IconComponent className="w-5 h-5 stroke-[2.2]" />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <Users className="w-3 h-3 text-[#1C7D5A]" />
                        {formatLimitLabel(plan.studentLimit)} S
                      </span>
                      <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <GraduationCap className="w-3 h-3 text-[#1C7D5A]" />
                        {formatLimitLabel(plan.teacherLimit ?? 10)} T
                      </span>
                      <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-[#1C7D5A]" />
                        {formatLimitLabel(plan.staffLimit ?? 5)} St
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(plan)}
                        title={isActive ? "Visible on Home Page (click to hide)" : "Hidden from Home Page (click to show)"}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors cursor-pointer ${isActive
                            ? "bg-emerald-50 text-[#1C7D5A] hover:bg-emerald-100"
                            : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                          }`}
                      >
                        {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {isActive ? "Live" : "Hidden"}
                      </button>
                    </div>
                  </div>

                  {/* Plan Name */}
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-1">
                    {plan.name}
                  </h3>

                  {/* Subtitle / Description */}
                  <p className="text-slate-500 text-xs sm:text-sm font-normal mb-5 min-h-[20px]">
                    {plan.description || "No description provided."}
                  </p>

                  {/* Price Section (same layout as Home Page) */}
                  <div className="mb-2 flex items-baseline gap-1 flex-wrap">
                    <span className="text-3xl sm:text-4xl font-black text-[#1C7D5A] tracking-tight">
                      {currentPrice}
                    </span>
                    <span className="text-xs sm:text-sm text-slate-500 font-normal">
                      /মাস
                    </span>
                    {billingCycle === "yearly" && (
                      <span className="ml-2 text-[11px] text-emerald-700 bg-emerald-50 font-medium px-2 py-0.5 rounded-md">
                        বিল্ড {yearlyBilled}
                      </span>
                    )}
                  </div>

                  {/* Admin quick rate reference */}
                  <p className="text-[11px] text-slate-400 mb-5">
                    Monthly: {plan.priceMonthly} TK • Yearly: {plan.priceYearly} TK • Order: #{plan.order ?? 0}
                  </p>

                  {/* Home CTA Preview Button */}
                  <div
                    className={`w-full py-2.5 sm:py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 mb-7 select-none ${isPopular
                        ? "bg-[#1C7D5A] text-white shadow-md shadow-emerald-800/20"
                        : "bg-[#f8faf9] text-slate-800 border border-slate-200/90"
                      }`}
                  >
                    <span>সাবস্ক্রিপশন কিনুন</span>
                  </div>

                  {/* Features List (same as Home Page) */}
                  <div className="space-y-3 pt-3 border-t border-slate-100 mb-6">
                    {plan.features && plan.features.length > 0 ? (
                      plan.features.map((feat, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 font-medium"
                        >
                          <Check className="w-4 h-4 text-[#1C7D5A] stroke-[2.5] shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 italic">No specific features configured.</p>
                    )}
                  </div>
                </div>

                {/* Super Admin Actions Footer */}
                <div className="border-t border-slate-100 pt-4 flex gap-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(plan)}
                    className="flex-1 py-2 px-3 border border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" /> Edit Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDelete(plan)}
                    className="py-2 px-3 border border-red-100 text-red-500 hover:bg-red-50 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    title="Delete Plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredPlans.length === 0 && (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
              No subscription plans matching your filter.
            </div>
          )}
        </div>
      )}

      {/* ================= ADD / EDIT MODAL ================= */}
      {modalMode &&
        createPortal(
          <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/50 backdrop-blur-sm p-4 sm:p-6 flex justify-center items-center font-bangla">
            <div className="fixed inset-0" onClick={() => setModalMode(null)} />
            <div className="relative my-auto bg-white rounded-2xl shadow-xl border border-slate-100 max-w-lg w-full p-6 space-y-4 z-10 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#1C7D5A]" />
                  <h2 className="text-xl font-bold text-slate-900">
                    {modalMode === "edit"
                      ? `Edit Plan: ${selectedPlan?.name}`
                      : "Add Subscription Plan"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Plan Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. বেসিক / স্ট্যান্ডার্ড"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                      <ListOrdered className="w-3.5 h-3.5 text-[#1C7D5A]" /> Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      placeholder="1"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.order}
                      onChange={(e) => setFormData({ ...formData, order: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-[#1C7D5A]" /> Monthly Price (BDT)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="950"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.priceMonthly}
                      onChange={(e) =>
                        setFormData({ ...formData, priceMonthly: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-medium text-slate-700 flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Yearly Price (BDT)
                      </label>
                      {Number(formData.priceMonthly) > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              priceYearly: String(Math.round(Number(formData.priceMonthly) * 12 * 0.83))
                            })
                          }
                          className="text-[11px] font-semibold text-[#1C7D5A] hover:underline cursor-pointer"
                        >
                          -17% Auto Fill
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="9462"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.priceYearly}
                      onChange={(e) =>
                        setFormData({ ...formData, priceYearly: e.target.value })
                      }
                    />
                    {Number(formData.priceYearly) > 0 && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Monthly rate on toggle: {formatBanglaPrice(getYearlyMonthlyRate(formData.priceYearly))}/মাস
                      </p>
                    )}
                  </div>
                </div>

                {/* Capacity Quotas (Students / Teachers / Staff) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: "studentLimit", label: "Student Limit", Icon: Users, placeholder: "150" },
                    { key: "teacherLimit", label: "Teacher Limit", Icon: GraduationCap, placeholder: "10" },
                    { key: "staffLimit", label: "Staff Limit", Icon: UserCheck, placeholder: "5" }
                  ].map(({ key, label, Icon, placeholder }) => {
                    const isUnl = isUnlimitedLimit(formData[key]);
                    return (
                      <div key={key} className="bg-slate-50/70 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                            <Icon className="w-3.5 h-3.5 text-[#1C7D5A]" /> {label}
                          </label>
                          <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1C7D5A] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isUnl}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  [key]: e.target.checked ? -1 : placeholder
                                })
                              }
                              className="w-3 h-3 accent-[#1C7D5A] cursor-pointer"
                            />
                            Unl.
                          </label>
                        </div>
                        <input
                          type="number"
                          required
                          min={-1}
                          disabled={isUnl}
                          placeholder={placeholder}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm disabled:bg-slate-100 disabled:text-slate-400"
                          value={isUnl ? "" : formData[key]}
                          onChange={(e) =>
                            setFormData({ ...formData, [key]: e.target.value })
                          }
                        />
                        {isUnl && (
                          <p className="text-[10px] font-semibold text-[#1C7D5A]">Unlimited (-1)</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                    <AlignLeft className="w-3.5 h-3.5 text-[#1C7D5A]" /> Subtitle / Description
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ছোট প্রতিষ্ঠানের জন্য"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>

                {/* Icon selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Card Icon
                  </label>
                  <div className="grid grid-cols-7 gap-2">
                    {PLAN_ICON_OPTIONS.map(({ value, label, Icon }) => {
                      const active = formData.icon === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setFormData({ ...formData, icon: value })}
                          title={label}
                          className={`p-2.5 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${active
                              ? "bg-[#fdf8ec] border-[#d97706] text-[#d97706] shadow-2xs"
                              : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                            }`}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Popular & Visibility toggles */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={formData.isPopular}
                        onChange={(e) =>
                          setFormData({ ...formData, isPopular: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                      />
                      <Sparkles className="w-4 h-4 text-[#d97706]" />
                      <span>Highlight as Popular</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={formData.isActive}
                        onChange={(e) =>
                          setFormData({ ...formData, isActive: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                      />
                      <span>Show on Home Page</span>
                    </label>
                  </div>

                  {formData.isPopular && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Popular Badge Text
                      </label>
                      <input
                        type="text"
                        placeholder="সবচেয়ে জনপ্রিয়"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] text-sm"
                        value={formData.badgeText}
                        onChange={(e) =>
                          setFormData({ ...formData, badgeText: e.target.value })
                        }
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Features List (One feature per line)
                  </label>
                  <textarea
                    rows={4}
                    placeholder={"১০০ ছাত্র\n৫ ইউজার\nবেসিক রিপোর্ট\nইমেইল সাপোর্ট"}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-xs"
                    value={formData.featuresText}
                    onChange={(e) =>
                      setFormData({ ...formData, featuresText: e.target.value })
                    }
                  ></textarea>
                </div>

                <div className="pt-3 flex gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-[#1C7D5A] hover:bg-[#156346] disabled:opacity-60 text-white py-2.5 rounded-xl font-semibold text-sm shadow-md shadow-emerald-800/20 transition-all active:scale-95 cursor-pointer"
                  >
                    {submitting
                      ? "Saving..."
                      : modalMode === "edit"
                        ? "Save Changes"
                        : "Save Plan"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ================= DELETE CONFIRMATION ================= */}
      {isDeleteOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/50 backdrop-blur-sm p-4 sm:p-6 flex justify-center items-center font-bangla">
            <div className="fixed inset-0" onClick={() => setIsDeleteOpen(false)} />
            <div className="relative my-auto bg-white rounded-2xl shadow-xl border border-slate-100 max-w-sm w-full p-6 space-y-4 text-center z-10">
              <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-100">
                <ShieldAlert className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900">Delete Subscription Plan</h3>
                <p className="text-slate-500 text-sm mt-1">
                  Are you sure you want to delete plan{" "}
                  <span className="font-semibold text-slate-800">"{selectedPlan?.name}"</span>?
                  This action is irreversible.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setIsDeleteOpen(false)}
                  className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteSubmit}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-xl font-medium text-sm shadow-lg shadow-red-500/20 transition-all active:scale-95 cursor-pointer"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default PlanList;
