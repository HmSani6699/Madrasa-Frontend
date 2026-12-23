import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  MessageSquare,
  Save,
  Wallet,
  RotateCcw,
  Loader2,
  AlertTriangle,
  CalendarCheck,
  UserPlus,
  CreditCard,
  ArrowUpRight,
  Smartphone,
  Info,
  RefreshCw,
  Send,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  Wifi,
  BatteryFull,
  Undo2,
  Coins,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { usePortalSettings } from "../../../context/PortalSettingsContext";
import { useAuth } from "../../../context/AuthContext";
import portalService from "../../../services/portalService";
import { toBnNumber } from "../../../utils/admissionHelpers";

const DEFAULT_TEMPLATES = {
  Absent:
    "আসসালামু আলাইকুম। {student_name} আজ ({date}) {madrasa_name}-এ অনুপস্থিত রয়েছে।",
  Late: "আসসালামু আলাইকুম। {student_name} আজ ({date}) {madrasa_name}-এ দেরিতে উপস্থিত হয়েছে।",
  Present:
    "আসসালামু আলাইকুম। {student_name} আজ ({date}) {madrasa_name}-এ উপস্থিত হয়েছে।",
};

const TEMPLATE_VARIABLES = [
  { token: "{student_name}", label: "শিক্ষার্থীর নাম" },
  { token: "{date}", label: "তারিখ" },
  { token: "{madrasa_name}", label: "মাদ্রাসার নাম" },
];

const normalizeTrigger = (trigger) => {
  if (trigger === "absent_late" || trigger === "absent_and_late") {
    return "absent_and_late";
  }
  if (trigger === "all") return "all";
  return "absent_only";
};

const countSmsParts = (text = "") => {
  if (!text) {
    return { chars: 0, parts: 0, isUnicode: false, limit: 160, nextLimit: 153 };
  }
  const isUnicode = Array.from(text).some((ch) => ch.charCodeAt(0) > 127);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  const parts =
    text.length <= singleLimit
      ? 1
      : Math.max(1, Math.ceil(text.length / multiLimit));
  return {
    chars: text.length,
    parts,
    isUnicode,
    limit: singleLimit,
    nextLimit: multiLimit,
  };
};

const formatTkBn = (value) => {
  const num = Number(value || 0);
  return toBnNumber(num.toFixed(2));
};

const SmsSettingsPage = () => {
  const { settings, updateSettings } = usePortalSettings();
  const { t } = useTranslation();
  const { currentMadrasa } = useAuth();

  const [smsLoading, setSmsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [smsSaving, setSmsSaving] = useState(false);
  const [savingKey, setSavingKey] = useState(null);
  const [smsBalance, setSmsBalance] = useState(0);
  const [smsRates, setSmsRates] = useState({
    single: 0.45,
    bulk: 0.35,
    masking: 0.55,
  });
  const [defaultTemplates, setDefaultTemplates] = useState(DEFAULT_TEMPLATES);
  const [savedTemplates, setSavedTemplates] = useState({ ...DEFAULT_TEMPLATES });
  const [smsConfig, setSmsConfig] = useState({
    admission: false,
    fees: false,
    attendance: false,
    attendanceTrigger: "absent_only",
    attendanceTemplates: { ...DEFAULT_TEMPLATES },
  });

  const [activeTemplateField, setActiveTemplateField] = useState("Absent");
  const textareaRef = useRef(null);

  const loadSmsSettings = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setSmsLoading(true);
      const res = await portalService.getSmsSettings();
      if (res?.success && res?.data?.settings) {
        const loaded = res.data.settings;
        const mergedTemplates = {
          ...DEFAULT_TEMPLATES,
          ...(loaded.attendanceTemplates || {}),
        };
        setSmsConfig({
          admission: Boolean(loaded.admission),
          fees: Boolean(loaded.fees),
          attendance: Boolean(loaded.attendance),
          attendanceTrigger: normalizeTrigger(loaded.attendanceTrigger),
          attendanceTemplates: mergedTemplates,
        });
        setSavedTemplates(mergedTemplates);
        setSmsBalance(Number(res.data.balance || 0));
        if (res.data.rates) setSmsRates(res.data.rates);
        if (res.data.defaultTemplates) {
          setDefaultTemplates(res.data.defaultTemplates);
        }
      }
    } catch (err) {
      console.error("Failed to load SMS settings from backend", err);
      toast.error("এসএমএস সেটিংস লোড করা যায়নি");
    } finally {
      setSmsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSmsSettings(false);
  }, [loadSmsSettings]);

  const hasUnsavedTemplates = useMemo(() => {
    return ["Absent", "Late", "Present"].some(
      (key) =>
        (smsConfig.attendanceTemplates?.[key] || "") !==
        (savedTemplates?.[key] || "")
    );
  }, [smsConfig.attendanceTemplates, savedTemplates]);

  const templateErrors = useMemo(() => {
    const errs = {};
    ["Absent", "Late", "Present"].forEach((key) => {
      const len = (smsConfig.attendanceTemplates?.[key] || "").trim().length;
      if (len < 5) errs[key] = "কমপক্ষে ৫টি অক্ষর লিখতে হবে";
      else if (len > 500) errs[key] = "সর্বোচ্চ ৫০০টি অক্ষর ব্যবহার করা যাবে";
    });
    return errs;
  }, [smsConfig.attendanceTemplates]);

  const hasTemplateError = Object.keys(templateErrors).length > 0;

  const buildPayload = (config) => ({
    admission: Boolean(config.admission),
    fees: Boolean(config.fees),
    attendance: Boolean(config.attendance),
    attendanceTrigger: normalizeTrigger(config.attendanceTrigger),
    attendanceTemplates: {
      Absent: String(
        config.attendanceTemplates?.Absent || DEFAULT_TEMPLATES.Absent
      ).trim(),
      Late: String(
        config.attendanceTemplates?.Late || DEFAULT_TEMPLATES.Late
      ).trim(),
      Present: String(
        config.attendanceTemplates?.Present || DEFAULT_TEMPLATES.Present
      ).trim(),
    },
  });

  const persistSmsConfig = async (
    nextConfig,
    showToast = true,
    activeKey = null,
    rollbackConfig = null
  ) => {
    const payload = buildPayload(nextConfig);

    for (const key of ["Absent", "Late", "Present"]) {
      const len = payload.attendanceTemplates[key].length;
      if (len < 5 || len > 500) {
        const label =
          key === "Absent"
            ? "অনুপস্থিত"
            : key === "Late"
            ? "বিলম্ব"
            : "উপস্থিত";
        toast.error(`${label} টেমপ্লেটটি ৫ থেকে ৫০০ অক্ষরের মধ্যে হতে হবে`);
        setActiveTemplateField(key);
        if (rollbackConfig) setSmsConfig(rollbackConfig);
        return false;
      }
    }

    try {
      setSmsSaving(true);
      setSavingKey(activeKey);
      const res = await portalService.updateSmsSettings(payload);
      if (res?.success) {
        setSmsConfig((prev) => ({
          ...prev,
          ...payload,
          attendanceTemplates: { ...payload.attendanceTemplates },
        }));
        setSavedTemplates({ ...payload.attendanceTemplates });
        updateSettings({
          sms: {
            admission: payload.admission,
            fees: payload.fees,
            attendance: payload.attendance,
          },
        });
        if (showToast) toast.success("এসএমএস সেটিংস সংরক্ষণ করা হয়েছে");
        return true;
      }
      if (rollbackConfig) setSmsConfig(rollbackConfig);
      return false;
    } catch (err) {
      if (rollbackConfig) setSmsConfig(rollbackConfig);
      toast.error(
        err.response?.data?.message || "এসএমএস সেটিংস সেভ করা যায়নি"
      );
      return false;
    } finally {
      setSmsSaving(false);
      setSavingKey(null);
    }
  };

  const handleSmsToggle = (key) => {
    if (smsSaving) return;
    const prevConfig = smsConfig;
    const nextConfig = {
      ...smsConfig,
      [key]: !smsConfig[key],
    };
    setSmsConfig(nextConfig);
    // Keep any valid templates; if user has invalid draft in another field, save using last saved templates for toggle.
    const safeTemplates = hasTemplateError
      ? savedTemplates
      : nextConfig.attendanceTemplates;
    persistSmsConfig(
      { ...nextConfig, attendanceTemplates: safeTemplates },
      true,
      key,
      prevConfig
    );
  };

  const handleTriggerChange = (trigger) => {
    if (smsSaving || smsConfig.attendanceTrigger === trigger) return;
    const prevConfig = smsConfig;
    const nextConfig = {
      ...smsConfig,
      attendanceTrigger: trigger,
    };
    setSmsConfig(nextConfig);
    const safeTemplates = hasTemplateError
      ? savedTemplates
      : nextConfig.attendanceTemplates;
    persistSmsConfig(
      { ...nextConfig, attendanceTemplates: safeTemplates },
      true,
      `trigger:${trigger}`,
      prevConfig
    );
  };

  const handleTemplateChange = (statusKey, value) => {
    setSmsConfig((prev) => ({
      ...prev,
      attendanceTemplates: {
        ...prev.attendanceTemplates,
        [statusKey]: value,
      },
    }));
  };

  const handleInsertVariable = (variable, targetKey) => {
    const el = textareaRef.current;
    const currentText = smsConfig.attendanceTemplates?.[targetKey] || "";

    if (el && typeof el.selectionStart === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const nextValue =
        currentText.slice(0, start) + variable + currentText.slice(end);
      handleTemplateChange(targetKey, nextValue);
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + variable.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      const separator = currentText && !currentText.endsWith(" ") ? " " : "";
      handleTemplateChange(targetKey, `${currentText}${separator}${variable}`);
    }
  };

  const handleResetTemplates = () => {
    if (smsSaving) return;
    const prevConfig = smsConfig;
    const nextConfig = {
      ...smsConfig,
      attendanceTemplates: { ...defaultTemplates },
    };
    setSmsConfig(nextConfig);
    persistSmsConfig(nextConfig, true, "reset", prevConfig);
  };

  const handleDiscardTemplates = () => {
    setSmsConfig((prev) => ({
      ...prev,
      attendanceTemplates: { ...savedTemplates },
    }));
  };

  const madrasaName =
    currentMadrasa?.name || settings?.profile?.institutionName || "মাদ্রাসা";

  const formatPreview = (templateText = "") => {
    const todayStr = new Date().toLocaleDateString("bn-BD", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return templateText
      .replaceAll("{student_name}", "আবদুল্লাহ আল মামুন")
      .replaceAll("{date}", todayStr)
      .replaceAll("{madrasa_name}", madrasaName);
  };

  const nowTimeBn = useMemo(
    () =>
      new Date().toLocaleTimeString("bn-BD", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    []
  );

  const triggerCards = [
    {
      key: "attendance",
      label: t("settings_page.attendance_sms", "উপস্থিতি এসএমএস"),
      description: t(
        "settings_page.attendance_sms_desc",
        "হাজিরা সেভ হলে স্বয়ংক্রিয়ভাবে অভিভাবককে এসএমএস পাঠান"
      ),
      hint: "হাজিরা সেভের সাথে সাথেই প্রেরণ",
      icon: CalendarCheck,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      key: "admission",
      label: t("settings_page.admission_sms", "ভর্তি এসএমএস"),
      description: t(
        "settings_page.admission_sms_desc",
        "নতুন শিক্ষার্থী ভর্তি হলে স্বাগতম এসএমএস পাঠান"
      ),
      hint: "নতুন শিক্ষার্থী ভর্তি সম্পন্ন হলে",
      icon: UserPlus,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },
    {
      key: "fees",
      label: t("settings_page.fees_sms", "ফি আদায় এসএমএস"),
      description: t(
        "settings_page.fees_sms_desc",
        "ফি আদায় সম্পন্ন হলে অভিভাবককে নিশ্চিতকরণ এসএমএস পাঠান"
      ),
      hint: "ফি রশিদ নিশ্চিত হলেই প্রেরণ",
      icon: CreditCard,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
  ];

  const triggerOptions = [
    {
      id: "absent_only",
      title: "শুধু অনুপস্থিত",
      subTitle: "Absent Only",
      badge: "প্রস্তাবিত",
      costLabel: "সর্বনিম্ন খরচ",
      costTone: "bg-[#e7f8ef] text-[#15803d]",
      desc: "শুধু শিক্ষার্থী অনুপস্থিত থাকলেই অভিভাবকের কাছে SMS যাবে — ব্যালেন্স সবচেয়ে বেশি সাশ্রয় হয়।",
    },
    {
      id: "absent_and_late",
      title: "অনুপস্থিত ও বিলম্ব",
      subTitle: "Absent + Late",
      costLabel: "মাঝারি খরচ",
      costTone: "bg-[#fef6e4] text-[#b45309]",
      desc: "অনুপস্থিত অথবা দেরিতে মাদ্রাসায় এলে অভিভাবক স্বয়ংক্রিয় সতর্কবার্তা পাবেন।",
    },
    {
      id: "all",
      title: "সকল স্ট্যাটাস",
      subTitle: "Present + Absent + Late",
      costLabel: "সর্বোচ্চ খরচ",
      costTone: "bg-[#feecec] text-[#be123c]",
      desc: "উপস্থিত, অনুপস্থিত ও বিলম্ব — প্রতিদিনের প্রতিটি হাজিরা আপডেটেই SMS পাঠানো হবে।",
    },
  ];

  const templateFields = [
    {
      key: "Absent",
      label: "অনুপস্থিত",
      enLabel: "Absent",
      dotClass: "bg-rose-500",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/70",
      visible: true,
    },
    {
      key: "Late",
      label: "বিলম্ব",
      enLabel: "Late",
      dotClass: "bg-amber-500",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200/70",
      visible:
        smsConfig.attendanceTrigger === "absent_and_late" ||
        smsConfig.attendanceTrigger === "all",
    },
    {
      key: "Present",
      label: "উপস্থিত",
      enLabel: "Present",
      dotClass: "bg-emerald-500",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
      visible: smsConfig.attendanceTrigger === "all",
    },
  ].filter((item) => item.visible);

  const currentField =
    templateFields.find((f) => f.key === activeTemplateField) ||
    templateFields[0];
  const currentTemplateText =
    smsConfig.attendanceTemplates?.[currentField.key] || "";
  const currentStats = countSmsParts(currentTemplateText);
  const currentFieldError = templateErrors[currentField.key];
  const estimatedCostPerSms =
    currentStats.parts * Number(smsRates.single || 0);

  const activeTriggersList = triggerCards.filter((item) =>
    Boolean(smsConfig[item.key])
  );
  const activeCount = activeTriggersList.length;
  const isLowBalance = activeCount > 0 && smsBalance < Number(smsRates.single || 0);
  const estimatedRemainingSms =
    Number(smsRates.single || 0) > 0
      ? Math.floor(smsBalance / Number(smsRates.single || 1))
      : 0;

  const activeTriggerMeta =
    triggerOptions.find((o) => o.id === smsConfig.attendanceTrigger) ||
    triggerOptions[0];

  const kpiCards = [
    {
      label: "SMS ওয়ালেট ব্যালেন্স",
      value: `৳ ${formatTkBn(smsBalance)}`,
      sub: `আনুমানিক ${toBnNumber(estimatedRemainingSms)} টি সিঙ্গেল SMS`,
      icon: Wallet,
      iconBg: isLowBalance ? "#feecec" : "#e7f8ef",
      iconColor: isLowBalance ? "#e11d48" : "#16a34a",
      to: "/admin/sms-portal",
    },
    {
      label: "সক্রিয় অটো-ট্রিগার",
      value: `${toBnNumber(activeCount)} / ৩`,
      sub:
        activeCount > 0
          ? activeTriggersList.map((i) => i.label.replace(" এসএমএস", "")).join(" • ")
          : "কোনো ট্রিগার চালু নেই",
      icon: Sparkles,
      iconBg: "#eaf4f0",
      iconColor: "#1C7D5A",
    },
    {
      label: "হাজিরা পাঠানোর শর্ত",
      value: activeTriggerMeta.title,
      sub: smsConfig.attendance ? "উপস্থিতি অটো-SMS চালু" : "উপস্থিতি অটো-SMS বন্ধ",
      icon: SlidersHorizontal,
      iconBg: "#fef6e4",
      iconColor: "#d97706",
    },
    {
      label: "প্রতি SMS পার্ট রেট",
      value: `৳ ${formatTkBn(smsRates.single)}`,
      sub: `বাল্ক ৳${formatTkBn(smsRates.bulk)} • মাস্কিং ৳${formatTkBn(
        smsRates.masking
      )}`,
      icon: Coins,
      iconBg: "#eff6ff",
      iconColor: "#2563eb",
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Hero Banner (madrasa-theme) */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)] overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-20 -right-14 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
                <MessageSquare className="w-3.5 h-3.5 text-[#F2B83B]" />
                অটোমেশন ও নোটিফিকেশন সেটআপ
              </span>
              {!smsLoading && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold backdrop-blur-xs ${
                    activeCount > 0
                      ? "bg-[#F2B83B]/20 border-[#F2B83B]/40 text-[#fef3c7]"
                      : "bg-white/10 border-white/20 text-white/80"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      activeCount > 0 ? "bg-[#F2B83B]" : "bg-white/50"
                    }`}
                  />
                  {activeCount > 0
                    ? `${toBnNumber(activeCount)}টি ট্রিগার সক্রিয়`
                    : "সব ট্রিগার নিষ্ক্রিয়"}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              এসএমএস সেটআপ
            </h1>
            <p className="text-sm font-medium text-white/80 max-w-2xl">
              হাজিরা, ভর্তি ও ফি আদায়ের স্বয়ংক্রিয় SMS ট্রিগার চালু করুন এবং অভিভাবকদের কাছে পাঠানো মেসেজ টেমপ্লেট নিজের মতো সাজিয়ে নিন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadSmsSettings(true)}
              disabled={smsLoading || refreshing}
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              />
              রিফ্রেশ
            </button>

            <Link
              to="/admin/sms-portal"
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              এসএমএস পোর্টাল
            </Link>

            <button
              type="button"
              onClick={() => persistSmsConfig(smsConfig, true, "hero")}
              disabled={smsSaving || smsLoading || hasTemplateError}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm inline-flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer relative"
            >
              {smsSaving && savingKey === "hero" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {smsSaving && savingKey === "hero"
                ? "সেভ হচ্ছে..."
                : "সংরক্ষণ করুন"}
              {hasUnsavedTemplates && !smsSaving && (
                <span className="w-2 h-2 rounded-full bg-rose-600 ring-2 ring-[#F2B83B]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {smsLoading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-slate-100 p-5 h-28 animate-pulse"
              >
                <div className="flex justify-between items-start">
                  <div className="h-3 w-24 bg-slate-200/80 rounded" />
                  <div className="h-9 w-9 bg-slate-100 rounded-xl" />
                </div>
                <div className="h-7 w-28 bg-slate-200/80 rounded mt-4" />
                <div className="h-2.5 w-36 bg-slate-100 rounded mt-2" />
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-16 flex flex-col items-center justify-center gap-3 text-slate-500 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            <p className="text-sm font-bold text-slate-600">
              এসএমএস সেটিংস লোড হচ্ছে...
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              const content = (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-500 leading-snug">
                      {card.label}
                    </p>
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: card.iconBg,
                        color: card.iconColor,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <p className="text-xl sm:text-[26px] font-black text-slate-900 tracking-tight leading-tight truncate">
                      {card.value}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-400 mt-1 truncate">
                      {card.sub}
                    </p>
                  </div>
                </>
              );

              if (card.to) {
                return (
                  <Link
                    key={card.label}
                    to={card.to}
                    className="group bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all hover:border-[#1C7D5A]/40 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)]"
                  >
                    {content}
                  </Link>
                );
              }

              return (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  {content}
                </div>
              );
            })}
          </div>

          {/* Low Balance Warning Banner */}
          {isLowBalance && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#fef6e4] border border-amber-200/90 text-amber-950 shadow-[0_6px_20px_-14px_rgba(217,119,6,0.2)]">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="text-xs sm:text-sm">
                  <p className="font-extrabold text-amber-900">
                    SMS ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই
                  </p>
                  <p className="font-medium text-amber-800/90 mt-0.5">
                    বর্তমান ব্যালেন্স ৳ {formatTkBn(smsBalance)} — রিচার্জ না
                    করা পর্যন্ত স্বয়ংক্রিয় SMS পাঠানো স্থগিত থাকবে।
                  </p>
                </div>
              </div>
              <Link
                to="/admin/sms-portal"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] bg-[#e7a926] hover:bg-[#d99b1e] text-[#123628] text-xs font-extrabold shrink-0 transition-colors self-start sm:self-center shadow-xs"
              >
                রিচার্জ করুন
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Section 1: Automated SMS Triggers */}
          <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="px-5 py-4 sm:px-6 bg-[#f8faf9] border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  স্বয়ংক্রিয় SMS ট্রিগার
                </h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  কোন কোন কার্যক্রমে অভিভাবকের কাছে অটোমেটিক SMS পাঠানো হবে তা চালু বা বন্ধ করুন
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full bg-[#e8f5f0] text-[#123628] border border-[#1C7D5A]/15 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1C7D5A]" />
                {toBnNumber(activeCount)} / ৩ সক্রিয়
              </span>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {triggerCards.map((item) => {
                const enabled = Boolean(smsConfig[item.key]);
                const isBusy = smsSaving && savingKey === item.key;
                const IconComp = item.icon;
                return (
                  <div
                    key={item.key}
                    onClick={() => handleSmsToggle(item.key)}
                    role="switch"
                    aria-checked={enabled}
                    aria-busy={isBusy}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSmsToggle(item.key);
                      }
                    }}
                    className={`group p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-4 select-none ${
                      enabled
                        ? "bg-gradient-to-br from-[#f2faf6] to-white border-[#1C7D5A]/45 shadow-[0_10px_24px_-16px_rgba(28,125,90,0.45)]"
                        : "bg-slate-50/60 border-slate-200/80 hover:bg-white hover:border-[#1C7D5A]/30 hover:shadow-[0_10px_22px_-16px_rgba(15,23,42,0.18)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                          enabled
                            ? `${item.iconBg} ${item.iconColor} ring-1 ring-black/5`
                            : "bg-white text-slate-400 border border-slate-200/80"
                        }`}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold transition-colors ${
                            enabled
                              ? "bg-emerald-100/90 text-emerald-800"
                              : "bg-slate-200/70 text-slate-500"
                          }`}
                        >
                          {enabled ? "চালু" : "বন্ধ"}
                        </span>

                        <div
                          className={`w-11 h-6 shrink-0 rounded-full relative transition-colors duration-200 ${
                            enabled ? "bg-[#1C7D5A]" : "bg-slate-300/80"
                          } ${isBusy ? "opacity-70" : ""}`}
                        >
                          <div
                            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-xs transition-transform duration-200 flex items-center justify-center ${
                              enabled ? "translate-x-5" : "translate-x-0"
                            }`}
                          >
                            {isBusy && (
                              <Loader2 className="w-3 h-3 animate-spin text-[#1C7D5A]" />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-[15px] font-extrabold text-slate-900">
                        {item.label}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200/60 flex items-center gap-1.5 text-[11px] font-bold">
                      {enabled ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300 ml-1 mr-1 shrink-0" />
                      )}
                      <span
                        className={
                          enabled ? "text-[#1C7D5A]" : "text-slate-400"
                        }
                      >
                        {item.hint}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Attendance Auto-SMS Rules & Template Studio */}
          <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="px-5 py-4 sm:px-6 bg-[#f8faf9] border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    উপস্থিতি অটো-SMS রুল ও টেমপ্লেট স্টুডিও
                  </h2>
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                      smsConfig.attendance
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                        : "bg-slate-100 text-slate-500 border-slate-200"
                    }`}
                  >
                    {smsConfig.attendance ? "সক্রিয়" : "নিষ্ক্রিয়"}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  হাজিরার কোন স্ট্যাটাসে SMS যাবে এবং অভিভাবক কী মেসেজ পাবেন তা এখান থেকে নির্ধারণ করুন
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetTemplates}
                disabled={smsSaving}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] border border-slate-200 bg-white hover:bg-[#e8f5f0] hover:border-[#1C7D5A]/30 hover:text-[#123628] text-xs font-bold text-slate-600 transition-colors cursor-pointer self-start sm:self-center disabled:opacity-50"
              >
                {smsSaving && savingKey === "reset" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                ডিফল্ট টেমপ্লেট রিসেট
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {!smsConfig.attendance && (
                <div className="flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-600">
                  <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    উপস্থিতি SMS বর্তমানে বন্ধ আছে। আপনি চাইলে এখনই রুল ও টেমপ্লেট সাজিয়ে সেভ রাখতে পারেন — উপরের{" "}
                    <strong className="text-slate-800">উপস্থিতি এসএমএস</strong> সুইচটি চালু করলেই এটি কার্যকর হবে।
                  </span>
                </div>
              )}

              {/* Step 1: Trigger Rule Selector */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] text-xs font-black flex items-center justify-center">
                    ১
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-800">
                    মেসেজ পাঠানোর শর্ত নির্বাচন করুন
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {triggerOptions.map((opt) => {
                    const selected = smsConfig.attendanceTrigger === opt.id;
                    const isBusy =
                      smsSaving && savingKey === `trigger:${opt.id}`;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleTriggerChange(opt.id)}
                        disabled={smsSaving && !isBusy}
                        className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          selected
                            ? "border-[#1C7D5A] bg-[#f2faf6] ring-2 ring-[#1C7D5A]/15 shadow-[0_8px_20px_-14px_rgba(28,125,90,0.4)]"
                            : "border-slate-200/90 bg-white hover:border-[#1C7D5A]/40 hover:bg-slate-50/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                selected
                                  ? "border-[#1C7D5A] bg-[#1C7D5A]"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-2.5 h-2.5 animate-spin text-white" />
                              ) : selected ? (
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                              ) : null}
                            </span>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-sm font-extrabold ${
                                    selected
                                      ? "text-[#123628]"
                                      : "text-slate-800"
                                  }`}
                                >
                                  {opt.title}
                                </span>
                                {opt.badge && (
                                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#F2B83B] text-[#123628]">
                                    {opt.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                                {opt.subTitle}
                              </p>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs font-medium text-slate-500 leading-relaxed pl-6">
                          {opt.desc}
                        </p>

                        <div className="pl-6">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${opt.costTone}`}
                          >
                            {opt.costLabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Template Editor + Realistic Mobile Preview */}
              <div className="pt-6 border-t border-slate-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] text-xs font-black flex items-center justify-center">
                      ২
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-800">
                      মেসেজ টেমপ্লেট ও লাইভ প্রিভিউ
                    </h3>
                  </div>

                  {templateFields.length > 1 ? (
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70">
                      {templateFields.map((field) => {
                        const isActive = currentField.key === field.key;
                        const fieldHasError = Boolean(
                          templateErrors[field.key]
                        );
                        return (
                          <button
                            key={field.key}
                            type="button"
                            onClick={() => setActiveTemplateField(field.key)}
                            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                              isActive
                                ? "bg-white text-[#123628] shadow-xs"
                                : "text-slate-600 hover:text-[#123628]"
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${field.dotClass}`}
                            />
                            {field.label}
                            {fieldHasError && (
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-extrabold ${currentField.badgeClass}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${currentField.dotClass}`}
                      />
                      {currentField.label} ({currentField.enLabel}) টেমপ্লেট
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Editor */}
                  <div className="lg:col-span-7 flex flex-col gap-3.5">
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 flex flex-col gap-3 flex-1 focus-within:border-[#1C7D5A] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#1C7D5A]/10 transition-all">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="sms-template-editor"
                          className="text-xs font-extrabold text-slate-700 inline-flex items-center gap-2"
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${currentField.dotClass}`}
                          />
                          {currentField.label} অবস্থার বার্তা
                        </label>
                        <div className="flex items-center gap-2 text-[11px] font-bold">
                          <span
                            className={`px-2 py-0.5 rounded-md ${
                              currentStats.isUnicode
                                ? "bg-indigo-50 text-indigo-700"
                                : "bg-slate-200/70 text-slate-600"
                            }`}
                          >
                            {currentStats.isUnicode ? "বাংলা ইউনিকোড" : "ASCII"}
                          </span>
                          <span
                            className={`${
                              currentFieldError
                                ? "text-rose-600"
                                : "text-slate-500"
                            }`}
                          >
                            {toBnNumber(currentStats.chars)} / ৫০০
                          </span>
                        </div>
                      </div>

                      <textarea
                        id="sms-template-editor"
                        ref={textareaRef}
                        rows={5}
                        value={currentTemplateText}
                        onChange={(e) =>
                          handleTemplateChange(currentField.key, e.target.value)
                        }
                        className="w-full flex-1 min-h-[128px] px-3.5 py-3 bg-white border border-slate-200/80 rounded-[8px] text-sm font-medium text-slate-800 leading-relaxed outline-none focus:border-[#1C7D5A] transition-colors resize-none"
                        placeholder="অভিভাবকের কাছে পাঠানোর মেসেজ টেমপ্লেট লিখুন..."
                      />

                      {currentFieldError && (
                        <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          {currentFieldError}
                        </p>
                      )}

                      {/* Variable Chips */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] font-bold text-slate-500 mr-0.5">
                          ডাইনামিক তথ্য যুক্ত করুন:
                        </span>
                        {TEMPLATE_VARIABLES.map((v) => (
                          <button
                            key={v.token}
                            type="button"
                            onClick={() =>
                              handleInsertVariable(v.token, currentField.key)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-white hover:bg-[#e8f5f0] border border-slate-200 hover:border-[#1C7D5A]/45 text-[11px] font-bold text-slate-700 hover:text-[#123628] transition-colors cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3 h-3 text-[#1C7D5A]" />
                            <span>{v.label}</span>
                            <code className="text-[10px] font-mono text-slate-400">
                              {v.token}
                            </code>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Encoding & Cost Mini Strip */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl bg-[#f4f8f6] border border-slate-100 px-3.5 py-2.5">
                        <p className="text-[10px] font-bold text-slate-500">
                          SMS পার্ট
                        </p>
                        <p className="text-sm font-black text-[#123628] mt-0.5">
                          {toBnNumber(currentStats.parts)} পার্ট
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#f4f8f6] border border-slate-100 px-3.5 py-2.5">
                        <p className="text-[10px] font-bold text-slate-500">
                          প্রতি পার্ট সীমা
                        </p>
                        <p className="text-sm font-black text-[#123628] mt-0.5">
                          {toBnNumber(
                            currentStats.parts > 1
                              ? currentStats.nextLimit
                              : currentStats.limit
                          )}{" "}
                          অক্ষর
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#fef6e4] border border-amber-100 px-3.5 py-2.5">
                        <p className="text-[10px] font-bold text-amber-800/80">
                          সম্ভাব্য খরচ
                        </p>
                        <p className="text-sm font-black text-amber-900 mt-0.5">
                          ৳ {formatTkBn(estimatedCostPerSms)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right: Realistic Mobile Phone Preview */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#f4f8f6] via-white to-[#edf5f1] border border-slate-200/80 p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                        <Smartphone className="w-4 h-4 text-[#1C7D5A]" />
                        লাইভ মোবাইল প্রিভিউ
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${currentField.badgeClass}`}
                      >
                        {currentField.label}
                      </span>
                    </div>

                    {/* Phone Frame */}
                    <div className="mx-auto w-full max-w-[320px] rounded-[24px] border-[5px] border-[#123628] bg-white shadow-[0_18px_36px_-18px_rgba(18,54,40,0.45)] overflow-hidden">
                      {/* Phone Status Bar */}
                      <div className="bg-[#0e3f2d] text-white/90 px-4 pt-2 pb-1 flex items-center justify-between text-[10px] font-bold">
                        <span>{nowTimeBn}</span>
                        <div className="w-12 h-2.5 rounded-full bg-black/35" />
                        <span className="inline-flex items-center gap-1">
                          <Wifi className="w-3 h-3" />
                          <BatteryFull className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      {/* Sender Header */}
                      <div className="bg-gradient-to-r from-[#0e3f2d] to-[#1C7D5A] px-3.5 py-2.5 flex items-center gap-2.5 text-white">
                        <div className="w-8 h-8 rounded-full bg-[#F2B83B] text-[#123628] flex items-center justify-center text-xs font-black shrink-0">
                          {madrasaName.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate leading-tight">
                            {madrasaName}
                          </p>
                          <p className="text-[10px] text-white/75 font-medium">
                            SMS নোটিফিকেশন • এখনই
                          </p>
                        </div>
                      </div>

                      {/* Message Bubble Area */}
                      <div className="p-4 bg-[#f4f8f6] min-h-[145px] flex flex-col justify-end gap-2">
                        <div className="self-center px-2.5 py-0.5 rounded-full bg-slate-200/70 text-[9px] font-bold text-slate-500">
                          আজকের বার্তা
                        </div>
                        <div className="bg-white border border-slate-200/70 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-[12.5px] font-medium text-slate-800 leading-relaxed shadow-2xs break-words">
                          {formatPreview(currentTemplateText) || (
                            <span className="text-slate-400 italic">
                              মেসেজ লিখলে এখানে দেখা যাবে...
                            </span>
                          )}
                        </div>
                        <p className="text-[9px] font-semibold text-slate-400 pl-1">
                          প্রাপক: অভিভাবকের মোবাইল • {nowTimeBn}
                        </p>
                      </div>
                    </div>

                    <p className="flex items-start gap-2 text-[11px] font-medium text-slate-500 bg-white/80 rounded-xl border border-slate-200/60 px-3 py-2">
                      <Info className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0 mt-0.5" />
                      <span>
                        প্রিভিউতে নমুনা নাম ব্যবহার করা হয়েছে। প্রকৃত SMS-এ প্রতিটি শিক্ষার্থীর সঠিক নাম ও তারিখ বসবে।
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Save Footer */}
            <div className="px-5 py-4 sm:px-6 bg-[#f8faf9] border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold">
                {hasUnsavedTemplates ? (
                  <span className="inline-flex items-center gap-2 text-amber-800 bg-amber-50 border border-amber-200/80 px-3 py-1.5 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    টেমপ্লেটে অসংরক্ষিত পরিবর্তন রয়েছে
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-[#1C7D5A]" />
                    সকল ট্রিগার পরিবর্তন স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {hasUnsavedTemplates && (
                  <button
                    type="button"
                    onClick={handleDiscardTemplates}
                    disabled={smsSaving}
                    className="h-10 px-4 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Undo2 className="w-4 h-4" />
                    বাতিল করুন
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => persistSmsConfig(smsConfig, true, "footer")}
                  disabled={smsSaving || hasTemplateError}
                  className="h-10 px-5 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs sm:text-sm font-extrabold rounded-[8px] shadow-sm transition-all inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer active:scale-[0.98]"
                >
                  {smsSaving && savingKey === "footer" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  এসএমএস সেটিংস সংরক্ষণ করুন
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default SmsSettingsPage;
