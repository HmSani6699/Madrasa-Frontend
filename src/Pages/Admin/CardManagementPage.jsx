import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CreditCard,
  Users,
  Briefcase,
  FileText,
  Palette,
  RefreshCw,
  GraduationCap,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { usePortalSettings } from "../../context/PortalSettingsContext";
import printStudioService from "../../services/printStudioService";
import { getMadrasaBranding } from "../../components/PrintStudio/printPresets";
import { toBnNumber } from "../../utils/admissionHelpers";
import IdCardStudioPanel from "../../components/CardStudio/IdCardStudioPanel";
import AdmitCardStudioPanel from "../../components/CardStudio/AdmitCardStudioPanel";
import CardTemplatesPanel from "../../components/CardStudio/CardTemplatesPanel";

const TABS = [
  { key: "student", label: "শিক্ষার্থী আইডি", icon: Users },
  { key: "staff", label: "শিক্ষক ও কর্মী", icon: Briefcase },
  { key: "admit", label: "প্রবেশপত্র", icon: FileText },
  { key: "templates", label: "টেমপ্লেট স্টুডিও", icon: Palette },
];

/**
 * Unified Card Management Studio
 * Consolidates 5 legacy sidebar sub-menus into 1 clean page with 4 focused tabs,
 * backed by indexed, tenant-scoped, paginated MySQL APIs.
 */
const CardManagementPage = ({ defaultTab = "student" }) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const madrasa = useMemo(() => getMadrasaBranding(currentMadrasa, settings), [currentMadrasa, settings]);

  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get("tab") || defaultTab;
  const activeTab = TABS.some((t) => t.key === tabFromUrl) ? tabFromUrl : "student";

  const studentIdParam = searchParams.get("studentId") || "";
  const staffIdParam = searchParams.get("staffId") || "";
  const tplFilterParam = searchParams.get("tplFilter") || "all";

  const [summary, setSummary] = useState({
    activeStudents: 0,
    activeStaff: 0,
    idCardTemplates: 0,
    admitCardTemplates: 0,
    activeExams: 0,
  });
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [exams, setExams] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadBootstrap = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const res = await printStudioService.getCardBootstrap();
      if (res?.success && res.data) {
        setSummary(res.data.summary || {});
        setClasses(res.data.classes || []);
        setSections(res.data.sections || []);
        setDepartments(res.data.departments || []);
        setDesignations(res.data.designations || []);
        setExams(res.data.exams || []);
      }
    } catch (err) {
      console.error("Card bootstrap error:", err);
      toast.error("কার্ড ব্যবস্থাপনার তথ্য লোড করা যায়নি");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const switchTab = (nextKey) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", nextKey);
    next.delete("studentId");
    next.delete("staffId");
    if (nextKey !== "templates") next.delete("tplFilter");
    setSearchParams(next, { replace: true });
  };

  const clearDeepLink = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    if (next.has("studentId") || next.has("staffId")) {
      next.delete("studentId");
      next.delete("staffId");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const totalTemplates = (summary.idCardTemplates || 0) + (summary.admitCardTemplates || 0);

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-6 sm:px-8 sm:py-7 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <CreditCard className="w-3.5 h-3.5 text-[#F2B83B]" />
              প্রিন্ট ও পরিচয়পত্র
            </span>
            <h1 className="text-2xl sm:text-[30px] font-extrabold text-white tracking-tight leading-tight">
              কার্ড ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              শিক্ষার্থী ও কর্মীদের আইডি কার্ড, পরীক্ষার প্রবেশপত্র, সিট স্টিকার ও ডিজাইন টেমপ্লেট এক জায়গা থেকে তৈরি ও প্রিন্ট করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadBootstrap(true)}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => switchTab("templates")}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4" />
              টেমপ্লেট ডিজাইন
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "সক্রিয় শিক্ষার্থী",
            value: summary.activeStudents,
            icon: Users,
            bg: "bg-[#e7f8ef]",
            color: "text-[#16a34a]",
          },
          {
            label: "শিক্ষক ও কর্মী",
            value: summary.activeStaff,
            icon: Briefcase,
            bg: "bg-[#fef6e4]",
            color: "text-[#d97706]",
          },
          {
            label: "সংরক্ষিত টেমপ্লেট",
            value: totalTemplates,
            icon: Palette,
            bg: "bg-[#eaf4f0]",
            color: "text-[#1C7D5A]",
          },
          {
            label: "পরীক্ষা তালিকা",
            value: summary.activeExams,
            icon: GraduationCap,
            bg: "bg-blue-50",
            color: "text-blue-600",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">{kpi.label}</span>
              <span className={`w-9 h-9 rounded-xl ${kpi.bg} ${kpi.color} flex items-center justify-center`}>
                <kpi.icon className="w-4 h-4" />
              </span>
            </div>
            <div>
              <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                {toBnNumber(kpi.value || 0)}
              </p>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ================= SEGMENTED TAB BAR ================= */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#f1f4f2] p-1.5 rounded-2xl border border-slate-200/70 w-fit max-w-full">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${active
                  ? "bg-white text-[#123628] shadow-xs"
                  : "text-slate-600 hover:text-[#123628]"
                }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-[#1C7D5A]" : "text-slate-400"}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================= ACTIVE TAB PANEL (LAZY MOUNTED) ================= */}
      {activeTab === "student" && (
        <IdCardStudioPanel
          key="student"
          mode="student"
          madrasa={madrasa}
          classes={classes}
          sections={sections}
          deepLinkId={studentIdParam}
          onDeepLinkHandled={clearDeepLink}
        />
      )}

      {activeTab === "staff" && (
        <IdCardStudioPanel
          key="staff"
          mode="staff"
          madrasa={madrasa}
          departments={departments}
          designations={designations}
          deepLinkId={staffIdParam}
          onDeepLinkHandled={clearDeepLink}
        />
      )}

      {activeTab === "admit" && (
        <AdmitCardStudioPanel
          madrasa={madrasa}
          exams={exams}
          classes={classes}
          sections={sections}
        />
      )}

      {activeTab === "templates" && (
        <CardTemplatesPanel
          madrasa={madrasa}
          initialFilter={tplFilterParam}
          onTemplatesChanged={() => loadBootstrap(true)}
        />
      )}
    </div>
  );
};

export default CardManagementPage;
