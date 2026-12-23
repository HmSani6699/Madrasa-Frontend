import { useState, useEffect, useCallback, useRef } from "react";
import {
  Send,
  GraduationCap,
  Users,
  Briefcase,
  UserCog,
  BookOpen,
  Phone,
  Search,
  X,
  AlertTriangle,
  Loader2,
  Sparkles,
  CheckCircle2,
  Info,
} from "lucide-react";
import { toast } from "react-hot-toast";
import smsService from "../../../services/smsService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import { toBnNumber } from "../../../utils/admissionHelpers";

const QUICK_TEMPLATES = [
  {
    label: "ছুটির নোটিশ",
    text: "আসসালামু আলাইকুম। আগামীকাল অনিবার্য কারণবশত মাদ্রাসার সকল শ্রেণির পাঠদান বন্ধ থাকবে।",
  },
  {
    label: "অভিভাবক সমাবেশ",
    text: "আসসালামু আলাইকুম। আগামী শনিবার সকাল ১০:০০ টায় মাদ্রাসায় অভিভাবক সমাবেশ অনুষ্ঠিত হবে।",
  },
  {
    label: "বকেয়া ফি",
    text: "আসসালামু আলাইকুম। আপনার সন্তানের চলতি মাসের মাদ্রাসার ফি পরিশোধ করার জন্য অনুরোধ করা যাচ্ছে।",
  },
  {
    label: "পরীক্ষার নোটিশ",
    text: "আসসালামু আলাইকুম। আগামী সপ্তাহ থেকে সাময়িক পরীক্ষা শুরু হবে। যথাসময়ে উপস্থিত থাকার অনুরোধ রইল।",
  },
];

const RECIPIENT_TYPES = [
  { id: "Student", label: "শিক্ষার্থী", icon: GraduationCap, countKey: "students" },
  { id: "Parent", label: "অভিভাবক", icon: Users, countKey: "parents" },
  { id: "Teacher", label: "শিক্ষক", icon: Briefcase, countKey: "teachers" },
  { id: "Staff", label: "সকল স্টাফ", icon: UserCog, countKey: "staff" },
  { id: "Class", label: "শ্রেণি", icon: BookOpen, countKey: "classes" },
  { id: "Custom", label: "কাস্টম নম্বর", icon: Phone, countKey: null },
];

const EMPTY_ESTIMATE = {
  totalMatched: 0,
  validRecipients: 0,
  skippedNoPhone: 0,
  duplicateCount: 0,
  charCount: 0,
  isUnicode: false,
  singleLimit: 160,
  multiLimit: 153,
  parts: 0,
  unitRate: 0.35,
  costPerRecipient: 0,
  totalCost: 0,
  sufficientBalance: true,
  shortfall: 0,
};

const SmsComposeTab = ({ overview, onSentSuccess, onGoRecharge }) => {
  const [recipientType, setRecipientType] = useState("Student");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedRecipient, setSelectedRecipient] = useState(null); // { id, name, phone, meta }
  const [customPhones, setCustomPhones] = useState("");
  const [smsType, setSmsType] = useState("Bulk");
  const [message, setMessage] = useState("");

  // Server-driven classes & searchable recipient picker
  const [classes, setClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(false);

  const [recipientSearch, setRecipientSearch] = useState("");
  const debouncedRecipientSearch = useDebouncedValue(recipientSearch, 280);
  const [recipientOptions, setRecipientOptions] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const pickerRef = useRef(null);

  // Server-driven estimate
  const [estimate, setEstimate] = useState(EMPTY_ESTIMATE);
  const [estimating, setEstimating] = useState(false);
  const [sending, setSending] = useState(false);

  const debouncedMessage = useDebouncedValue(message, 250);
  const debouncedCustomPhones = useDebouncedValue(customPhones, 350);

  const rates = overview?.rates || { single: 0.45, bulk: 0.35, masking: 0.55 };
  const counts = overview?.counts || {};

  // Close recipient dropdown on outside click
  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [pickerOpen]);

  // Load classes with backend phone counts when needed
  useEffect(() => {
    if (recipientType !== "Class" && recipientType !== "Student") return;
    if (classes.length > 0) return;
    let cancelled = false;
    setClassesLoading(true);
    smsService
      .getClasses()
      .then((res) => {
        if (!cancelled && res?.success) setClasses(res.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setClassesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [recipientType, classes.length]);

  // Server-side searchable recipient lookup
  const fetchRecipientOptions = useCallback(async () => {
    if (!["Student", "Parent", "Teacher", "Staff"].includes(recipientType)) return;
    if (!pickerOpen) return;
    setPickerLoading(true);
    try {
      const res = await smsService.searchRecipients({
        type: recipientType,
        search: debouncedRecipientSearch || undefined,
        class_id: recipientType === "Student" && selectedClassId ? selectedClassId : undefined,
        limit: 20,
      });
      if (res?.success) setRecipientOptions(res.data || []);
    } catch {
      setRecipientOptions([]);
    } finally {
      setPickerLoading(false);
    }
  }, [recipientType, debouncedRecipientSearch, selectedClassId, pickerOpen]);

  useEffect(() => {
    fetchRecipientOptions();
  }, [fetchRecipientOptions]);

  // Server-side cost & recipient count estimation
  useEffect(() => {
    let cancelled = false;
    const fetchEstimate = async () => {
      if (recipientType === "Class" && !selectedClassId) {
        setEstimate({ ...EMPTY_ESTIMATE, unitRate: Number(rates[smsType.toLowerCase()] || 0.35) });
        return;
      }
      if (recipientType === "Custom" && !debouncedCustomPhones.trim()) {
        setEstimate({ ...EMPTY_ESTIMATE, unitRate: Number(rates[smsType.toLowerCase()] || 0.35) });
        return;
      }
      setEstimating(true);
      try {
        const res = await smsService.estimateCost({
          recipientType,
          recipientId: selectedRecipient?.id || null,
          classId: selectedClassId || null,
          customPhones: recipientType === "Custom" ? debouncedCustomPhones : undefined,
          smsType,
          message: debouncedMessage,
        });
        if (!cancelled && res?.success && res.data) {
          setEstimate(res.data);
        }
      } catch {
        // silent fail for live estimate
      } finally {
        if (!cancelled) setEstimating(false);
      }
    };
    fetchEstimate();
    return () => {
      cancelled = true;
    };
  }, [
    recipientType,
    selectedRecipient?.id,
    selectedClassId,
    debouncedCustomPhones,
    smsType,
    debouncedMessage,
    rates,
  ]);

  const handleTypeChange = (nextType) => {
    setRecipientType(nextType);
    setSelectedRecipient(null);
    setRecipientSearch("");
    setRecipientOptions([]);
    setPickerOpen(false);
    if (nextType !== "Class" && nextType !== "Student") {
      setSelectedClassId("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return toast.error("অনুগ্রহ করে বার্তা লিখুন");
    if (recipientType === "Class" && !selectedClassId) {
      return toast.error("অনুগ্রহ করে শ্রেণি নির্বাচন করুন");
    }
    if (recipientType === "Custom" && !customPhones.trim()) {
      return toast.error("অন্তত একটি মোবাইল নম্বর লিখুন");
    }
    if (estimate.validRecipients <= 0) {
      return toast.error("কোনো বৈধ মোবাইল নম্বর পাওয়া যায়নি");
    }
    if (!estimate.sufficientBalance) {
      return toast.error("এসএমএস পাঠানোর জন্য পর্যাপ্ত ব্যালেন্স নেই");
    }

    try {
      setSending(true);
      const res = await smsService.broadcast({
        recipientType,
        recipientId: selectedRecipient?.id || undefined,
        classId: selectedClassId || undefined,
        customPhones: recipientType === "Custom" ? customPhones : undefined,
        smsType,
        category: "broadcast",
        message: message.trim(),
      });

      if (res?.success) {
        const sent = res.data?.totalSent ?? 0;
        toast.success(`${toBnNumber(sent)} জন প্রাপকের কাছে এসএমএস পাঠানো হয়েছে`);
        setMessage("");
        setSelectedRecipient(null);
        setCustomPhones("");
        onSentSuccess?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "এসএমএস পাঠানো যায়নি");
    } finally {
      setSending(false);
    }
  };

  const canSend =
    !sending &&
    !estimating &&
    message.trim().length > 0 &&
    estimate.validRecipients > 0 &&
    estimate.sufficientBalance;

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Composer */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5 sm:p-6 space-y-5">
        {/* Step 1: Recipient Type */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-700">১. প্রাপকের ধরন নির্বাচন করুন</label>
            <span className="text-[11px] font-semibold text-slate-400">সরাসরি ডাটাবেজ থেকে হিসাব</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {RECIPIENT_TYPES.map((type) => {
              const Icon = type.icon;
              const active = recipientType === type.id;
              const countVal = type.countKey ? counts[type.countKey] : null;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => handleTypeChange(type.id)}
                  className={`px-3 py-2.5 rounded-[8px] border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628] shadow-xs"
                      : "bg-slate-50/70 border-slate-200/90 text-slate-600 hover:bg-white hover:border-[#1C7D5A]/40"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? "bg-[#1C7D5A] text-white" : "bg-white text-slate-500 border border-slate-200/80"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold truncate">{type.label}</p>
                    {countVal !== null && countVal !== undefined ? (
                      <p className={`text-[11px] font-semibold ${active ? "text-[#1C7D5A]" : "text-slate-400"}`}>
                        {toBnNumber(countVal)} {type.id === "Class" ? "টি শ্রেণি" : "জন"}
                      </p>
                    ) : (
                      <p className="text-[11px] font-semibold text-slate-400">ম্যানুয়াল</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Target Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {recipientType === "Class" && (
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-600 block">শ্রেণি বাছাই করুন</label>
              <select
                required
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
              >
                <option value="">
                  {classesLoading ? "শ্রেণি লোড হচ্ছে..." : "-- শ্রেণি নির্বাচন করুন --"}
                </option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} — {toBnNumber(cls.student_count)} শিক্ষার্থী ({toBnNumber(cls.phone_count)} বৈধ নম্বর)
                  </option>
                ))}
              </select>
            </div>
          )}

          {recipientType === "Custom" && (
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-600 block">
                মোবাইল নম্বর লিখুন (কমা বা নতুন লাইন দিয়ে আলাদা করুন)
              </label>
              <textarea
                rows={3}
                placeholder={"017XXXXXXXX\n018XXXXXXXX"}
                value={customPhones}
                onChange={(e) => setCustomPhones(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-mono text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors resize-y"
              />
            </div>
          )}

          {["Student", "Parent", "Teacher", "Staff"].includes(recipientType) && (
            <>
              <div className="space-y-1.5 relative" ref={pickerRef}>
                <label className="text-xs font-bold text-slate-600 block">
                  নির্দিষ্ট প্রাপক (ঐচ্ছিক — ফাঁকা রাখলে সবাই)
                </label>
                {selectedRecipient ? (
                  <div className="h-10 px-3 bg-[#e8f5f0] border border-[#1C7D5A]/45 rounded-[8px] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#123628] truncate block">
                        {selectedRecipient.name}
                        {selectedRecipient.phone ? ` (${selectedRecipient.phone})` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRecipient(null)}
                      className="p-1 text-[#123628]/70 hover:text-rose-600 cursor-pointer"
                      aria-label="প্রাপক সরান"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={recipientSearch}
                      onFocus={() => setPickerOpen(true)}
                      onChange={(e) => {
                        setRecipientSearch(e.target.value);
                        setPickerOpen(true);
                      }}
                      placeholder={`সকল ${RECIPIENT_TYPES.find((t) => t.id === recipientType)?.label} (সার্চ করুন...)`}
                      className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
                    />
                  </div>
                )}

                {pickerOpen && !selectedRecipient && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-[0_16px_36px_-12px_rgba(15,23,42,0.22)] z-30 max-h-60 overflow-y-auto divide-y divide-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipient(null);
                        setPickerOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-[#1C7D5A] bg-[#f4f8f6] hover:bg-[#e8f5f0] flex items-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      সকল {RECIPIENT_TYPES.find((t) => t.id === recipientType)?.label}কে পাঠান
                    </button>
                    {pickerLoading ? (
                      <div className="px-4 py-6 flex items-center justify-center gap-2 text-xs text-slate-400 font-semibold">
                        <Loader2 className="w-4 h-4 animate-spin text-[#1C7D5A]" />
                        অনুসন্ধান চলছে...
                      </div>
                    ) : recipientOptions.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-slate-400 font-semibold">
                        কোনো প্রাপক পাওয়া যায়নি
                      </div>
                    ) : (
                      recipientOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSelectedRecipient(opt);
                            setRecipientSearch("");
                            setPickerOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">{opt.name}</p>
                            {opt.meta && (
                              <p className="text-[11px] font-medium text-slate-400 truncate">{opt.meta}</p>
                            )}
                          </div>
                          <span className="text-[11px] font-mono font-semibold text-slate-500 shrink-0">
                            {opt.phone || "নম্বর নেই"}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {recipientType === "Student" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">
                    শ্রেণি ফিল্টার (ঐচ্ছিক)
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => {
                      setSelectedClassId(e.target.value);
                      setSelectedRecipient(null);
                    }}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
                  >
                    <option value="">সকল শ্রেণি</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({toBnNumber(cls.student_count)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {recipientType !== "Student" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">এসএমএস ধরন</label>
                  <select
                    value={smsType}
                    onChange={(e) => setSmsType(e.target.value)}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
                  >
                    <option value="Bulk">Bulk SMS (৳ {Number(rates.bulk ?? 0.35).toFixed(2)} / পার্ট)</option>
                    <option value="Single">Single SMS (৳ {Number(rates.single ?? 0.45).toFixed(2)} / পার্ট)</option>
                    <option value="Masking">Masking SMS (৳ {Number(rates.masking ?? 0.55).toFixed(2)} / পার্ট)</option>
                  </select>
                </div>
              )}
            </>
          )}

          {(recipientType === "Student" || recipientType === "Class" || recipientType === "Custom") && (
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-600 block">এসএমএস ধরন</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "Bulk", label: "Bulk SMS", rate: rates.bulk },
                  { id: "Single", label: "Single SMS", rate: rates.single },
                  { id: "Masking", label: "Masking SMS", rate: rates.masking },
                ].map((opt) => {
                  const active = smsType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSmsType(opt.id)}
                      className={`py-2 px-3 rounded-[8px] border text-xs font-bold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="font-extrabold text-[#1C7D5A]">৳{Number(opt.rate ?? 0).toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Message */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-700">২. বার্তার বিবরণ লিখুন</label>
            <span className="text-[11px] font-bold text-slate-500">
              {toBnNumber(message.length)} অক্ষর •{" "}
              <span className="text-[#1C7D5A]">{toBnNumber(estimate.parts)} পার্ট</span> (
              {estimate.isUnicode ? "বাংলা ৭০/৬৭ অক্ষর" : "English 160/153 chars"})
            </span>
          </div>

          <textarea
            required
            rows={5}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="এখানে আপনার এসএমএস বার্তা লিখুন..."
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 leading-relaxed outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors resize-y"
          />

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-bold text-slate-400 inline-flex items-center gap-1 mr-1">
              <Sparkles className="w-3 h-3 text-[#EAB33C]" />
              কুইক টেমপ্লেট:
            </span>
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => setMessage(tpl.text)}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold text-slate-600 bg-[#f4f8f6] hover:bg-[#e8f5f0] hover:text-[#123628] border border-slate-200/80 transition-colors cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Sidebar: Live Server Cost Summary */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#123628]">প্রেরণ সারসংক্ষেপ</h3>
            {estimating && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1C7D5A]" />}
          </div>

          <div className="p-5 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">মোট শনাক্ত প্রাপক</span>
              <span className="font-extrabold text-slate-800">{toBnNumber(estimate.totalMatched)} জন</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">বৈধ মোবাইল নম্বর</span>
              <span className="font-extrabold text-emerald-700">{toBnNumber(estimate.validRecipients)} জন</span>
            </div>
            {estimate.skippedNoPhone > 0 && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-600">নম্বরবিহীন বাদ</span>
                <span className="font-bold text-amber-700">{toBnNumber(estimate.skippedNoPhone)} জন</span>
              </div>
            )}
            {estimate.duplicateCount > 0 && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-400">ডুপ্লিকেট বাদ</span>
                <span className="font-bold text-slate-500">{toBnNumber(estimate.duplicateCount)} টি</span>
              </div>
            )}

            <div className="border-t border-dashed border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">এসএমএস পার্ট ও রেট</span>
                <span className="text-xs font-bold text-slate-700">
                  {toBnNumber(estimate.parts)} × ৳ {Number(estimate.unitRate || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">আনুমানিক মোট খরচ</span>
                <span className="text-xl font-black text-[#1C7D5A]">
                  ৳ {Number(estimate.totalCost || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">বর্তমান ব্যালেন্স</span>
                <span className="text-xs font-extrabold text-slate-800">
                  ৳ {Number(overview?.balance || 0).toFixed(2)}
                </span>
              </div>
            </div>

            {!estimate.sufficientBalance && estimate.validRecipients > 0 && (
              <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-200/80 space-y-2">
                <p className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  আরও ৳ {Number(estimate.shortfall || 0).toFixed(2)} ব্যালেন্স প্রয়োজন
                </p>
                <button
                  type="button"
                  onClick={onGoRecharge}
                  className="text-xs font-extrabold text-rose-700 underline cursor-pointer"
                >
                  এখনই রিচার্জ করুন →
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSend}
              className="w-full mt-2 h-11 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold rounded-[8px] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99]"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  পাঠানো হচ্ছে...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  এসএমএস পাঠান
                </>
              )}
            </button>
          </div>
        </div>

        <div className="bg-[#f4f8f6] border border-slate-200/60 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
          <Info className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
          <div>
            <p className="font-extrabold text-[#123628] mb-0.5">সার্ভার-সাইড ভ্যালিডেশন</p>
            <p className="font-medium">
              সকল প্রাপক, ডুপ্লিকেট নম্বর ছাঁটাই, বাংলা ইউনিকোড পার্ট ও ব্যালেন্স হিসাব সরাসরি ব্যাকএন্ড API থেকে সম্পন্ন হয়।
            </p>
          </div>
        </div>
      </div>
    </form>
  );
};

export default SmsComposeTab;
