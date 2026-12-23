import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  SquarePen,
  Trash2,
  X,
  LayoutGrid,
  Shapes,
  BookOpen,
  Users,
  Check,
  Loader2,
  GraduationCap,
  RefreshCw,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import { toast } from "react-hot-toast";
import axiosInstance from "../../../api/axiosInstance";
import { useAuth } from "../../../context/AuthContext";
import ExportMenu from "../../../components/ExportMenu";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { exportToCSV, printHtmlReport } from "../../../utils/reportExport";

const TAB_KEYS = ["classes", "sections", "types"];

const parseSectionsPreview = (raw) => {
  if (!raw) return [];
  const seen = new Set();
  return String(raw)
    .split(/[,،\n\r]+/)
    .map((s) => s.trim())
    .filter((s) => {
      if (!s) return false;
      const k = s.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
};

const ClassesSubjectsPage = () => {
  const { currentMadrasa } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = TAB_KEYS.includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "classes";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Single aggregated payload from MySQL backend (zero frontend joining)
  const [summary, setSummary] = useState({
    totalClasses: 0,
    activeClasses: 0,
    totalSections: 0,
    totalTemplates: 0,
    totalSubjects: 0,
    totalSubjectTypes: 0,
    totalStudents: 0,
  });
  const [classes, setClasses] = useState([]);
  const [sectionTemplates, setSectionTemplates] = useState([]);
  const [subjectTypes, setSubjectTypes] = useState([]);
  const [presetClasses, setPresetClasses] = useState([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Add/Edit Class Modal (matching uploaded design)
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({
    selectedPreset: "",
    customName: "",
    sectionsText: "",
    subjectsText: "",
    status: "active",
  });
  const [savingClass, setSavingClass] = useState(false);

  // Section Template Modal
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({
    name: "",
    class_ids: [],
    status: "active",
  });
  const [savingSection, setSavingSection] = useState(false);

  // Subject Type Modal
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState({
    name: "",
    code: "",
    status: "active",
  });
  const [savingType, setSavingType] = useState(false);

  // Shared Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind: 'class'|'section'|'type', item }
  const [deleting, setDeleting] = useState(false);

  const fetchOverview = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/academic/overview");
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setSummary(d.summary || {});
        setClasses(d.classes || []);
        setSectionTemplates(d.section_templates || []);
        setSubjectTypes(d.subject_types || []);
        setPresetClasses(d.preset_classes || []);
      }
    } catch (err) {
      console.error("Failed to load academic overview:", err);
      toast.error(err?.response?.data?.message || "একাডেমিক তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(false);
  }, [fetchOverview]);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (TAB_KEYS.includes(t) && t !== activeTab) {
      setActiveTab(t);
    }
  }, [searchParams, activeTab]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchTerm("");
    const next = new URLSearchParams(searchParams);
    if (tab === "classes") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  /* -------------------- Filtered Lists -------------------- */
  const filteredClasses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return classes.filter((cls) => {
      if (statusFilter !== "all" && cls.status !== statusFilter) return false;
      if (!q) return true;
      const inName = (cls.name || "").toLowerCase().includes(q);
      const inSec = (cls.section_names || []).some((s) => s.toLowerCase().includes(q));
      const inSub = (cls.subject_names || []).some((s) => s.toLowerCase().includes(q));
      return inName || inSec || inSub;
    });
  }, [classes, searchTerm, statusFilter]);

  const filteredSections = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sectionTemplates.filter((sec) => {
      if (statusFilter !== "all" && sec.status !== statusFilter) return false;
      if (!q) return true;
      const inName = (sec.name || "").toLowerCase().includes(q);
      const inCls = (sec.assigned_classes || []).some((c) =>
        (c.className || "").toLowerCase().includes(q)
      );
      return inName || inCls;
    });
  }, [sectionTemplates, searchTerm, statusFilter]);

  const filteredTypes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return subjectTypes.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (t.name || "").toLowerCase().includes(q) ||
        (t.code || "").toLowerCase().includes(q)
      );
    });
  }, [subjectTypes, searchTerm, statusFilter]);

  /* -------------------- Class Modal Handlers -------------------- */
  const openAddClassModal = () => {
    setEditingClass(null);
    setClassForm({
      selectedPreset: "",
      customName: "",
      sectionsText: "",
      subjectsText: "",
      status: "active",
    });
    setClassModalOpen(true);
  };

  const openEditClassModal = (cls) => {
    const isPreset = presetClasses.includes(cls.name);
    setEditingClass(cls);
    setClassForm({
      selectedPreset: isPreset ? cls.name : "",
      customName: isPreset ? "" : cls.name || "",
      sectionsText: (cls.section_names || []).join(", "),
      subjectsText: (cls.subject_names || []).join("\n"),
      status: cls.status || "active",
    });
    setClassModalOpen(true);
  };

  const handleToggleQuickSectionChip = (name) => {
    const current = parseSectionsPreview(classForm.sectionsText);
    const exists = current.some((s) => s.toLowerCase() === name.toLowerCase());
    const next = exists
      ? current.filter((s) => s.toLowerCase() !== name.toLowerCase())
      : [...current, name];
    setClassForm((prev) => ({ ...prev, sectionsText: next.join(", ") }));
  };

  const handleSaveClass = async (e) => {
    e?.preventDefault();
    const finalName = (classForm.customName.trim() || classForm.selectedPreset.trim());
    if (!finalName) {
      toast.error("ক্লাসের নাম নির্বাচন করুন অথবা কাস্টম নাম লিখুন");
      return;
    }

    const payload = {
      name: finalName,
      sections: classForm.sectionsText,
      subjects: classForm.subjectsText,
      status: classForm.status || "active",
    };

    setSavingClass(true);
    try {
      if (editingClass) {
        const res = await axiosInstance.put(`/v1/academic/classes/${editingClass.id}`, payload);
        if (res.data?.success) {
          toast.success(res.data.message || "ক্লাস সফলভাবে আপডেট করা হয়েছে!");
          setClassModalOpen(false);
          await fetchOverview(true);
        }
      } else {
        const res = await axiosInstance.post("/v1/academic/classes", payload);
        if (res.data?.success) {
          toast.success(res.data.message || "নতুন ক্লাস সফলভাবে যোগ করা হয়েছে!");
          setClassModalOpen(false);
          await fetchOverview(true);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ করা যায়নি");
    } finally {
      setSavingClass(false);
    }
  };

  /* -------------------- Section Template Handlers -------------------- */
  const openAddSectionModal = () => {
    setEditingSection(null);
    setSectionForm({ name: "", class_ids: [], status: "active" });
    setSectionModalOpen(true);
  };

  const openEditSectionModal = (tpl) => {
    setEditingSection(tpl);
    setSectionForm({
      name: tpl.name || "",
      class_ids: [...(tpl.class_ids || [])],
      status: tpl.status || "active",
    });
    setSectionModalOpen(true);
  };

  const toggleSectionClassId = (classId) => {
    setSectionForm((prev) => ({
      ...prev,
      class_ids: prev.class_ids.includes(classId)
        ? prev.class_ids.filter((id) => id !== classId)
        : [...prev.class_ids, classId],
    }));
  };

  const handleSaveSection = async (e) => {
    e?.preventDefault();
    const trimmed = sectionForm.name.trim();
    if (!trimmed) {
      toast.error("সেকশনের নাম লিখুন");
      return;
    }
    setSavingSection(true);
    try {
      const payload = {
        name: trimmed,
        class_ids: sectionForm.class_ids,
        status: sectionForm.status,
      };
      if (editingSection) {
        const res = await axiosInstance.put(
          `/v1/sections/templates/${editingSection.id}`,
          payload
        );
        if (res.data?.success) {
          toast.success("সেকশন আপডেট করা হয়েছে!");
          setSectionModalOpen(false);
          await fetchOverview(true);
        }
      } else {
        const res = await axiosInstance.post("/v1/sections/templates", payload);
        if (res.data?.success) {
          toast.success("নতুন সেকশন যোগ করা হয়েছে!");
          setSectionModalOpen(false);
          await fetchOverview(true);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সেকশন সংরক্ষণ করা যায়নি");
    } finally {
      setSavingSection(false);
    }
  };

  /* -------------------- Subject Type Handlers -------------------- */
  const openAddTypeModal = () => {
    setEditingType(null);
    setTypeForm({ name: "", code: "", status: "active" });
    setTypeModalOpen(true);
  };

  const openEditTypeModal = (t) => {
    setEditingType(t);
    setTypeForm({ name: t.name || "", code: t.code || "", status: t.status || "active" });
    setTypeModalOpen(true);
  };

  const handleSaveType = async (e) => {
    e?.preventDefault();
    if (!typeForm.name.trim() || !typeForm.code.trim()) {
      toast.error("ধরনের নাম ও কোড উভয়ই লিখুন");
      return;
    }
    setSavingType(true);
    try {
      const payload = {
        name: typeForm.name.trim(),
        code: typeForm.code.trim(),
        status: typeForm.status,
      };
      if (editingType) {
        const res = await axiosInstance.put(`/subject-types/v1/${editingType.id}`, payload);
        if (res.data?.success) {
          toast.success("বিষয়ের ধরন আপডেট করা হয়েছে!");
          setTypeModalOpen(false);
          await fetchOverview(true);
        }
      } else {
        const res = await axiosInstance.post("/subject-types/v1", payload);
        if (res.data?.success) {
          toast.success("নতুন বিষয়ের ধরন যোগ করা হয়েছে!");
          setTypeModalOpen(false);
          await fetchOverview(true);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "বিষয়ের ধরন সংরক্ষণ করা যায়নি");
    } finally {
      setSavingType(false);
    }
  };

  /* -------------------- Delete Handler -------------------- */
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      let url = "";
      if (deleteTarget.kind === "class") {
        url = `/v1/academic/classes/${deleteTarget.item.id}`;
      } else if (deleteTarget.kind === "section") {
        url = `/v1/sections/templates/${deleteTarget.item.id}`;
      } else {
        url = `/subject-types/v1/${deleteTarget.item.id}`;
      }
      const res = await axiosInstance.delete(url);
      if (res.data?.success) {
        toast.success(res.data.message || "সফলভাবে মুছে ফেলা হয়েছে!");
        setDeleteTarget(null);
        await fetchOverview(true);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  /* -------------------- Exports -------------------- */
  const handleExportPDF = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }
    printHtmlReport({
      title: "ক্লাস ও সাবজেক্ট তালিকা",
      subtitle: `মোট ক্লাস: ${toBnNumber(filteredClasses.length)} • মোট সেকশন: ${toBnNumber(summary.totalSections)} • মোট সাবজেক্ট: ${toBnNumber(summary.totalSubjects)}`,
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা সিস্টেম",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "মোট ক্লাস", value: toBnNumber(summary.totalClasses) },
        { label: "মোট সেকশন", value: toBnNumber(summary.totalSections) },
        { label: "মোট সাবজেক্ট", value: toBnNumber(summary.totalSubjects) },
        { label: "মোট শিক্ষার্থী", value: toBnNumber(summary.totalStudents) },
      ],
      columns: [
        { label: "ক্রমিক", align: "center" },
        { label: "ক্লাস", align: "left" },
        { label: "সেকশন", align: "center" },
        { label: "সাবজেক্টসমূহ", align: "left" },
        { label: "শিক্ষার্থী", align: "center" },
        { label: "অবস্থা", align: "center" },
      ],
      rows: filteredClasses.map((cls, i) => [
        toBnNumber(i + 1),
        cls.name,
        cls.section_names?.length ? cls.section_names.join(", ") : "—",
        cls.subject_names?.length ? cls.subject_names.join(", ") : "—",
        toBnNumber(cls.student_count),
        cls.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়",
      ]),
      signatureLabel: "অনুমোদিত স্বাক্ষর",
      orientation: "landscape",
    });
  };

  const handleExportExcel = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }
    const headers = ["ক্রমিক", "ক্লাসের নাম", "সেকশন", "সাবজেক্ট", "শিক্ষার্থী", "অবস্থা"];
    const borderThin = {
      top: { style: "thin", color: { rgb: "CBD5E1" } },
      bottom: { style: "thin", color: { rgb: "CBD5E1" } },
      left: { style: "thin", color: { rgb: "CBD5E1" } },
      right: { style: "thin", color: { rgb: "CBD5E1" } },
    };
    const headerStyle = {
      font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "1C7D5A" } },
      alignment: { horizontal: "center", vertical: "center" },
      border: borderThin,
    };
    const aoa = [
      [
        {
          v: `${currentMadrasa?.name || "মাদ্রাসা"} — ক্লাস ও সাবজেক্ট তালিকা`,
          s: {
            font: { bold: true, sz: 14, color: { rgb: "123628" } },
            fill: { fgColor: { rgb: "E8F5F0" } },
            alignment: { horizontal: "center", vertical: "center" },
          },
        },
      ],
      [],
      headers.map((h) => ({ v: h, s: headerStyle })),
      ...filteredClasses.map((cls, i) => [
        { v: i + 1, t: "n", s: { border: borderThin, alignment: { horizontal: "center" } } },
        { v: cls.name, s: { border: borderThin, font: { bold: true } } },
        { v: cls.section_names?.join(", ") || "—", s: { border: borderThin, alignment: { horizontal: "center" } } },
        { v: cls.subject_names?.join(", ") || "—", s: { border: borderThin } },
        { v: cls.student_count, t: "n", s: { border: borderThin, alignment: { horizontal: "center" } } },
        { v: cls.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়", s: { border: borderThin, alignment: { horizontal: "center" } } },
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];
    ws["!cols"] = [
      { wch: 8 },
      { wch: 22 },
      { wch: 18 },
      { wch: 44 },
      { wch: 12 },
      { wch: 12 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Classes");
    XLSX.writeFile(wb, `classes-subjects-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportCSV = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }
    const data = filteredClasses.map((cls, i) => ({
      ক্রমিক: i + 1,
      ক্লাস: cls.name,
      সেকশন: cls.section_names?.join(", ") || "—",
      সাবজেক্ট: cls.subject_names?.join(", ") || "—",
      শিক্ষার্থী: cls.student_count,
      অবস্থা: cls.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়",
    }));
    exportToCSV(data, `classes-subjects-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const kpiCards = [
    {
      label: "মোট ক্লাস",
      value: toBnNumber(summary.totalClasses),
      sub: `সক্রিয়: ${toBnNumber(summary.activeClasses)}`,
      icon: LayoutGrid,
      iconBg: "bg-[#eaf3ef]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      label: "মোট সেকশন",
      value: toBnNumber(summary.totalSections),
      sub: `টেমপ্লেট: ${toBnNumber(summary.totalTemplates)}`,
      icon: Shapes,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      label: "মোট সাবজেক্ট",
      value: toBnNumber(summary.totalSubjects),
      sub: `ধরন: ${toBnNumber(summary.totalSubjectTypes)}`,
      icon: BookOpen,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
    {
      label: "মোট শিক্ষার্থী",
      value: toBnNumber(summary.totalStudents),
      sub: "সক্রিয় ভর্তি",
      icon: Users,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },
  ];

  const primaryCta = () => {
    if (activeTab === "sections") {
      return { label: "নতুন সেকশন", onClick: openAddSectionModal };
    }
    if (activeTab === "types") {
      return { label: "নতুন ধরন", onClick: openAddTypeModal };
    }
    return { label: "নতুন ক্লাস", onClick: openAddClassModal };
  };

  const cta = primaryCta();
  const activeSectionsPreview = parseSectionsPreview(classForm.sectionsText);

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <section className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-10 h-60 w-60 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <GraduationCap className="w-3.5 h-3.5 text-emerald-200" />
              একাডেমিক ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              ক্লাস ও সাবজেক্ট
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              এক পেজ থেকেই ক্লাস, সেকশন, বিষয়ের ধরন ও সাবজেক্ট বণ্টন পরিচালনা করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => fetchOverview(true)}
              disabled={refreshing}
              title="রিফ্রেশ"
              className="px-3.5 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            {activeTab === "classes" && (
              <ExportMenu
                onExportPDF={handleExportPDF}
                onExportExcel={handleExportExcel}
                onExportCSV={handleExportCSV}
                buttonClassName="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all cursor-pointer"
              />
            )}

            <button
              type="button"
              onClick={cta.onClick}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {cta.label}
            </button>
          </div>
        </div>
      </section>

      {/* ================= 4 KPI STAT CARDS ================= */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-100 px-5 py-4 sm:py-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-[13px] font-bold text-slate-600">{card.label}</p>
                <div className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                  {loading ? "—" : card.value}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* ================= MAIN CARD (TABS + TABLE) ================= */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Segmented Tabs */}
          <div className="inline-flex items-center bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 self-start overflow-x-auto max-w-full">
            {[
              { id: "classes", label: "ক্লাস ও সাবজেক্ট", icon: LayoutGrid, count: classes.length },
              { id: "sections", label: "সেকশনসমূহ", icon: Shapes, count: sectionTemplates.length },
              { id: "types", label: "বিষয়ের ধরন", icon: BookOpen, count: subjectTypes.length },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${isActive
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                    }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isActive ? "bg-[#eaf4f0] text-[#1C7D5A]" : "bg-slate-200/70 text-slate-600"
                      }`}
                  >
                    {toBnNumber(tab.count)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  activeTab === "classes"
                    ? "ক্লাস, সেকশন বা সাবজেক্ট খুঁজুন..."
                    : activeTab === "sections"
                      ? "সেকশন বা ক্লাস খুঁজুন..."
                      : "ধরনের নাম বা কোড খুঁজুন..."
                }
                className="w-full pl-9 pr-8 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
            >
              <option value="all">সব অবস্থা</option>
              <option value="active">সক্রিয়</option>
              <option value="inactive">নিষ্ক্রিয়</option>
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            <p className="text-xs font-bold">তথ্য লোড হচ্ছে...</p>
          </div>
        ) : activeTab === "classes" ? (
          /* ================= TAB 1: CLASSES & SUBJECTS ================= */
          filteredClasses.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
                <LayoutGrid className="w-7 h-7" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-slate-800">কোনো ক্লাস পাওয়া যায়নি</p>
                <p className="text-xs font-medium text-slate-400 mt-1">
                  নতুন ক্লাস যোগ করলেই একই সাথে সেকশন ও সাবজেক্ট সেটআপ করতে পারবেন
                </p>
              </div>
              <button
                type="button"
                onClick={openAddClassModal}
                className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন ক্লাস যোগ করুন
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="bg-[#f4f8f6] text-slate-600">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-extrabold w-16">ক্রমিক</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">ক্লাস</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">সেকশন</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">সাবজেক্ট</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-28">শিক্ষার্থী</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-24">অবস্থা</th>
                    <th className="px-6 py-3.5 text-right text-xs font-extrabold w-28">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClasses.map((cls, idx) => (
                    <tr key={cls.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-3.5 text-sm font-bold text-slate-500">
                        {toBnNumber(idx + 1)}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-extrabold text-slate-900">{cls.name}</p>
                        {cls.classTeacherName && (
                          <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                            শ্রেণি শিক্ষক: {cls.classTeacherName}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {cls.sections?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {cls.sections.map((sec) => (
                              <span
                                key={sec.id}
                                className="px-2.5 py-0.5 rounded-full bg-[#eaf4f0] text-[#123628] border border-[#1C7D5A]/15 text-[11px] font-bold"
                              >
                                {sec.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 max-w-[340px]">
                        {cls.subjects?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {cls.subjects.map((sub) => (
                              <span
                                key={sub.id}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/70 text-[11px] font-bold"
                              >
                                {sub.name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditClassModal(cls)}
                            className="text-xs font-bold text-[#1C7D5A] hover:underline cursor-pointer"
                          >
                            + সাবজেক্ট যোগ করুন
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-extrabold">
                          {toBnNumber(cls.student_count)} জন
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center ${cls.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                            : "bg-rose-50 text-rose-700 border-rose-200/70"
                            }`}
                        >
                          {cls.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditClassModal(cls)}
                            title="সম্পাদনা"
                            className="p-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] transition-colors cursor-pointer"
                          >
                            <SquarePen className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: "class", item: cls })}
                            title="মুছে ফেলুন"
                            className="p-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === "sections" ? (
          /* ================= TAB 2: REUSABLE SECTIONS ================= */
          filteredSections.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
                <Shapes className="w-7 h-7" />
              </div>
              <p className="text-sm font-extrabold text-slate-800">কোনো সেকশন পাওয়া যায়নি</p>
              <button
                type="button"
                onClick={openAddSectionModal}
                className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন সেকশন যোগ করুন
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-[#f4f8f6] text-slate-600">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-extrabold w-16">ক্রমিক</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">সেকশন নাম</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">যুক্ত ক্লাসসমূহ</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-28">শিক্ষার্থী</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-24">অবস্থা</th>
                    <th className="px-6 py-3.5 text-right text-xs font-extrabold w-28">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSections.map((tpl, idx) => (
                    <tr key={tpl.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-3.5 text-sm font-bold text-slate-500">
                        {toBnNumber(idx + 1)}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-extrabold text-slate-900">
                        {tpl.name}
                      </td>
                      <td className="px-5 py-3.5">
                        {tpl.assigned_classes?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {tpl.assigned_classes.map((ac) => (
                              <span
                                key={ac.id}
                                className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold"
                              >
                                {ac.className}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">কোনো ক্লাসে যুক্ত নয়</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-extrabold text-slate-700">
                        {toBnNumber(tpl.student_count || 0)} জন
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center ${tpl.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                            : "bg-rose-50 text-rose-700 border-rose-200/70"
                            }`}
                        >
                          {tpl.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditSectionModal(tpl)}
                            className="p-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] transition-colors cursor-pointer"
                            title="সম্পাদনা"
                          >
                            <SquarePen className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: "section", item: tpl })}
                            className="p-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* ================= TAB 3: SUBJECT TYPES ================= */
          filteredTypes.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
                <BookOpen className="w-7 h-7" />
              </div>
              <p className="text-sm font-extrabold text-slate-800">কোনো বিষয়ের ধরন পাওয়া যায়নি</p>
              <button
                type="button"
                onClick={openAddTypeModal}
                className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন ধরন যোগ করুন
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px]">
                <thead className="bg-[#f4f8f6] text-slate-600">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-extrabold w-16">ক্রমিক</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">ধরনের নাম</th>
                    <th className="px-5 py-3.5 text-left text-xs font-extrabold">কোড</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-32">যুক্ত সাবজেক্ট</th>
                    <th className="px-4 py-3.5 text-center text-xs font-extrabold w-24">অবস্থা</th>
                    <th className="px-6 py-3.5 text-right text-xs font-extrabold w-28">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTypes.map((t, idx) => (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-3.5 text-sm font-bold text-slate-500">
                        {toBnNumber(idx + 1)}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-extrabold text-slate-900">
                        {t.name}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                          {t.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-extrabold text-slate-700">
                        {toBnNumber(t.subject_count || 0)} টি
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center ${t.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                            : "bg-rose-50 text-rose-700 border-rose-200/70"
                            }`}
                        >
                          {t.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditTypeModal(t)}
                            className="p-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] transition-colors cursor-pointer"
                            title="সম্পাদনা"
                          >
                            <SquarePen className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ kind: "type", item: t })}
                            className="p-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>

      {/* ================= MODAL: নতুন ক্লাস / সম্পাদনা (Matching User Screenshot) ================= */}
      {classModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
          onClick={() => !savingClass && setClassModalOpen(false)}
        >
          <div
            className="w-full max-w-[540px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-3 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">
                {editingClass ? "ক্লাস সম্পাদনা" : "নতুন ক্লাস"}
              </h2>
              <button
                type="button"
                onClick={() => !savingClass && setClassModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="px-6 pb-6 pt-2 space-y-4">
              {/* ক্লাসের নাম */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-800">ক্লাসের নাম</label>
                <select
                  value={classForm.selectedPreset}
                  onChange={(e) =>
                    setClassForm((prev) => ({
                      ...prev,
                      selectedPreset: e.target.value,
                      customName: "",
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all"
                >
                  <option value="">ক্লাস নির্বাচন</option>
                  {presetClasses.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={classForm.customName}
                  onChange={(e) =>
                    setClassForm((prev) => ({
                      ...prev,
                      customName: e.target.value,
                      selectedPreset: e.target.value.trim() ? "" : prev.selectedPreset,
                    }))
                  }
                  placeholder="অথবা কাস্টম নাম লিখুন"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all"
                />
              </div>

              {/* সেকশন */}
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">সেকশন</label>
                <input
                  type="text"
                  value={classForm.sectionsText}
                  onChange={(e) =>
                    setClassForm((prev) => ({ ...prev, sectionsText: e.target.value }))
                  }
                  placeholder="ক"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all"
                />
                {sectionTemplates.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-400">দ্রুত নির্বাচন:</span>
                    {sectionTemplates.slice(0, 10).map((tpl) => {
                      const active = activeSectionsPreview.some(
                        (s) => s.toLowerCase() === tpl.name.toLowerCase()
                      );
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleToggleQuickSectionChip(tpl.name)}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer ${active
                            ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-[#eaf4f0] hover:text-[#123628]"
                            }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {tpl.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* এই ক্লাসের সাবজেক্ট */}
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">
                  এই ক্লাসের সাবজেক্ট (প্রতি লাইনে একটি বা কমা দিয়ে)
                </label>
                <textarea
                  rows={5}
                  value={classForm.subjectsText}
                  onChange={(e) =>
                    setClassForm((prev) => ({ ...prev, subjectsText: e.target.value }))
                  }
                  placeholder={"বাংলা\nগণিত\nEnglish\nআরবি"}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 transition-all resize-y"
                />
                <p className="text-xs font-medium text-slate-500">
                  এখানে লেখা সাবজেক্টগুলোই পরীক্ষা, মার্কস ও রুটিনে এই ক্লাসের জন্য দেখাবে।
                </p>
              </div>

              {/* Status selector only when editing to keep Add modal ultra clean */}
              {editingClass && (
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-slate-800">অবস্থা</label>
                  <select
                    value={classForm.status}
                    onChange={(e) =>
                      setClassForm((prev) => ({ ...prev, status: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="active">সক্রিয়</option>
                    <option value="inactive">নিষ্ক্রিয়</option>
                  </select>
                </div>
              )}

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingClass}
                  onClick={() => setClassModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="px-6 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
                >
                  {savingClass && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: SECTION TEMPLATE ================= */}
      {sectionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !savingSection && setSectionModalOpen(false)}
        >
          <div
            className="w-full max-w-[480px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingSection ? "সেকশন সম্পাদনা" : "নতুন সেকশন"}
              </h2>
              <button
                type="button"
                onClick={() => !savingSection && setSectionModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSection} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">সেকশনের নাম</label>
                <input
                  type="text"
                  value={sectionForm.name}
                  onChange={(e) => setSectionForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="যেমন: ক, খ, বালক, বালিকা"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              {classes.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-sm font-bold text-slate-800">
                    কোন কোন ক্লাসে যুক্ত করবেন (ঐচ্ছিক)
                  </label>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2.5 rounded-[8px] bg-slate-50 border border-slate-200">
                    {classes.map((cls) => {
                      const checked = sectionForm.class_ids.includes(cls.id);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => toggleSectionClassId(cls.id)}
                          className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${checked
                            ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                            : "bg-white text-slate-700 border-slate-200 hover:border-[#1C7D5A]/40"
                            }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                          {cls.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">অবস্থা</label>
                <select
                  value={sectionForm.status}
                  onChange={(e) => setSectionForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="active">সক্রিয়</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingSection}
                  onClick={() => setSectionModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingSection}
                  className="px-6 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {savingSection && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: SUBJECT TYPE ================= */}
      {typeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !savingType && setTypeModalOpen(false)}
        >
          <div
            className="w-full max-w-[460px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingType ? "বিষয়ের ধরন সম্পাদনা" : "নতুন বিষয়ের ধরন"}
              </h2>
              <button
                type="button"
                onClick={() => !savingType && setTypeModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveType} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">ধরনের নাম</label>
                <input
                  type="text"
                  value={typeForm.name}
                  onChange={(e) => setTypeForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="যেমন: আবশ্যিক, ঐচ্ছিক, কিতাব"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">কোড</label>
                <input
                  type="text"
                  value={typeForm.code}
                  onChange={(e) => setTypeForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="যেমন: COMP, OPT, ARAB"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-slate-800">অবস্থা</label>
                <select
                  value={typeForm.status}
                  onChange={(e) => setTypeForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="active">সক্রিয়</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingType}
                  onClick={() => setTypeModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingType}
                  className="px-6 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {savingType && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: DELETE CONFIRM ================= */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[420px] bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">নিশ্চিত করুন</h3>
                <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed">
                  আপনি কি <span className="font-extrabold text-slate-800">"{deleteTarget.item?.name}"</span>{" "}
                  {deleteTarget.kind === "class"
                    ? "ক্লাসটি"
                    : deleteTarget.kind === "section"
                      ? "সেকশনটি"
                      : "বিষয়ের ধরনটি"}{" "}
                  মুছে ফেলতে চান?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassesSubjectsPage;
