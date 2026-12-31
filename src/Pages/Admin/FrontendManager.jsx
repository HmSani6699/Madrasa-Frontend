import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Globe,
  Save,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  BookOpen,
  GraduationCap,
  Users,
  UserCheck,
  Monitor,
  Layout,
  Type,
  Video,
  Info,
  ArrowUpRight,
  Building2,
  Phone,
  Mail,
  MapPin,
  Database,
  Play,
  Menu,
  Link2,
  AlertCircle,
  CheckCircle2,
  Pencil,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { usePortalSettings } from "../../context/PortalSettingsContext";
import { useAuth } from "../../context/AuthContext";
import SignatureField from "../../components/SignatureField";
import { compressImageFile } from "../../utils/imageUpload";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
} from "../../utils/admissionHelpers";

const FULL_EDITABLE_SECTIONS = [
  "profile",
  "theme",
  "branding",
  "contact",
  "navbar",
  "hero",
  "about",
  "gallery",
  "footer",
];

const HEADING_ONLY_SECTIONS = ["curriculum", "students", "teachers"];

const extractYouTubeId = (input = "") => {
  const clean = String(input || "").trim();
  if (!clean) return "";
  if (/^[A-Za-z0-9_-]{11}$/.test(clean)) return clean;
  const match = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : "";
};

const pickHeading = (obj) => ({
  badge: obj?.badge || "",
  title: obj?.title || "",
});

const RESERVED_PORTAL_SLUGS = new Set([
  "admin",
  "super-admin",
  "teacher",
  "teachers",
  "student",
  "students",
  "guardian",
  "guardians",
  "talimat",
  "accounting",
  "staff",
  "login",
  "logout",
  "register",
  "signup",
  "auth",
  "api",
  "uploads",
  "portal",
  "free-demo",
  "video-demo",
  "contact",
  "contact-us",
  "packages",
  "pricing",
  "admission-form",
  "account-deactivated",
  "unauthorized",
  "about",
  "home",
  "settings",
  "dashboard",
  "assets",
  "static",
  "public",
]);

const normalizePortalSlug = (raw = "") =>
  String(raw)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");

const ToggleRow = ({ label, description, checked, onChange }) => (
  <label className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] bg-slate-50/80 border border-slate-200/80 hover:border-[#1C7D5A]/40 transition-colors cursor-pointer">
    <div className="min-w-0">
      <p className="text-sm font-bold text-slate-800">{label}</p>
      {description && (
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={(e) => {
        e.preventDefault();
        onChange(!checked);
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${checked ? "bg-[#1C7D5A]" : "bg-slate-300"
        }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${checked ? "translate-x-6" : "translate-x-1"
          }`}
      />
    </button>
  </label>
);

const SectionHeader = ({ icon, title, subtitle, badge }) => {
  const HeaderIcon = icon;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
          {HeaderIcon ? <HeaderIcon className="w-5 h-5" /> : null}
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {badge && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-bold">
          {badge}
        </span>
      )}
    </div>
  );
};

const AutoSyncBanner = ({ text, actionLabel, actionTo }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#e8f5f0]/80 border border-[#1C7D5A]/20 text-[#123628]">
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-white text-[#1C7D5A] flex items-center justify-center shrink-0 shadow-2xs">
        <Database className="w-4 h-4" />
      </div>
      <p className="text-xs sm:text-sm font-medium leading-relaxed">{text}</p>
    </div>
    {actionTo && actionLabel && (
      <Link
        to={actionTo}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-white hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white border border-[#1C7D5A]/25 text-xs font-bold transition-colors shrink-0 self-start sm:self-auto"
      >
        {actionLabel}
        <ArrowUpRight className="w-3.5 h-3.5" />
      </Link>
    )}
  </div>
);

const inputClass =
  "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all";
const labelClass = "text-xs font-bold text-slate-700 mb-1.5 block";

const FrontendManager = () => {
  const { settings, updateSettings, loadManagedSettings, loading, saving } =
    usePortalSettings();
  const { currentMadrasa, user, refreshUserSession } = useAuth();

  const [activeTab, setActiveTab] = useState("header");
  const [localSettings, setLocalSettings] = useState(settings);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [newVideoUrl, setNewVideoUrl] = useState("");
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const madrasaSlug =
    currentMadrasa?.slug ||
    user?.madrasa_slug ||
    settings?.madrasa?.slug ||
    "";

  const [localSlug, setLocalSlug] = useState(madrasaSlug);
  const [slugStatus, setSlugStatus] = useState({ state: "idle", message: "" });

  useEffect(() => {
    setLocalSlug(madrasaSlug);
    setSlugStatus({ state: "idle", message: "" });
  }, [madrasaSlug]);

  const cleanLocalSlug = useMemo(
    () => normalizePortalSlug(localSlug).replace(/^-+|-+$/g, ""),
    [localSlug]
  );

  useEffect(() => {
    if (!cleanLocalSlug || cleanLocalSlug === madrasaSlug) {
      if (!cleanLocalSlug && localSlug !== "") {
        setSlugStatus({
          state: "invalid",
          message: "ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করুন।",
        });
      } else {
        setSlugStatus({ state: "idle", message: "" });
      }
      return;
    }

    if (cleanLocalSlug.length < 3) {
      setSlugStatus({
        state: "invalid",
        message: "কমপক্ষে ৩ অক্ষরের হতে হবে।",
      });
      return;
    }

    if (/^\d+$/.test(cleanLocalSlug)) {
      setSlugStatus({
        state: "invalid",
        message: "শুধুমাত্র সংখ্যা ব্যবহার করা যাবে না; অন্তত একটি ইংরেজি অক্ষর দিন।",
      });
      return;
    }

    if (RESERVED_PORTAL_SLUGS.has(cleanLocalSlug)) {
      setSlugStatus({
        state: "invalid",
        message: `"${cleanLocalSlug}" একটি সংরক্ষিত নাম। অন্য নাম দিন।`,
      });
      return;
    }

    let cancelled = false;
    setSlugStatus({ state: "checking", message: "যাচাই করা হচ্ছে..." });

    const timer = setTimeout(async () => {
      try {
        const res = await axiosInstance.get("/portal/v1/manage/check-slug", {
          params: { slug: cleanLocalSlug },
        });
        if (cancelled) return;
        const available = Boolean(res?.data?.data?.available);
        const msg =
          res?.data?.data?.message ||
          (available ? "এই ইউআরএলটি ব্যবহারযোগ্য" : "এই ইউআরএলটি ইতিমধ্যে ব্যবহৃত");
        setSlugStatus({
          state: available ? "available" : "taken",
          message: msg,
        });
      } catch {
        if (!cancelled) {
          setSlugStatus({ state: "idle", message: "" });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanLocalSlug, localSlug, madrasaSlug]);

  const portalPath = madrasaSlug ? `/${madrasaSlug}` : "";
  const fullPortalUrl = portalPath
    ? `${window.location.origin}${portalPath}`
    : "";

  const handleUpdate = (path, value) => {
    const keys = path.split(".");
    setLocalSettings((prev) => {
      const next = structuredClone(prev || {});
      let current = next;
      for (let i = 0; i < keys.length - 1; i++) {
        if (!current[keys[i]] || typeof current[keys[i]] !== "object") {
          current[keys[i]] = {};
        }
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = value;
      return next;
    });
  };

  const dirtyPayload = useMemo(() => {
    const payload = {};
    FULL_EDITABLE_SECTIONS.forEach((section) => {
      const nextVal = localSettings?.[section];
      const prevVal = settings?.[section];
      if (
        nextVal !== undefined &&
        JSON.stringify(nextVal) !== JSON.stringify(prevVal)
      ) {
        payload[section] = nextVal;
      }
    });
    HEADING_ONLY_SECTIONS.forEach((section) => {
      const nextHead = pickHeading(localSettings?.[section]);
      const prevHead = pickHeading(settings?.[section]);
      if (JSON.stringify(nextHead) !== JSON.stringify(prevHead)) {
        payload[section] = nextHead;
      }
    });
    if (cleanLocalSlug && cleanLocalSlug !== madrasaSlug) {
      payload.slug = cleanLocalSlug;
    }
    return payload;
  }, [localSettings, settings, cleanLocalSlug, madrasaSlug]);

  const hasUnsavedChanges = Object.keys(dirtyPayload).length > 0;

  const handleSave = async () => {
    if (
      dirtyPayload.slug &&
      (slugStatus.state === "invalid" || slugStatus.state === "taken")
    ) {
      toast.error(slugStatus.message || "সঠিক ও ব্যবহারযোগ্য পোর্টাল ইউআরএল দিন।");
      return;
    }

    if (!hasUnsavedChanges) {
      toast.success("কোনো নতুন পরিবর্তন নেই — সব তথ্য ইতিমধ্যে সংরক্ষিত আছে।");
      return;
    }

    const res = await updateSettings(dirtyPayload);
    if (res?.success === false) {
      toast.error(res.message || "ওয়েবসাইটের তথ্য সংরক্ষণ করতে সমস্যা হয়েছে!");
    } else {
      if (dirtyPayload.profile || dirtyPayload.branding || dirtyPayload.slug) {
        await refreshUserSession?.();
      }
      toast.success("মাদ্রাসা ওয়েবসাইটের তথ্য সফলভাবে সংরক্ষণ করা হয়েছে!");
    }
  };

  const handleCopyUrl = async () => {
    if (!fullPortalUrl) return;
    try {
      await navigator.clipboard.writeText(fullPortalUrl);
      setCopiedUrl(true);
      toast.success("ওয়েবসাইটের লিংক কপি করা হয়েছে!");
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      toast.error("লিংক কপি করা যায়নি।");
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadManagedSettings();
      toast.success("সর্বশেষ তথ্য সিঙ্ক করা হয়েছে!");
    } finally {
      setRefreshing(false);
    }
  };

  const handleImageUpload = async (file, cb, options = {}) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, options);
      if (compressed) cb(compressed);
    } catch (err) {
      toast.error(err?.message || "ছবি প্রসেস করতে সমস্যা হয়েছে!");
    }
  };

  const handleMultipleGalleryUpload = async (files) => {
    const fileList = Array.from(files || []);
    if (fileList.length === 0) return;

    setUploadingPhotos(true);
    try {
      const existing = localSettings?.gallery?.photos || [];
      const uploaded = [];
      for (const file of fileList) {
        const compressed = await compressImageFile(file, {
          maxWidth: 1200,
          maxHeight: 900,
          maxBytes: 260 * 1024,
        });
        if (compressed) uploaded.push(compressed);
      }
      if (uploaded.length > 0) {
        handleUpdate("gallery.photos", [...existing, ...uploaded]);
        toast.success(
          `${toBnNumber(uploaded.length)}টি ছবি গ্যালারিতে যুক্ত হয়েছে — সংরক্ষণ করতে "পরিবর্তন সংরক্ষণ করুন" বাটনে ক্লিক করুন।`
        );
      }
    } catch (err) {
      toast.error(err?.message || "ছবি আপলোড করতে সমস্যা হয়েছে!");
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleAddVideo = () => {
    const youtubeId = extractYouTubeId(newVideoUrl);
    if (!youtubeId) {
      toast.error("সঠিক YouTube ভিডিও লিংক বা ১১ অক্ষরের ভিডিও আইডি দিন।");
      return;
    }
    const existing = localSettings?.gallery?.videos || [];
    if (existing.some((v) => v.youtubeId === youtubeId)) {
      toast.error("এই ভিডিওটি ইতিমধ্যে গ্যালারিতে যুক্ত আছে।");
      return;
    }
    handleUpdate("gallery.videos", [
      ...existing,
      {
        youtubeId,
        title: newVideoTitle.trim() || "মাদ্রাসা ভিডিও",
      },
    ]);
    setNewVideoUrl("");
    setNewVideoTitle("");
    toast.success("ভিডিও যুক্ত হয়েছে — সংরক্ষণ করতে ভুলবেন না!");
  };

  const stats = settings?.stats || [];
  const curriculumItems = settings?.curriculum?.items || [];
  const teacherItems = settings?.teachers?.items || [];
  const studentItems = settings?.students?.items || [];
  const totalStudentsCount =
    settings?.students?.total ?? Number(stats?.[1]?.val || studentItems.length);
  const totalTeachersCount =
    settings?.teachers?.total ?? Number(stats?.[2]?.val || teacherItems.length);

  const statIcons = [BookOpen, GraduationCap, Users, UserCheck];
  const statTones = [
    { bg: "bg-[#e7f8ef]", text: "text-[#16a34a]" },
    { bg: "bg-[#eaf4f0]", text: "text-[#1C7D5A]" },
    { bg: "bg-[#fef6e4]", text: "text-[#d97706]" },
    { bg: "bg-blue-50", text: "text-blue-600" },
  ];

  const tabs = [
    { id: "header", label: "হেডার ও নেভবার", icon: Menu },
    { id: "hero", label: "হিরো ব্যানার", icon: Monitor },
    { id: "about", label: "মুহতামিম ও পরিচিতি", icon: Layout },
    { id: "autosync", label: "স্বয়ংক্রিয় তথ্য", icon: Database },
    { id: "gallery", label: "ছবি ও ভিডিও গ্যালারি", icon: ImageIcon },
    { id: "footer", label: "ফুটার তথ্য", icon: Type },
  ];

  const navbarCfg = localSettings?.navbar || {};
  const profileInfo = settings?.profile || {};
  const footerPreviewName =
    localSettings?.branding?.name ||
    profileInfo?.institutionName ||
    currentMadrasa?.name ||
    "মাদ্রাসার নাম";
  const footerPreviewPhone =
    localSettings?.contact?.phone ||
    profileInfo?.phone ||
    currentMadrasa?.phone ||
    "";
  const footerPreviewEmail =
    localSettings?.contact?.email ||
    profileInfo?.email ||
    currentMadrasa?.email ||
    "";
  const footerPreviewAddress =
    localSettings?.contact?.address ||
    profileInfo?.address ||
    currentMadrasa?.address ||
    "";

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ===== 1. Hero Banner (madrasa-theme) ===== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        {/* Ambient Glows */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#F2B83B]" />
              মাদ্রাসা ওয়েবসাইট ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              আমাদের মাদ্রাসার ওয়েবসাইট
            </h1>
            <p className="text-sm text-white/85 font-medium leading-relaxed">
              আপনার মাদ্রাসার নিজস্ব পাবলিক ওয়েবসাইটের ব্যানার, মুহতামিমের পরিচিতি, ছবি গ্যালারি ও ফুটার এখান থেকে সাজান। শ্রেণি, শিক্ষক, শিক্ষার্থী ও মোট পরিসংখ্যান ডাটাবেস থেকে স্বয়ংক্রিয়ভাবে যুক্ত হয়।
            </p>

            {/* Dynamic Custom URL Bar */}
            {fullPortalUrl ? (
              <div className="inline-flex flex-wrap items-center gap-2 p-1.5 pl-3.5 rounded-[10px] bg-white/12 border border-white/20 backdrop-blur-xs max-w-full">
                <Globe className="w-4 h-4 text-[#F2B83B] shrink-0" />
                <span className="text-xs sm:text-[13px] font-semibold text-white truncate max-w-[230px] sm:max-w-[380px]">
                  {fullPortalUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#F2B83B]" />
                      কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      কপি
                    </>
                  )}
                </button>
                <Link
                  to={portalPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-[11px] font-extrabold transition-colors"
                >
                  ওয়েবসাইট দেখুন
                  <ExternalLink className="w-3 h-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTab("header")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  ইউআরএল পরিবর্তন
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("header")}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white/90 transition-colors cursor-pointer"
              >
                <Info className="w-4 h-4 text-[#F2B83B]" />
                প্রতিষ্ঠানের ইউআরএল (slug) এখনো নির্ধারিত হয়নি — এখানে ক্লিক করে সেট করুন
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start xl:self-center">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold backdrop-blur-xs transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing || loading ? "animate-spin" : ""}`}
              />
              সিঙ্ক করুন
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="relative inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] disabled:opacity-70 text-[#123628] text-sm font-extrabold shadow-sm transition-all cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ করুন"}
              {hasUnsavedChanges && !saving && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ===== 2. Auto-Synced KPI Stats Strip ===== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = statIcons[idx % statIcons.length];
          const tone = statTones[idx % statTones.length];
          return (
            <div
              key={stat.key || idx}
              className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/30 transition-all flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-slate-600 truncate">
                  {stat.label}
                </span>
                <div
                  className={`w-9 h-9 rounded-xl ${tone.bg} ${tone.text} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                    {toBnNumber(stat.val)}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    {stat.suffix || ""}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[10px] font-bold">
                  স্বয়ংক্রিয়
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ===== 3. Segmented Tab Bar ===== */}
      <div className="bg-[#f1f4f2] p-1.5 rounded-2xl sm:rounded-full border border-slate-200/70 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${active
                ? "bg-white text-[#123628] shadow-xs"
                : "text-slate-600 hover:text-[#123628] hover:bg-white/50"
                }`}
            >
              <Icon
                className={`w-4 h-4 ${active ? "text-[#1C7D5A]" : "text-slate-400"}`}
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ===== 4. Tab Content Card ===== */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5 sm:p-7 space-y-6">
        {/* ---------- TAB 1: HEADER & NAVBAR ---------- */}
        {activeTab === "header" && (
          <div className="space-y-6">
            <SectionHeader
              icon={Menu}
              title="হেডার, যোগাযোগ ও নেভবার ব্যবস্থাপনা"
              subtitle="ওয়েবসাইটের উপরের যোগাযোগ বার, ব্যানার ইমেজ, ব্র্যান্ডিং নাম ও নেভবার মেনু এখান থেকে পরিচালনা করুন।"
              badge="ম্যানুয়াল ও সেটিংস সিঙ্ক"
            />

            {/* Custom Portal URL (Slug) */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#e8f5f0]/60 border border-[#1C7D5A]/20 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-white text-[#1C7D5A] flex items-center justify-center shrink-0 shadow-2xs">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-[#123628]">
                      মাদ্রাসা পোর্টালের কাস্টম ইউআরএল (Portal URL)
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      ডোমেইনের পর স্লাশ (/) দিয়ে যে নামে আপনার মাদ্রাসার পোর্টাল খুলবে তা এখানে নির্ধারণ করুন। শুধুমাত্র ইংরেজি ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করুন।
                    </p>
                  </div>
                </div>
                {slugStatus.state === "checking" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-slate-600 text-[11px] font-bold border border-slate-200">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {slugStatus.message}
                  </span>
                )}
                {slugStatus.state === "available" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {slugStatus.message}
                  </span>
                )}
                {(slugStatus.state === "taken" || slugStatus.state === "invalid") && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {slugStatus.message}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex flex-1 items-center rounded-[8px] border border-slate-200 bg-white overflow-hidden focus-within:border-[#1C7D5A] focus-within:ring-2 focus-within:ring-[#1C7D5A]/15 transition-all">
                  <span className="px-3 py-2.5 bg-slate-100 border-r border-slate-200 text-xs sm:text-sm font-semibold text-slate-500 select-none shrink-0">
                    {window.location.origin}/
                  </span>
                  <input
                    type="text"
                    value={localSlug}
                    onChange={(e) => setLocalSlug(normalizePortalSlug(e.target.value))}
                    placeholder="jamia-madrasa"
                    className="w-full px-3 py-2.5 text-sm font-bold text-[#123628] outline-none bg-transparent"
                  />
                </div>
                {cleanLocalSlug && cleanLocalSlug !== madrasaSlug && (
                  <button
                    type="button"
                    onClick={() => setLocalSlug(madrasaSlug)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    পূর্বের নাম
                  </button>
                )}
              </div>

              {cleanLocalSlug && (
                <p className="text-[11px] font-semibold text-slate-600">
                  লাইভ পোর্টাল লিংক:{" "}
                  <span className="text-[#1C7D5A] font-bold">
                    {window.location.origin}/{cleanLocalSlug}
                  </span>
                  {cleanLocalSlug !== madrasaSlug && (
                    <span className="ml-2 text-amber-700 font-bold">
                      (কার্যকর করতে উপরে "পরিবর্তন সংরক্ষণ করুন" বাটনে ক্লিক করুন)
                    </span>
                  )}
                </p>
              )}
            </div>



            {/* Header Banner Image */}
            <div className="p-4 sm:p-5 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-3">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  শীর্ষ হেডার ব্যানার ইমেজ
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  মাদ্রাসার বাংলা/আরবি নাম ও লোগোসহ ডিজাইন করা পূর্ণ হেডার ব্যানার এখানে আপলোড করুন। আপলোড না করলে নিচের নাম ও লোগো স্বয়ংক্রিয়ভাবে দেখাবে।
                </p>
              </div>
              {localSettings?.branding?.headerBanner && (
                <div className="relative rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                  <img
                    src={localSettings.branding.headerBanner}
                    alt="Header Banner Preview"
                    className="max-h-28 w-auto max-w-full object-contain mx-auto"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdate("branding.headerBanner", "")}
                    title="ব্যানার মুছে ফেলুন"
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-dashed border-slate-300 rounded-[8px] cursor-pointer hover:border-[#1C7D5A] hover:bg-[#e8f5f0]/40 transition-colors">
                <ImageIcon className="w-4 h-4 text-[#1C7D5A]" />
                <span className="text-sm font-bold text-slate-700">
                  {localSettings?.branding?.headerBanner
                    ? "হেডার ব্যানার পরিবর্তন করুন"
                    : "হেডার ব্যানার আপলোড করুন"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleImageUpload(
                      e.target.files?.[0],
                      (res) => handleUpdate("branding.headerBanner", res),
                      { maxWidth: 1600, maxHeight: 600, maxBytes: 350 * 1024 }
                    );
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            {/* Institution Branding Names & Logo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>মাদ্রাসার নাম (বাংলা)</label>
                <input
                  type="text"
                  value={localSettings?.branding?.name || ""}
                  onChange={(e) => handleUpdate("branding.name", e.target.value)}
                  placeholder="যেমন: আল-কুরআনুল কারীম মাদ্রাসা"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>মাদ্রাসার নাম (ইংরেজি)</label>
                <input
                  type="text"
                  value={localSettings?.branding?.englishName || ""}
                  onChange={(e) =>
                    handleUpdate("branding.englishName", e.target.value)
                  }
                  placeholder="Madrasa English Name"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>ঠিকানা / লোকেশন (ইংরেজি)</label>
                <input
                  type="text"
                  value={localSettings?.branding?.englishLocation || ""}
                  onChange={(e) =>
                    handleUpdate("branding.englishLocation", e.target.value)
                  }
                  placeholder="Dhaka, Bangladesh"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>মাদ্রাসার নাম (আরবি - ঐচ্ছিক)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={localSettings?.branding?.arabicName || ""}
                  onChange={(e) =>
                    handleUpdate("branding.arabicName", e.target.value)
                  }
                  placeholder="الاسم العربي للمدرسة"
                  className={`${inputClass} font-arabic`}
                />
              </div>
              <div>
                <label className={labelClass}>ঠিকানা (আরবি - ঐচ্ছিক)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={localSettings?.branding?.arabicLocation || ""}
                  onChange={(e) =>
                    handleUpdate("branding.arabicLocation", e.target.value)
                  }
                  placeholder="عنوان المدرسة بالعربية"
                  className={`${inputClass} font-arabic`}
                />
              </div>
              <div>
                <label className={labelClass}>প্রতিষ্ঠানের লোগো</label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={localSettings?.branding?.logo || "/portal/school.png"}
                      alt="Logo"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-50 border border-dashed border-slate-300 rounded-[8px] cursor-pointer hover:border-[#1C7D5A] text-xs font-bold text-slate-700">
                    <ImageIcon className="w-4 h-4 text-[#1C7D5A]" />
                    লোগো আপলোড / পরিবর্তন
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleImageUpload(
                          e.target.files?.[0],
                          (res) => {
                            handleUpdate("branding.logo", res);
                            handleUpdate("branding.footerLogo", res);
                          },
                          { maxWidth: 512, maxHeight: 512, maxBytes: 200 * 1024 }
                        );
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Navbar Controls */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="text-sm font-extrabold text-slate-900">
                নেভবার মেনু ও বাটন নিয়ন্ত্রণ
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <ToggleRow
                  label="হোম লিংক"
                  description="নেভবারে হোম পেজ দেখাবে"
                  checked={navbarCfg.showHome !== false}
                  onChange={(v) => handleUpdate("navbar.showHome", v)}
                />
                <ToggleRow
                  label="আমাদের সম্পর্কে"
                  description="পরিচিতি ও মুহতামিম পেজ"
                  checked={navbarCfg.showAbout !== false}
                  onChange={(v) => handleUpdate("navbar.showAbout", v)}
                />
                <ToggleRow
                  label="ভর্তি তথ্য"
                  description="ফি কাঠামো ও ভর্তি নির্দেশিকা"
                  checked={navbarCfg.showAdmission !== false}
                  onChange={(v) => handleUpdate("navbar.showAdmission", v)}
                />
                <ToggleRow
                  label="যোগাযোগ"
                  description="ম্যাপ ও যোগাযোগ ফরম"
                  checked={navbarCfg.showContact !== false}
                  onChange={(v) => handleUpdate("navbar.showContact", v)}
                />
                <ToggleRow
                  label="অনলাইন ভর্তি বাটন"
                  description="নেভবারের ডান পাশে হাইলাইট বাটন"
                  checked={navbarCfg.showOnlineAdmissionButton !== false}
                  onChange={(v) =>
                    handleUpdate("navbar.showOnlineAdmissionButton", v)
                  }
                />
                <div className="p-3.5 rounded-[10px] bg-slate-50/80 border border-slate-200/80">
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    ভর্তি বাটনের লেখা
                  </label>
                  <input
                    type="text"
                    value={navbarCfg.onlineAdmissionLabel ?? "অনলাইন ভর্তি"}
                    onChange={(e) =>
                      handleUpdate("navbar.onlineAdmissionLabel", e.target.value)
                    }
                    placeholder="অনলাইন ভর্তি"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-[6px] text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>
            </div>

            {/* Top Contact Bar & Social Links */}
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <h4 className="text-sm font-extrabold text-slate-900">
                শীর্ষ যোগাযোগ বার ও সোশ্যাল লিংক
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>যোগাযোগ ফোন (WhatsApp / কল)</label>
                  <input
                    type="text"
                    value={localSettings?.contact?.phone || ""}
                    onChange={(e) =>
                      handleUpdate("contact.phone", e.target.value)
                    }
                    placeholder="+8801XXXXXXXXX"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>যোগাযোগ ইমেইল</label>
                  <input
                    type="email"
                    value={localSettings?.contact?.email || ""}
                    onChange={(e) =>
                      handleUpdate("contact.email", e.target.value)
                    }
                    placeholder="info@madrasa.com"
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>পূর্ণ ঠিকানা</label>
                  <input
                    type="text"
                    value={localSettings?.contact?.address || ""}
                    onChange={(e) =>
                      handleUpdate("contact.address", e.target.value)
                    }
                    placeholder="গ্রাম/রোড, থানা, জেলা"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>অফিস ভিজিটের সময়</label>
                  <input
                    type="text"
                    value={localSettings?.contact?.officeHours || ""}
                    onChange={(e) =>
                      handleUpdate("contact.officeHours", e.target.value)
                    }
                    placeholder="শনিবার - বৃহস্পতিবার (সকাল ৮ টা - বিকাল ৫ টা)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>ফোনে যোগাযোগের সময়</label>
                  <input
                    type="text"
                    value={localSettings?.contact?.phoneHours || ""}
                    onChange={(e) =>
                      handleUpdate("contact.phoneHours", e.target.value)
                    }
                    placeholder="ফোনে সকাল ৯টা হতে রাত ৯টা"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Facebook লিংক</label>
                  <input
                    type="url"
                    value={localSettings?.contact?.social?.facebook || ""}
                    onChange={(e) =>
                      handleUpdate("contact.social.facebook", e.target.value)
                    }
                    placeholder="https://facebook.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>YouTube লিংক</label>
                  <input
                    type="url"
                    value={localSettings?.contact?.social?.youtube || ""}
                    onChange={(e) =>
                      handleUpdate("contact.social.youtube", e.target.value)
                    }
                    placeholder="https://youtube.com/..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Google Maps Embed লিংক (ঐচ্ছিক)</label>
                  <input
                    type="url"
                    value={localSettings?.contact?.mapEmbedUrl || ""}
                    onChange={(e) =>
                      handleUpdate("contact.mapEmbedUrl", e.target.value)
                    }
                    placeholder="https://www.google.com/maps/embed?..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Instagram / LinkedIn (ঐচ্ছিক)</label>
                  <input
                    type="url"
                    value={localSettings?.contact?.social?.instagram || ""}
                    onChange={(e) =>
                      handleUpdate("contact.social.instagram", e.target.value)
                    }
                    placeholder="https://instagram.com/..."
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------- TAB 2: HERO BANNER ---------- */}
        {activeTab === "hero" && (
          <div className="space-y-6">
            <SectionHeader
              icon={Monitor}
              title="হিরো ব্যানার ও হাইলাইট সেকশন"
              subtitle="ওয়েবসাইটের প্রথম বড় ব্যানারের স্লোগান, বৈশিষ্ট্য ব্যাজ ও সাজসজ্জার ছবি কাস্টমাইজ করুন।"
              badge="পরিসংখ্যান স্বয়ংক্রিয়"
            />

            <div>
              <label className={labelClass}>মাদ্রাসার স্লোগান / ট্যাগলাইন</label>
              <input
                type="text"
                value={localSettings?.branding?.tagline || ""}
                onChange={(e) => handleUpdate("branding.tagline", e.target.value)}
                placeholder="যেমন: কুরআন ও সুন্নাহর আলোকে আদর্শ মানুষ গড়ার প্রতিষ্ঠান"
                className={inputClass}
              />
            </div>

            {/* Badges */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-extrabold text-slate-800">
                  হিরো হাইলাইট ব্যাজসমূহ
                </label>
                <button
                  type="button"
                  onClick={() =>
                    handleUpdate("hero.badges", [
                      ...(localSettings?.hero?.badges || []),
                      "",
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  নতুন ব্যাজ
                </button>
              </div>
              <div className="space-y-2.5">
                {(localSettings?.hero?.badges || []).map((badge, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={badge}
                      onChange={(e) => {
                        const next = [...(localSettings?.hero?.badges || [])];
                        next[idx] = e.target.value;
                        handleUpdate("hero.badges", next);
                      }}
                      placeholder="যেমন: কুরআন ও সুন্নাহ ভিত্তিক শিক্ষা"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = (localSettings?.hero?.badges || []).filter(
                          (_, i) => i !== idx
                        );
                        handleUpdate("hero.badges", next);
                      }}
                      className="p-2.5 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Left & Right Hero Images */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
              {[
                { key: "hero.leftImage", label: "বাম পাশের ছবি (ঐচ্ছিক)", fallback: "/portal/im1.png" },
                { key: "hero.rightImage", label: "ডান পাশের ছবি (ঐচ্ছিক)", fallback: "/portal/im2.png" },
              ].map((imgCfg) => {
                const currentVal =
                  imgCfg.key === "hero.leftImage"
                    ? localSettings?.hero?.leftImage
                    : localSettings?.hero?.rightImage;
                return (
                  <div
                    key={imgCfg.key}
                    className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-3"
                  >
                    <p className="text-sm font-bold text-slate-800">
                      {imgCfg.label}
                    </p>
                    <div className="h-44 rounded-xl bg-gradient-to-br from-[#123628] to-[#1C7D5A] flex items-center justify-center overflow-hidden p-3">
                      <img
                        src={currentVal || imgCfg.fallback}
                        alt={imgCfg.label}
                        className="max-h-full w-auto object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-dashed border-slate-300 rounded-[8px] cursor-pointer hover:border-[#1C7D5A] text-xs font-bold text-slate-700">
                        <ImageIcon className="w-4 h-4 text-[#1C7D5A]" />
                        ছবি পরিবর্তন
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            handleImageUpload(
                              e.target.files?.[0],
                              (res) => handleUpdate(imgCfg.key, res),
                              { maxWidth: 800, maxHeight: 900, maxBytes: 250 * 1024 }
                            );
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {currentVal && currentVal !== imgCfg.fallback && (
                        <button
                          type="button"
                          onClick={() => handleUpdate(imgCfg.key, imgCfg.fallback)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-600 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          ডিফল্ট
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ---------- TAB 3: MUHTAMIM & ABOUT ---------- */}
        {activeTab === "about" && (
          <div className="space-y-6">
            <SectionHeader
              icon={Layout}
              title="মুহতামিম ও মাদ্রাসার পরিচিতি"
              subtitle="মাদ্রাসার ক্যাম্পাস ছবি, মুহতামিমের ছবি ও বাণী এবং লক্ষ্য-উদ্দেশ্য এখান থেকে ম্যানুয়ালি যুক্ত করুন।"
              badge="ম্যানুয়াল ইনপুট"
            />

            {/* Campus & Muhtamim Images */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-3">
                <p className="text-sm font-extrabold text-slate-800">
                  মাদ্রাসার মূল ছবি (ক্যাম্পাস)
                </p>
                <div className="h-48 rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <img
                    src={localSettings?.about?.mainImage || "/portal/office.jpeg"}
                    alt="Madrasa Campus"
                    className="w-full h-full object-cover"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-dashed border-slate-300 rounded-[8px] cursor-pointer hover:border-[#1C7D5A] text-xs font-bold text-slate-700">
                  <ImageIcon className="w-4 h-4 text-[#1C7D5A]" />
                  ক্যাম্পাস ছবি পরিবর্তন করুন
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleImageUpload(
                        e.target.files?.[0],
                        (res) => handleUpdate("about.mainImage", res),
                        { maxWidth: 1200, maxHeight: 900, maxBytes: 300 * 1024 }
                      );
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/70 space-y-3">
                <p className="text-sm font-extrabold text-slate-800">
                  মুহতামিম / অধ্যক্ষের ছবি
                </p>
                <div className="h-48 rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <img
                    src={
                      localSettings?.about?.principalImage ||
                      "/portal/Teacher/teacher6-2.png"
                    }
                    alt="Muhtamim"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-dashed border-slate-300 rounded-[8px] cursor-pointer hover:border-[#1C7D5A] text-xs font-bold text-slate-700">
                  <ImageIcon className="w-4 h-4 text-[#1C7D5A]" />
                  মুহতামিমের ছবি পরিবর্তন করুন
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleImageUpload(
                        e.target.files?.[0],
                        (res) => {
                          handleUpdate("about.principalImage", res);
                          handleUpdate("about.founder.image", res);
                        },
                        { maxWidth: 800, maxHeight: 800, maxBytes: 250 * 1024 }
                      );
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Muhtamim Details */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#f4f8f6] border border-[#1C7D5A]/15 space-y-4">
              <div>
                <h4 className="text-sm font-extrabold text-[#123628]">
                  মুহতামিমের পরিচিতি ও বাণী
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  মাদ্রাসা ওয়েবসাইটে প্রদর্শিত মুহতামিমের নাম, পদবি, বাণী ও অফিসিয়াল ডিজিটাল স্বাক্ষর এখানে যুক্ত করুন।
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>মুহতামিমের নাম</label>
                  <input
                    type="text"
                    value={localSettings?.about?.founder?.name || ""}
                    onChange={(e) =>
                      handleUpdate("about.founder.name", e.target.value)
                    }
                    placeholder={profileInfo?.adminName || "মুহতামিমের পূর্ণ নাম"}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>পদবি</label>
                  <input
                    type="text"
                    value={localSettings?.about?.founder?.designation || ""}
                    onChange={(e) =>
                      handleUpdate("about.founder.designation", e.target.value)
                    }
                    placeholder="প্রতিষ্ঠাতা ও মুহতামিম"
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>মুহতামিমের বাণী / সংক্ষিপ্ত পরিচিতি</label>
                  <textarea
                    rows={3}
                    value={localSettings?.about?.founder?.bio || ""}
                    onChange={(e) =>
                      handleUpdate("about.founder.bio", e.target.value)
                    }
                    placeholder="মাদ্রাসা পরিচালনা ও শিক্ষার্থীদের জন্য মুহতামিমের বাণী লিখুন..."
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2 pt-2">
                  <SignatureField
                    isAdmin
                    label="মুহতামিম / অধ্যক্ষের অফিসিয়াল স্বাক্ষর (Authorized Signature)"
                    description="পে-স্লিপ, সার্টিফিকেট, অ্যাডমিট কার্ড, আইডি কার্ড ও ভর্তি ফরমের অনুমতি স্বাক্ষর হিসেবে ব্যবহৃত হবে।"
                    value={localSettings?.profile?.adminSignature || ""}
                    onChange={(sig) => handleUpdate("profile.adminSignature", sig)}
                  />
                </div>
              </div>
            </div>

            {/* About Section Copy */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>সেকশন ব্যাজ</label>
                <input
                  type="text"
                  value={localSettings?.about?.badge || ""}
                  onChange={(e) => handleUpdate("about.badge", e.target.value)}
                  placeholder="আমাদের সম্পর্কে"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>মূল শিরোনাম</label>
                <input
                  type="text"
                  value={localSettings?.about?.title || ""}
                  onChange={(e) => handleUpdate("about.title", e.target.value)}
                  placeholder="প্রতিষ্ঠানের পরিচিতি ও লক্ষ্য"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>আমাদের লক্ষ্য (বিস্তারিত পরিচিতি)</label>
                <textarea
                  rows={3}
                  value={localSettings?.about?.description || ""}
                  onChange={(e) =>
                    handleUpdate("about.description", e.target.value)
                  }
                  placeholder="প্রতিষ্ঠানের লক্ষ্য ও শিক্ষার মান সম্পর্কে লিখুন..."
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>আমাদের দৃষ্টিভঙ্গি</label>
                <textarea
                  rows={3}
                  value={localSettings?.about?.vision || ""}
                  onChange={(e) => handleUpdate("about.vision", e.target.value)}
                  placeholder="মাদ্রাসার ভবিষ্যৎ দৃষ্টিভঙ্গি লিখুন..."
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>পরিচিতি ভিডিও লিংক (YouTube - ঐচ্ছিক)</label>
                <input
                  type="url"
                  value={localSettings?.about?.introVideoUrl || ""}
                  onChange={(e) =>
                    handleUpdate("about.introVideoUrl", e.target.value)
                  }
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={inputClass}
                />
              </div>
            </div>

            {/* Highlights & Goals */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-extrabold text-slate-800">
                    মূল বৈশিষ্ট্য (পয়েন্টসমূহ)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdate("about.highlights", [
                        ...(localSettings?.about?.highlights || []),
                        "",
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#e8f5f0] text-[#1C7D5A] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    যুক্ত করুন
                  </button>
                </div>
                {(localSettings?.about?.highlights || []).map((item, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const next = [
                          ...(localSettings?.about?.highlights || []),
                        ];
                        next[idx] = e.target.value;
                        handleUpdate("about.highlights", next);
                      }}
                      placeholder="বৈশিষ্ট্য লিখুন"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdate(
                          "about.highlights",
                          (localSettings?.about?.highlights || []).filter(
                            (_, i) => i !== idx
                          )
                        )
                      }
                      className="p-2.5 rounded-[8px] bg-rose-50 text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-extrabold text-slate-800">
                    আমাদের গোলসমূহ
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdate("about.goals", [
                        ...(localSettings?.about?.goals || []),
                        "",
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#e8f5f0] text-[#1C7D5A] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    যুক্ত করুন
                  </button>
                </div>
                {(localSettings?.about?.goals || []).map((item, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const next = [...(localSettings?.about?.goals || [])];
                        next[idx] = e.target.value;
                        handleUpdate("about.goals", next);
                      }}
                      placeholder="গোল লিখুন"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdate(
                          "about.goals",
                          (localSettings?.about?.goals || []).filter(
                            (_, i) => i !== idx
                          )
                        )
                      }
                      className="p-2.5 rounded-[8px] bg-rose-50 text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------- TAB 4: AUTO-SYNCED DATA ---------- */}
        {activeTab === "autosync" && (
          <div className="space-y-7">
            <SectionHeader
              icon={Database}
              title="স্বয়ংক্রিয় তথ্য (ডাটাবেস থেকে সংযুক্ত)"
              subtitle="শ্রেণি ও পাঠ্যক্রম, শিক্ষকবৃন্দ এবং শিক্ষার্থীবৃন্দের তালিকা আপনার মাদ্রাসার আইডি ধরে স্বয়ংক্রিয়ভাবে ওয়েবসাইটে দেখানো হয়।"
              badge="ইনপুট লাগে না"
            />

            <AutoSyncBanner text="নিচের তালিকাগুলো সরাসরি আপনার মূল অ্যাডমিন প্যানেলের ডাটাবেস থেকে লোড হচ্ছে। এখানে নতুন করে কোনো তথ্য লিখতে হবে না; কেবল চাইলে প্রতিটি সেকশনের শিরোনাম ও ব্যাজ পরিবর্তন করতে পারবেন।" />

            {/* 4A. Classes / Curriculum */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#1C7D5A]" />
                  <h4 className="text-base font-extrabold text-slate-900">
                    শ্রেণি ও পাঠ্যক্রম ({toBnNumber(curriculumItems.length)}টি)
                  </h4>
                </div>
                <Link
                  to="/admin/academic/classes"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold"
                >
                  শ্রেণি ব্যবস্থাপনা
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>সেকশন ব্যাজ (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.curriculum?.badge || ""}
                    onChange={(e) =>
                      handleUpdate("curriculum.badge", e.target.value)
                    }
                    placeholder="ক্লাস পাঠ্যক্রম"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>সেকশন শিরোনাম (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.curriculum?.title || ""}
                    onChange={(e) =>
                      handleUpdate("curriculum.title", e.target.value)
                    }
                    placeholder="শ্রেণি ও পাঠ্যক্রম পরিচিতি"
                    className={inputClass}
                  />
                </div>
              </div>
              {curriculumItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {curriculumItems.map((cls) => (
                    <div
                      key={cls.id}
                      className="p-3.5 rounded-xl bg-[#f4f8f6] border border-slate-100 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#123628] truncate">
                          {cls.name}
                        </p>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                          বিষয়: {toBnNumber(cls.subjectCount || 0)}টি • শিক্ষার্থী:{" "}
                          {toBnNumber(cls.studentCount || 0)} জন
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#1C7D5A]/20 text-[#1C7D5A] text-[10px] font-bold shrink-0">
                        সিঙ্কড
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-sm text-slate-500">
                  এখনও কোনো শ্রেণি যুক্ত করা হয়নি।
                </div>
              )}
            </div>

            {/* 4B. Teachers */}
            <div className="space-y-4 pt-5 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#1C7D5A]" />
                  <h4 className="text-base font-extrabold text-slate-900">
                    আমাদের শিক্ষক ও স্টাফ ({toBnNumber(totalTeachersCount)} জন)
                  </h4>
                </div>
                <Link
                  to="/admin/employee/list"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold"
                >
                  শিক্ষক তালিকা দেখুন
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>সেকশন ব্যাজ (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.teachers?.badge || ""}
                    onChange={(e) =>
                      handleUpdate("teachers.badge", e.target.value)
                    }
                    placeholder="আমাদের শিক্ষক"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>সেকশন শিরোনাম (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.teachers?.title || ""}
                    onChange={(e) =>
                      handleUpdate("teachers.title", e.target.value)
                    }
                    placeholder="আমাদের সম্মানিত শিক্ষক বৃন্দ"
                    className={inputClass}
                  />
                </div>
              </div>
              {teacherItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {teacherItems.slice(0, 12).map((teacher, idx) => (
                    <div
                      key={teacher.id || idx}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3"
                    >
                      {teacher.image ? (
                        <img
                          src={teacher.image}
                          alt={teacher.name}
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${getAvatarTone(teacher.id || idx)}`}
                        >
                          {getStudentInitials(teacher.name)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {teacher.name}
                        </p>
                        <p className="text-xs font-semibold text-[#1C7D5A] truncate">
                          {teacher.role}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-sm text-slate-500">
                  এখনও কোনো শিক্ষক বা স্টাফ যুক্ত করা হয়নি।
                </div>
              )}
            </div>

            {/* 4C. Students */}
            <div className="space-y-4 pt-5 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#1C7D5A]" />
                  <h4 className="text-base font-extrabold text-slate-900">
                    আমাদের সম্মানিত শিক্ষার্থীবৃন্দ ({toBnNumber(totalStudentsCount)} জন)
                  </h4>
                </div>
                <Link
                  to="/admin/student/list"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold"
                >
                  শিক্ষার্থী তালিকা দেখুন
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>সেকশন ব্যাজ (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.students?.badge || ""}
                    onChange={(e) =>
                      handleUpdate("students.badge", e.target.value)
                    }
                    placeholder="আমাদের শিক্ষার্থী"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>সেকশন শিরোনাম (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={localSettings?.students?.title || ""}
                    onChange={(e) =>
                      handleUpdate("students.title", e.target.value)
                    }
                    placeholder="আমাদের শিক্ষার্থী বৃন্দ"
                    className={inputClass}
                  />
                </div>
              </div>
              {studentItems.length > 0 ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {studentItems.slice(0, 8).map((stu, idx) => (
                      <div
                        key={stu.id || idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3"
                      >
                        {stu.image ? (
                          <img
                            src={stu.image}
                            alt={stu.name}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${getAvatarTone(stu.id || idx)}`}
                          >
                            {getStudentInitials(stu.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {stu.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {stu.className || "শ্রেণি নেই"}
                            {stu.roll ? ` • রোল ${toBnNumber(stu.roll)}` : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {studentItems.length > 8 && (
                    <p className="text-xs text-slate-500 font-medium text-right">
                      ওয়েবসাইটে সর্বশেষ {toBnNumber(studentItems.length)} জন শিক্ষার্থী স্ক্রলিং কার্ডে প্রদর্শিত হয়।
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-sm text-slate-500">
                  এখনও কোনো শিক্ষার্থীর তথ্য যুক্ত করা হয়নি।
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------- TAB 5: PHOTO & VIDEO GALLERY ---------- */}
        {activeTab === "gallery" && (
          <div className="space-y-7">
            <SectionHeader
              icon={ImageIcon}
              title="আমাদের প্রতিষ্ঠানের ছবি ও ভিডিও গ্যালারি"
              subtitle="ক্যাম্পাস, অনুষ্ঠান ও শিক্ষাকার্যক্রমের ছবি এবং YouTube ভিডিও এখানে আপলোড ও পরিচালনা করুন।"
              badge="ম্যানুয়াল ইনপুট"
            />

            {/* Photo Gallery */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>ছবি গ্যালারি ব্যাজ</label>
                  <input
                    type="text"
                    value={localSettings?.gallery?.photoBadge || ""}
                    onChange={(e) =>
                      handleUpdate("gallery.photoBadge", e.target.value)
                    }
                    placeholder="ছবি গ্যালারি"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>ছবি গ্যালারি শিরোনাম</label>
                  <input
                    type="text"
                    value={localSettings?.gallery?.photoTitle || ""}
                    onChange={(e) =>
                      handleUpdate("gallery.photoTitle", e.target.value)
                    }
                    placeholder="আমাদের প্রতিষ্ঠানের ছবি গ্যালারি"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {(localSettings?.gallery?.photos || []).map((src, i) => (
                  <div
                    key={i}
                    className="relative aspect-[4/3] rounded-xl overflow-hidden group border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={src}
                      alt={`Gallery ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          const next = (
                            localSettings?.gallery?.photos || []
                          ).filter((_, idx) => idx !== i);
                          handleUpdate("gallery.photos", next);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        মুছুন
                      </button>
                    </div>
                  </div>
                ))}

                <label className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 flex flex-col items-center justify-center text-slate-500 hover:border-[#1C7D5A] hover:text-[#1C7D5A] hover:bg-[#e8f5f0]/40 transition-all cursor-pointer p-3 text-center">
                  {uploadingPhotos ? (
                    <Loader2 className="w-6 h-6 animate-spin mb-1.5 text-[#1C7D5A]" />
                  ) : (
                    <Plus className="w-6 h-6 mb-1.5" />
                  )}
                  <span className="text-xs font-bold">
                    {uploadingPhotos ? "প্রসেস হচ্ছে..." : "ছবি যুক্ত করুন"}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    একাধিক ছবি নির্বাচন করা যাবে
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingPhotos}
                    className="hidden"
                    onChange={(e) => {
                      handleMultipleGalleryUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <p className="text-xs text-slate-500">
                মোট ছবি: {toBnNumber((localSettings?.gallery?.photos || []).length)}টি • ছবিগুলো স্বয়ংক্রিয়ভাবে কম্প্রেস করে সংরক্ষিত হয়।
              </p>
            </div>

            {/* Video Gallery */}
            <div className="space-y-4 pt-6 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-[#1C7D5A]" />
                <h4 className="text-base font-extrabold text-slate-900">
                  ভিডিও গ্যালারি (YouTube)
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>ভিডিও গ্যালারি ব্যাজ</label>
                  <input
                    type="text"
                    value={localSettings?.gallery?.videoBadge || ""}
                    onChange={(e) =>
                      handleUpdate("gallery.videoBadge", e.target.value)
                    }
                    placeholder="ভিডিও গ্যালারি"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>ভিডিও গ্যালারি শিরোনাম</label>
                  <input
                    type="text"
                    value={localSettings?.gallery?.videoTitle || ""}
                    onChange={(e) =>
                      handleUpdate("gallery.videoTitle", e.target.value)
                    }
                    placeholder="আমাদের প্রতিষ্ঠানের ভিডিও গ্যালারি"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-col md:flex-row gap-2.5 p-4 rounded-xl bg-[#f4f8f6] border border-[#1C7D5A]/15">
                <input
                  type="text"
                  value={newVideoTitle}
                  onChange={(e) => setNewVideoTitle(e.target.value)}
                  placeholder="ভিডিওর শিরোনাম (যেমন: বার্ষিক মাহফিল ২০২৬)"
                  className="md:w-1/3 px-3.5 py-2 bg-white border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                />
                <input
                  type="text"
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  placeholder="YouTube ভিডিও লিংক (https://youtube.com/watch?v=...)"
                  className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                />
                <button
                  type="button"
                  onClick={handleAddVideo}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-bold cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  ভিডিও যুক্ত করুন
                </button>
              </div>

              {(localSettings?.gallery?.videos || []).length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(localSettings?.gallery?.videos || []).map((vid, idx) => (
                    <div
                      key={vid.youtubeId || idx}
                      className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs"
                    >
                      <div className="relative aspect-video bg-black">
                        <img
                          src={`https://i.ytimg.com/vi/${vid.youtubeId}/hqdefault.jpg`}
                          alt={vid.title || "Video"}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-[#123628]/90 text-white flex items-center justify-center">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <div className="p-3 flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {vid.title || "ভিডিও"}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(
                              "gallery.videos",
                              (localSettings?.gallery?.videos || []).filter(
                                (_, i) => i !== idx
                              )
                            )
                          }
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  এখনও কোনো YouTube ভিডিও যুক্ত করা হয়নি।
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------- TAB 6: FOOTER ---------- */}
        {activeTab === "footer" && (
          <div className="space-y-6">
            <SectionHeader
              icon={Type}
              title="ফুটার তথ্য ব্যবস্থাপনা"
              subtitle="ফুটারের ফোন, ইমেইল, ঠিকানা ও লোগো 'হেডার ও নেভবার' ট্যাবের তথ্য থেকে স্বয়ংক্রিয়ভাবে আসে; নিচে পরিচিতি ও কপিরাইট লেখা নির্ধারণ করুন।"
              badge="হেডার থেকে সংযুক্ত"
            />

            <AutoSyncBanner
              text="ফুটারে প্রদর্শিত লোগো, ফোন নম্বর, ইমেইল ও ঠিকানা পরিবর্তন করতে 'হেডার ও নেভবার' ট্যাবে যান।"
            />

            {/* Read-only synced contact snapshot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                <Building2 className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400">নাম</p>
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {footerPreviewName}
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400">ফোন</p>
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {footerPreviewPhone || "যুক্ত নেই"}
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400">ইমেইল</p>
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {footerPreviewEmail || "যুক্ত নেই"}
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400">ঠিকানা</p>
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {footerPreviewAddress || "যুক্ত নেই"}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className={labelClass}>ফুটার পরিচিতি লেখা</label>
                <textarea
                  rows={3}
                  value={localSettings?.footer?.aboutText || ""}
                  onChange={(e) =>
                    handleUpdate("footer.aboutText", e.target.value)
                  }
                  placeholder={`${footerPreviewName} — কুরআন ও সুন্নাহর আলোকে আধুনিক শিক্ষা ও নৈতিক চরিত্র গঠনের নির্ভরযোগ্য প্রতিষ্ঠান।`}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>কপিরাইট লেখা</label>
                <input
                  type="text"
                  value={localSettings?.footer?.copyright || ""}
                  onChange={(e) =>
                    handleUpdate("footer.copyright", e.target.value)
                  }
                  placeholder={`© ${new Date().getFullYear()} ${footerPreviewName}. সর্বস্বত্ব সংরক্ষিত।`}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Live Mini Footer Preview */}
            <div className="rounded-2xl bg-[#081812] text-white p-6 space-y-4 border border-[#1C7D5A]/30">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#F2B83B]">
                ফুটার প্রিভিউ
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2.5">
                  <div className="w-12 h-12 rounded-full bg-white p-1 flex items-center justify-center overflow-hidden">
                    <img
                      src={localSettings?.branding?.logo || "/portal/school.png"}
                      alt={footerPreviewName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {localSettings?.footer?.aboutText ||
                      `${footerPreviewName} — কুরআন ও সুন্নাহর আলোকে আধুনিক শিক্ষা ও নৈতিক চরিত্র গঠনের নির্ভরযোগ্য প্রতিষ্ঠান।`}
                  </p>
                </div>
                <div>
                  <h5 className="text-sm font-bold text-[#F2B83B] mb-2">
                    দ্রুত তথ্য
                  </h5>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {navbarCfg.showHome !== false && <li>হোম</li>}
                    {navbarCfg.showAbout !== false && <li>আমাদের সম্পর্কে</li>}
                    {navbarCfg.showAdmission !== false && <li>ভর্তি</li>}
                    {navbarCfg.showContact !== false && <li>যোগাযোগ</li>}
                  </ul>
                </div>
                <div>
                  <h5 className="text-sm font-bold text-[#F2B83B] mb-2">
                    যোগাযোগ করুন
                  </h5>
                  <div className="space-y-1 text-xs text-slate-300">
                    {footerPreviewPhone && <p>ফোন: {footerPreviewPhone}</p>}
                    {footerPreviewEmail && <p>ইমেইল: {footerPreviewEmail}</p>}
                    {footerPreviewAddress && (
                      <p>ঠিকানা: {footerPreviewAddress}</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="border-t border-white/10 pt-3 text-center text-[11px] text-slate-400">
                {localSettings?.footer?.copyright ||
                  `© ${new Date().getFullYear()} ${footerPreviewName}. সর্বস্বত্ব সংরক্ষিত।`}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Sticky-style Save Action Bar */}
        <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-2">
            {hasUnsavedChanges ? (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-amber-700 font-bold">
                  আপনার অসংরক্ষিত পরিবর্তন রয়েছে — সংরক্ষণ করুন বাটনে ক্লিক করুন।
                </span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>সব পরিবর্তন সংরক্ষিত আছে।</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            {portalPath && (
              <Link
                to={portalPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-sm font-bold transition-colors"
              >
                ওয়েবসাইট প্রিভিউ
                <ExternalLink className="w-4 h-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] disabled:opacity-60 text-white text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ করুন"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FrontendManager;
