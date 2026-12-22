import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import adminService from "../services/adminService";
import toast from "react-hot-toast";
import SubscriptionConfigSection from "./SubscriptionConfigSection";
import { formatBanglaPrice } from "../utils/planUtils";

/**
 * AddMadrasaModal (Zero Client-Side Billing Math!)
 * All onboarding trial dates, proration, invoice amount, due/warning/lock dates
 * come directly from `GET /api/super-admin/billing/preview`.
 */
const createInitialFormState = (firstPlan = null) => {
  const basePrice = firstPlan ? Number(firstPlan.priceMonthly ?? 0) : 0;
  return {
    name: "",
    address: "",
    adminName: "",
    email: "",
    adminPassword: "",
    phone: "",
    planId: firstPlan?._id || "",
    plan: firstPlan?.name || "Basic",
    billingCycle: "monthly",
    onboardingMode: "", // Empty = let backend apply cutoff rule recommendation
    billingStartDate: "", // Empty = backend uses today (Asia/Dhaka)
    markFirstInvoicePaid: false,
    paymentMethod: "bkash",
    paymentReference: "",
    basePrice,
    addonPrice: 0,
    price: basePrice,
    baseStudentLimit: firstPlan ? Number(firstPlan.studentLimit ?? 100) : 100,
    baseTeacherLimit: firstPlan ? Number(firstPlan.teacherLimit ?? 5) : 5,
    baseStaffLimit: firstPlan ? Number(firstPlan.staffLimit ?? 3) : 3,
    extraStudents: 0,
    extraTeachers: 0,
    extraStaff: 0,
    nextBillingDate: "",
  };
};

const inputBaseClass =
  "w-full pl-10 pr-4 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all";

const AddMadrasaModal = ({ isOpen, onClose }) => {
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [formData, setFormData] = useState(() => createInitialFormState(null));
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleClose = useCallback(() => {
    if (loading) return;
    onClose();
  }, [loading, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setPlansLoading(true);
        const res = await adminService.getPlans();
        const plansList = res.data || [];
        setPlans(plansList);
        if (plansList.length > 0) {
          const firstPlan = plansList[0];
          setFormData((prev) => {
            const basePrice =
              prev.billingCycle === "yearly"
                ? Number(firstPlan.priceYearly ?? 0)
                : Number(firstPlan.priceMonthly ?? 0);
            return {
              ...prev,
              planId: firstPlan._id,
              plan: firstPlan.name,
              basePrice,
              price: basePrice + Number(prev.addonPrice || 0),
              baseStudentLimit: Number(firstPlan.studentLimit ?? 100),
              baseTeacherLimit: Number(firstPlan.teacherLimit ?? 5),
              baseStaffLimit: Number(firstPlan.staffLimit ?? 3),
            };
          });
        }
      } catch (err) {
        console.error("Failed to load plans", err);
      } finally {
        setPlansLoading(false);
      }
    };
    if (isOpen) fetchPlans();
  }, [isOpen]);

  // Fetch authoritative onboarding schedule preview from Backend API
  useEffect(() => {
    if (!isOpen || (!formData.planId && !formData.plan)) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setPreviewLoading(true);
        const res = await adminService.previewBillingOnboarding({
          planId: formData.planId || undefined,
          plan: formData.plan || undefined,
          billingCycle: formData.billingCycle,
          onboardingMode: formData.onboardingMode || undefined,
          addonPrice: formData.addonPrice || 0,
          price: formData.price !== "" ? formData.price : undefined,
          joinDate: formData.billingStartDate || undefined,
        });
        if (!cancelled && res?.success) {
          setPreview(res.data);
          // Sync default mode returned by backend if user hasn't picked one yet
          if (!formData.onboardingMode && res.data.onboardingMode) {
            setFormData((prev) => ({
              ...prev,
              onboardingMode: res.data.onboardingMode,
              nextBillingDate: res.data.dueDate || "",
            }));
          } else if (res.data.dueDate) {
            setFormData((prev) => ({
              ...prev,
              nextBillingDate: res.data.dueDate,
            }));
          }
        }
      } catch (err) {
        console.error("Billing preview error", err);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isOpen,
    formData.planId,
    formData.plan,
    formData.billingCycle,
    formData.onboardingMode,
    formData.addonPrice,
    formData.price,
    formData.billingStartDate,
  ]);

  const handlePlanOrCycleChange = (updatedField, value) => {
    setFormData((prev) => {
      const nextPlanId = updatedField === "planId" ? value : prev.planId;
      const nextCycle = updatedField === "billingCycle" ? value : prev.billingCycle;

      const matchedPlan =
        plans.find((pl) => String(pl._id) === String(nextPlanId)) || plans[0];

      const basePrice = matchedPlan
        ? nextCycle === "yearly"
          ? Number(matchedPlan.priceYearly ?? 0)
          : Number(matchedPlan.priceMonthly ?? 0)
        : prev.basePrice;

      return {
        ...prev,
        planId: matchedPlan?._id || nextPlanId,
        plan: matchedPlan?.name || prev.plan,
        billingCycle: nextCycle,
        basePrice,
        price: basePrice + Number(prev.addonPrice || 0),
        baseStudentLimit: matchedPlan
          ? Number(matchedPlan.studentLimit ?? 100)
          : prev.baseStudentLimit,
        baseTeacherLimit: matchedPlan
          ? Number(matchedPlan.teacherLimit ?? 5)
          : prev.baseTeacherLimit,
        baseStaffLimit: matchedPlan
          ? Number(matchedPlan.staffLimit ?? 3)
          : prev.baseStaffLimit,
      };
    });
  };

  const handleAddonChange = (fieldKey, numericVal) => {
    setFormData((prev) => ({
      ...prev,
      [fieldKey]: numericVal,
    }));
  };

  const handleAddonPriceChange = (numericVal) => {
    setFormData((prev) => ({
      ...prev,
      addonPrice: numericVal,
      price: Number(prev.basePrice || 0) + numericVal,
    }));
  };

  const handleFieldChange = (fieldKey, value) => {
    setFormData((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        madrasaName: formData.name,
        address: formData.address,
        adminName: formData.adminName,
        adminEmail: formData.email,
        adminPassword: formData.adminPassword,
        phone: formData.phone,
        planId: formData.planId || undefined,
        plan: formData.plan,
        billingCycle: formData.billingCycle,
        onboardingMode: formData.onboardingMode || undefined,
        billingStartDate: formData.billingStartDate || undefined,
        markFirstInvoicePaid: Boolean(formData.markFirstInvoicePaid),
        paymentMethod: formData.markFirstInvoicePaid ? formData.paymentMethod : undefined,
        paymentReference: formData.markFirstInvoicePaid ? formData.paymentReference : undefined,
        addonPrice: Number(formData.addonPrice || 0),
        price: Number(formData.price),
        addons: {
          students: Number(formData.extraStudents || 0),
          teachers: Number(formData.extraTeachers || 0),
          staff: Number(formData.extraStaff || 0),
        },
      };

      const res = await adminService.createMadrasa(payload);
      const createdCode = res?.data?.madrasa_code;
      const invoiceNo = res?.data?.invoice?.invoice_no;
      setLoading(false);
      setShowPassword(false);
      setPreview(null);
      onClose();

      setFormData(createInitialFormState(plans[0] || null));

      toast.success(
        createdCode
          ? `মাদ্রাসা তৈরি হয়েছে! আইডি: ${createdCode}${invoiceNo ? ` | ইনভয়েস: ${invoiceNo}` : ""}`
          : "মাদ্রাসা ও অ্যাডমিন অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!"
      );
    } catch (err) {
      setLoading(false);
      toast.error(
        err.response?.data?.message || "মাদ্রাসা তৈরি করতে সমস্যা হয়েছে।"
      );
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-madrasa-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[3px] transition-opacity"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200/80 flex flex-col max-h-[92vh] overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-white border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-light text-primary flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="add-madrasa-modal-title"
                className="text-lg font-bold text-slate-900 leading-tight"
              >
                নতুন মাদ্রাসা যোগ করুন
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="বন্ধ করুন"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {/* Section 1: মাদ্রাসার তথ্য */}
            <section className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200/70 space-y-4">
              <div className="flex items-center gap-2 pb-1">
                <Building2 className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold text-slate-700">মাদ্রাসার তথ্য</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="madrasa-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    মাদ্রাসার নাম <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="madrasa-name"
                      type="text"
                      required
                      className={inputBaseClass}
                      placeholder="যেমন: জামিয়া ইসলামিয়া মাদ্রাসা"
                      value={formData.name}
                      onChange={(e) => handleFieldChange("name", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="madrasa-address" className="block text-sm font-medium text-slate-700 mb-1.5">
                    ঠিকানা <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="madrasa-address"
                      type="text"
                      required
                      className={inputBaseClass}
                      placeholder="যেমন: ১২৩ মাদ্রাসা রোড, ঢাকা"
                      value={formData.address}
                      onChange={(e) => handleFieldChange("address", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: মোহতামিম অ্যাকাউন্ট */}
            <section className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200/70 space-y-4">
              <div className="flex items-center gap-2 pb-1">
                <ShieldCheck className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold text-slate-700">মোহতামিম অ্যাকাউন্ট</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="admin-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    মোহ্তামিমের নাম <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-name"
                      type="text"
                      required
                      className={inputBaseClass}
                      placeholder="মুহতামিম / অধ্যক্ষ"
                      value={formData.adminName}
                      onChange={(e) => handleFieldChange("adminName", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                    মোবাইল নম্বর <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-phone"
                      type="tel"
                      required
                      className={inputBaseClass}
                      placeholder="01712XXXXXX"
                      value={formData.phone}
                      onChange={(e) => handleFieldChange("phone", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                    ইমেইল ঠিকানা <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      className={inputBaseClass}
                      placeholder="admin@madrasa.com"
                      value={formData.email}
                      onChange={(e) => handleFieldChange("email", e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                    পাসওয়ার্ড <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      required
                      className={`${inputBaseClass} pr-10`}
                      placeholder="একটি শক্তিশালী পাসওয়ার্ড দিন"
                      value={formData.adminPassword}
                      onChange={(e) => handleFieldChange("adminPassword", e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: সাবস্ক্রিপশন প্ল্যান ও অ্যাড-অন */}
            <SubscriptionConfigSection
              plans={plans}
              plansLoading={plansLoading}
              formData={formData}
              onPlanOrCycleChange={handlePlanOrCycleChange}
              onAddonChange={handleAddonChange}
              onAddonPriceChange={handleAddonPriceChange}
              onFieldChange={handleFieldChange}
              language="bn"
              hideDueDate={true}
            />

            {/* Section 4: ক্যালেন্ডার বিলিং অনবোর্ডিং প্রিভিউ (১০০% ব্যাকএন্ড থেকে আসা) */}
            <section className="bg-emerald-50/60 p-4 sm:p-5 rounded-2xl border border-emerald-200/70 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#123628] flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#1C7D5A]" />
                  ক্যালেন্ডার বিলিং ও ট্রায়াল শিডিউল
                </h3>
                {previewLoading && <Loader2 className="w-4 h-4 text-[#1C7D5A] animate-spin" />}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    অনবোর্ডিং নিয়ম (Onboarding Mode)
                  </label>
                  <select
                    className="w-full px-3 py-2 rounded-[8px] border border-emerald-200 bg-white text-sm text-slate-800 outline-none focus:border-primary cursor-pointer"
                    value={formData.onboardingMode || preview?.onboardingMode || "trial_until_next_month"}
                    onChange={(e) => handleFieldChange("onboardingMode", e.target.value)}
                  >
                    <option value="trial_until_next_month">
                      পরের মাসের ১ তারিখ থেকে বিল (বাকি দিন ফ্রি ট্রায়াল)
                    </option>
                    <option value="prorated_current_month">
                      চলতি মাসের বাকি দিন প্রো-রেটেড বিল
                    </option>
                    <option value="full_current_month">
                      তাৎক্ষণিক পূর্ণ সাইকেল চালু
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    যোগ দেওয়ার তারিখ (ঐচ্ছিক)
                  </label>
                  <input
                    type="date"
                    className="w-full px-3 py-2 rounded-[8px] border border-emerald-200 bg-white text-sm text-slate-800 outline-none focus:border-primary"
                    value={formData.billingStartDate || preview?.joinDate || ""}
                    onChange={(e) => handleFieldChange("billingStartDate", e.target.value)}
                  />
                </div>
              </div>

              {preview && (
                <div className="bg-white rounded-xl border border-emerald-100 p-3.5 space-y-2 text-xs text-slate-700">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                    <span className="font-semibold text-[#123628] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      প্রথম ইনভয়েস: {preview.periodLabelBn}
                    </span>
                    <span className="font-extrabold text-[#1C7D5A] text-sm">
                      {formatBanglaPrice(preview.totalAmount || 0, true)}
                    </span>
                  </div>

                  <p className="text-slate-600">
                    <strong className="text-slate-800">ট্রায়াল:</strong> {preview.labels?.trialSummaryBn}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    <p>
                      <strong className="text-slate-800">কার্যকর মেয়াদ:</strong> {preview.labels?.periodBn}
                    </p>
                    <p>
                      <strong className="text-slate-800">অগ্রিম শেষ তারিখ:</strong> {preview.labels?.dueDateBn}
                    </p>
                    <p>
                      <strong className="text-amber-700">সতর্কতা শুরু:</strong> {preview.labels?.warningStartBn}
                    </p>
                    <p>
                      <strong className="text-rose-700">লক যোগ্য তারিখ:</strong> {preview.labels?.lockEligibleBn}
                    </p>
                  </div>
                  <p className="text-[11px] text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-lg mt-1">
                    {preview.policyNoteBn}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {preview.labels?.nextRenewalNoteBn}
                  </p>
                </div>
              )}

              {/* Optional First Payment Collected Now */}
              <div className="pt-1 space-y-2.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                    checked={formData.markFirstInvoicePaid}
                    onChange={(e) => handleFieldChange("markFirstInvoicePaid", e.target.checked)}
                  />
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  প্রথম বিল এখনই পরিশোধ করা হয়েছে (সাথে সাথে Active হবে)
                </label>

                {formData.markFirstInvoicePaid && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6">
                    <select
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-white text-xs outline-none focus:border-primary"
                      value={formData.paymentMethod}
                      onChange={(e) => handleFieldChange("paymentMethod", e.target.value)}
                    >
                      <option value="bkash">bKash</option>
                      <option value="nagad">Nagad</option>
                      <option value="rocket">Rocket</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="cash">Cash</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="text"
                      placeholder="ট্রানজেকশন আইডি / রেফারেন্স"
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-white text-xs outline-none focus:border-primary"
                      value={formData.paymentReference}
                      onChange={(e) => handleFieldChange("paymentReference", e.target.value)}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Pinned Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 px-5 sm:px-6 py-4 bg-slate-50/90 border-t border-slate-200/70 shrink-0">
            <div className="flex items-baseline gap-1.5 text-sm">
              <span className="text-slate-500 font-medium">প্রথম বিল:</span>
              <span className="text-base font-bold text-slate-900">
                {formatBanglaPrice(preview?.totalAmount ?? formData.price ?? 0, true)}
              </span>
              <span className="text-xs text-slate-400">
                / {formData.billingCycle === "yearly" ? "বছর" : "মাস"}
              </span>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-[8px] border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                বন্ধ করুন
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-[8px] bg-primary hover:bg-primary-dark text-white text-sm font-semibold shadow-sm shadow-primary/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    তৈরি হচ্ছে...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    মাদ্রাসা তৈরি করুন
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default AddMadrasaModal;
