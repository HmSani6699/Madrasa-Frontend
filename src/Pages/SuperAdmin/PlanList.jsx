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
  UserCheck,
  Tag,
  Calendar
} from "lucide-react";
import adminService from "../../services/adminService";
import toast from "react-hot-toast";
import {
  PLAN_ICON_OPTIONS,
  getPlanIcon,
  isUnlimitedLimit,
  toBanglaDigits,
  getPlanPricingDisplay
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

const INITIAL_OFFER = {
  isActive: false,
  title: "নতুন বছর অফার",
  discountPercent: 30,
  startDate: "",
  endDate: "",
  applyToMonthly: true,
  applyToYearly: true,
  isCurrentlyValid: false
};

const PlanList = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [billingCycle, setBillingCycle] = useState("monthly"); // "monthly" | "yearly"
  const [submitting, setSubmitting] = useState(false);

  // Global Promotional Offer state
  const [offerForm, setOfferForm] = useState(INITIAL_OFFER);
  const [savingOffer, setSavingOffer] = useState(false);
  const [showOfferPanel, setShowOfferPanel] = useState(true);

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
      if (res.offer) {
        setOfferForm({ ...INITIAL_OFFER, ...res.offer });
      }
    } catch (err) {
      console.error("Failed to fetch plans", err);
      toast.error("সাবস্ক্রিপশন প্ল্যান লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOffer = async (e) => {
    e.preventDefault();
    try {
      setSavingOffer(true);
      const res = await adminService.updatePlanOffer({
        isActive: Boolean(offerForm.isActive),
        title: offerForm.title?.trim() || "নতুন বছর অফার",
        discountPercent: Number(offerForm.discountPercent) || 0,
        startDate: offerForm.startDate || "",
        endDate: offerForm.endDate || "",
        applyToMonthly: Boolean(offerForm.applyToMonthly),
        applyToYearly: Boolean(offerForm.applyToYearly),
      });
      if (res?.data) {
        setOfferForm({ ...INITIAL_OFFER, ...res.data });
      }
      toast.success("অফার সেটিংস সেভ করা হয়েছে এবং হোম পেজে আপডেট হয়েছে!");
      await fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || "অফার সেটিংস সেভ করা যায়নি।");
    } finally {
      setSavingOffer(false);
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
        toast.success("সাবস্ক্রিপশন প্ল্যান আপডেট হয়েছে! হোম পেজে সিঙ্ক করা হয়েছে।");
      } else {
        await adminService.createPlan(payload);
        toast.success("নতুন সাবস্ক্রিপশন প্ল্যান তৈরি হয়েছে! এখন হোম পেজে দেখা যাবে।");
      }

      setModalMode(null);
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || "প্ল্যান সেভ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (plan) => {
    const nextActive = plan.isActive === false;
    try {
      await adminService.togglePlanStatus(plan._id, nextActive);
      toast.success(nextActive ? "প্ল্যানটি হোম পেজে দৃশ্যমান করা হয়েছে" : "প্ল্যানটি হোম পেজ থেকে লুকানো হয়েছে");
      setPlans((prev) =>
        prev.map((p) => (p._id === plan._id ? { ...p, isActive: nextActive } : p))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "দৃশ্যমানতা পরিবর্তন করা যায়নি।");
    }
  };

  const handleDeleteSubmit = async () => {
    try {
      await adminService.deletePlan(selectedPlan._id);
      toast.success("সাবস্ক্রিপশন প্ল্যান সফলভাবে মুছে ফেলা হয়েছে!");
      setIsDeleteOpen(false);
      fetchPlans();
    } catch (err) {
      toast.error(err.response?.data?.message || "প্ল্যানটি মুছে ফেলা যায়নি।");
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
            <Layers className="w-6 h-6 text-[#1C7D5A]" /> সাবস্ক্রিপশন প্ল্যানসমূহ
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



          <button
            type="button"
            onClick={() => setShowOfferPanel((prev) => !prev)}
            className={`px-4 py-2.5 rounded-[8px] font-semibold text-sm flex items-center gap-2 border transition-all cursor-pointer ${offerForm.isCurrentlyValid
              ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
          >
            <Tag className="w-4 h-4 text-[#d97706]" />
            <span>
              {offerForm.isCurrentlyValid
                ? `${offerForm.title} (-${toBanglaDigits(offerForm.discountPercent)}%)`
                : "অফার / ডিসকাউন্ট সেটিংস"}
            </span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="bg-[#1C7D5A] hover:bg-[#156346] text-white px-5 py-2.5 rounded-[8px] font-semibold text-sm shadow-md shadow-emerald-800/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন প্ল্যান যোগ করুন
          </button>
        </div>
      </div>

      {/* Global Promotional Campaign Offer Panel */}
      {showOfferPanel && (
        <form
          onSubmit={handleSaveOffer}
          className="bg-white rounded-2xl border border-amber-200/80 shadow-xs p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#d97706] flex items-center justify-center">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  বিশেষ অফার ও ডিসকাউন্ট ক্যাম্পেইন
                </h2>
                <p className="text-xs text-slate-500">
                  মূল দাম অপরিবর্তিত রেখে নির্দিষ্ট সময়ের জন্য সব প্যাকেজে ফ্ল্যাট ডিসকাউন্ট চালু করুন।
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={offerForm.isActive}
                onChange={(e) =>
                  setOfferForm({ ...offerForm, isActive: e.target.checked })
                }
                className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
              />
              <span>{offerForm.isActive ? "অফার চালু আছে" : "অফার বন্ধ আছে"}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                অফারের শিরোনাম
              </label>
              <input
                type="text"
                placeholder="যেমন: নতুন বছর অফার"
                value={offerForm.title}
                onChange={(e) =>
                  setOfferForm({ ...offerForm, title: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1C7D5A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ডিসকাউন্ট (%)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                placeholder="30"
                value={offerForm.discountPercent}
                onChange={(e) =>
                  setOfferForm({ ...offerForm, discountPercent: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1C7D5A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> শুরুর তারিখ (ঐচ্ছিক)
              </label>
              <input
                type="date"
                value={offerForm.startDate}
                onChange={(e) =>
                  setOfferForm({ ...offerForm, startDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1C7D5A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> শেষ তারিখ (অটো বন্ধ হবে)
              </label>
              <input
                type="date"
                value={offerForm.endDate}
                onChange={(e) =>
                  setOfferForm({ ...offerForm, endDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-[#1C7D5A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offerForm.applyToMonthly}
                  onChange={(e) =>
                    setOfferForm({ ...offerForm, applyToMonthly: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                />
                <span>মাসিক প্যাকেজে প্রযোজ্য</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offerForm.applyToYearly}
                  onChange={(e) =>
                    setOfferForm({ ...offerForm, applyToYearly: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                />
                <span>বার্ষিক প্যাকেজে প্রযোজ্য</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingOffer}
              className="bg-[#1C7D5A] hover:bg-[#156346] disabled:opacity-60 text-white px-5 py-2 rounded-xl font-semibold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
            >
              {savingOffer ? "সেভ হচ্ছে..." : "অফার সেভ করুন"}
            </button>
          </div>
        </form>
      )}

      {/* Plan Grid (Matching Home Page Package.jsx design) */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-20 space-y-4">
          <Loader2 className="w-10 h-10 text-[#1C7D5A] animate-spin" />
          <p className="text-slate-500 text-sm">সাবস্ক্রিপশন তথ্য লোড হচ্ছে...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8 items-stretch pt-4">
          {filteredPlans.map((plan, index) => {
            const IconComponent = getPlanIcon(plan.icon, index);
            const isPopular = Boolean(plan.isPopular);
            const isActive = plan.isActive !== false;
            const pricing = getPlanPricingDisplay(plan, billingCycle);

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
                        {isUnlimitedLimit(plan.studentLimit)
                          ? "আনলিমিটেড ছাত্র"
                          : `${toBanglaDigits(plan.studentLimit ?? 0)} ছাত্র`}
                      </span>
                      <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <GraduationCap className="w-3 h-3 text-[#1C7D5A]" />
                        {isUnlimitedLimit(plan.teacherLimit ?? 10)
                          ? "আনলিমিটেড শিক্ষক"
                          : `${toBanglaDigits(plan.teacherLimit ?? 10)} শিক্ষক`}
                      </span>
                      <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-[#1C7D5A]" />
                        {isUnlimitedLimit(plan.staffLimit ?? 5)
                          ? "আনলিমিটেড স্টাফ"
                          : `${toBanglaDigits(plan.staffLimit ?? 5)} স্টাফ`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(plan)}
                        title={
                          isActive
                            ? "হোম পেজে দৃশ্যমান (লুকাতে ক্লিক করুন)"
                            : "হোম পেজ থেকে লুকানো (দেখাতে ক্লিক করুন)"
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors cursor-pointer ${isActive
                          ? "bg-emerald-50 text-[#1C7D5A] hover:bg-emerald-100"
                          : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                          }`}
                      >
                        {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        {isActive ? "দৃশ্যমান" : "লুকানো"}
                      </button>
                    </div>
                  </div>

                  {/* Plan Name */}
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-1">
                    {plan.name}
                  </h3>

                  {/* Subtitle / Description */}
                  <p className="text-slate-500 text-xs sm:text-sm font-normal mb-5 min-h-[20px]">
                    {plan.description || "কোনো বিবরণ দেওয়া হয়নি।"}
                  </p>

                  {/* Price Section (same layout as Home Page) */}
                  <div className="mb-2">
                    {pricing.hasDiscount && (
                      <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1.5">
                        <Tag className="w-3 h-3 text-[#d97706]" />
                        <span>
                          {pricing.offerTitle} (-{toBanglaDigits(pricing.discountPercent)}%)
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      {pricing.hasDiscount && (
                        <span className="text-lg font-bold text-slate-400 line-through">
                          {pricing.originalPerMonthFormatted}
                        </span>
                      )}
                      <span className="text-3xl sm:text-4xl font-black text-[#1C7D5A] tracking-tight">
                        {pricing.effectivePerMonthFormatted}
                      </span>
                      <span className="text-xs sm:text-sm text-slate-500 font-normal">
                        /মাস
                      </span>
                      {billingCycle === "yearly" && (
                        <span className="ml-1 text-[11px] text-emerald-700 bg-emerald-50 font-medium px-2 py-0.5 rounded-md">
                          বিল্ড {pricing.yearlyBilledEffective}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Admin quick rate reference */}
                  <p className="text-[11px] text-slate-400 mb-5">
                    মূল মাসিক: ৳{toBanglaDigits(plan.priceMonthly)} • মূল বার্ষিক: ৳{toBanglaDigits(plan.priceYearly)} • ক্রম: #{toBanglaDigits(plan.order ?? 0)}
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
                      <p className="text-xs text-slate-400 italic">কোনো বিশেষ ফিচার যোগ করা হয়নি।</p>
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
                    <Edit className="w-3.5 h-3.5" /> এডিট করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDelete(plan)}
                    className="py-2 px-3 border border-red-100 text-red-500 hover:bg-red-50 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    title="প্ল্যান মুছুন"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredPlans.length === 0 && (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
              আপনার অনুসন্ধানের সাথে মিলে এমন কোনো প্ল্যান পাওয়া যায়নি।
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
                      ? `প্ল্যান এডিট: ${selectedPlan?.name}`
                      : "নতুন সাবস্ক্রিপশন প্ল্যান"}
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
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    প্ল্যানের নাম
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: বেসিক / স্ট্যান্ডার্ড"
                    className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      মাসিক মূল্য (টাকা)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="950"
                      className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.priceMonthly}
                      onChange={(e) =>
                        setFormData({ ...formData, priceMonthly: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      বার্ষিক মূল্য (টাকা)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="9462"
                      className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                      value={formData.priceYearly}
                      onChange={(e) =>
                        setFormData({ ...formData, priceYearly: e.target.value })
                      }
                    />
                  </div>

                  <div className="col-span-2 grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ছাত্র সীমা
                      </label>
                      <input
                        type="number"
                        required
                        min={-1}
                        placeholder="100"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                        value={formData.studentLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, studentLimit: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        শিক্ষক সীমা
                      </label>
                      <input
                        type="number"
                        required
                        min={-1}
                        placeholder="10"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                        value={formData.teacherLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, teacherLimit: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        স্টাফ সীমা
                      </label>
                      <input
                        type="number"
                        required
                        min={-1}
                        placeholder="5"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                        value={formData.staffLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, staffLimit: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    সংক্ষিপ্ত বিবরণ (সাবটাইটেল)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ছোট প্রতিষ্ঠানের জন্য"
                    className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-sm"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>

                {/* Icon selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    কার্ড আইকন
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
                <div className="bg-slate-50 rounded-[8px] p-3.5 border border-slate-200/80 space-y-3">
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
                      <span>জনপ্রিয় হিসেবে হাইলাইট করুন</span>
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
                      <span>হোম পেজে দেখান</span>
                    </label>
                  </div>

                  {formData.isPopular && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        জনপ্রিয় ব্যাজের লেখা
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
                    ফিচার তালিকা (প্রতি লাইনে একটি করে ফিচার)
                  </label>
                  <textarea
                    rows={4}
                    placeholder={"১০০ ছাত্র\n৫ ইউজার\nবেসিক রিপোর্ট\nইমেইল সাপোর্ট"}
                    className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all text-xs"
                    value={formData.featuresText}
                    onChange={(e) =>
                      setFormData({ ...formData, featuresText: e.target.value })
                    }
                  ></textarea>
                </div>

                <div className="pt-3 flex gap-3 ">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="flex-1 px-4 py-2.5 rounded-[8px] border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
                  >
                    বাতিল করুন
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 bg-[#1C7D5A] hover:bg-[#156346] disabled:opacity-60 text-white py-2.5 rounded-[8px] font-semibold text-sm shadow-md shadow-emerald-800/20 transition-all active:scale-95 cursor-pointer"
                  >
                    {submitting
                      ? "সেভ হচ্ছে..."
                      : modalMode === "edit"
                        ? "পরিবর্তন সেভ করুন"
                        : "প্ল্যান সেভ করুন"}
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
                <h3 className="text-lg font-bold text-slate-900">সাবস্ক্রিপশন প্ল্যান মুছুন</h3>
                <p className="text-slate-500 text-sm mt-1">
                  আপনি কি নিশ্চিতভাবে{" "}
                  <span className="font-semibold text-slate-800">"{selectedPlan?.name}"</span>{" "}
                  প্ল্যানটি মুছে ফেলতে চান? এটি আর ফিরিয়ে আনা যাবে না।
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setIsDeleteOpen(false)}
                  className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  onClick={handleDeleteSubmit}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-xl font-medium text-sm shadow-lg shadow-red-500/20 transition-all active:scale-95 cursor-pointer"
                >
                  হ্যাঁ, মুছে ফেলুন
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
