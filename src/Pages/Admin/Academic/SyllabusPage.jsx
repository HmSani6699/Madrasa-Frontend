import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus,
  Search,
  Trash2,
  SquarePen,
  Eye,
  Download,
  ClipboardList,
  BookOpen,
  LayoutGrid,
  CheckCircle2,
  X,
  Loader2,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../../api/axiosInstance";
import RichTextEditor from "../../../components/RichTextEditor";
import { toBnNumber } from "../../../utils/admissionHelpers";
import {
  resolveHtmlMediaUrls,
  stripHtmlMediaOrigins,
} from "../../../utils/imageUpload";
import {
  buildPrintBrandingHeaderHtml,
  PRINT_BRANDING_CSS,
  printDocumentWithWait,
  escapeHtml,
} from "../../../utils/reportExport";

const SyllabusPage = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    coveredClasses: 0,
    totalSubjects: 0,
  });
  const [classes, setClasses] = useState([]);
  const [subjectsByClass, setSubjectsByClass] = useState({});
  const [allSubjects, setAllSubjects] = useState([]);
  const [syllabuses, setSyllabuses] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({
    class_id: "",
    subject_id: "",
    description: "",
    status: "active",
  });
  const [saving, setSaving] = useState(false);

  const [viewTarget, setViewTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/academic/syllabus/bootstrap");
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setSummary(d.summary || {});
        setClasses(d.classes || []);
        setSubjectsByClass(d.subjects_by_class || {});
        setAllSubjects(d.all_subjects || []);
        setSyllabuses(d.syllabuses || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সিলেবাস তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap(false);
  }, [fetchBootstrap]);

  // Subject dropdown options filtered by chosen class (fallback to all)
  const formSubjects = useMemo(() => {
    if (!formData.class_id) return allSubjects;
    const assigned = subjectsByClass[String(formData.class_id)] || [];
    return assigned.length > 0 ? assigned : allSubjects;
  }, [formData.class_id, subjectsByClass, allSubjects]);

  const filterSubjects = useMemo(() => {
    if (!filterClassId) return allSubjects;
    const assigned = subjectsByClass[String(filterClassId)] || [];
    return assigned.length > 0 ? assigned : allSubjects;
  }, [filterClassId, subjectsByClass, allSubjects]);

  const filteredSyllabuses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return syllabuses.filter((s) => {
      if (filterClassId && String(s.class_id) !== String(filterClassId)) return false;
      if (filterSubjectId && String(s.subject_id) !== String(filterSubjectId)) return false;
      if (!q) return true;
      return (
        (s.class_name || "").toLowerCase().includes(q) ||
        (s.subject_name || "").toLowerCase().includes(q) ||
        (s.preview_text || "").toLowerCase().includes(q)
      );
    });
  }, [syllabuses, searchTerm, filterClassId, filterSubjectId]);

  const openAddModal = () => {
    setEditing(null);
    setFormData({
      class_id: classes[0] ? String(classes[0].id) : "",
      subject_id: "",
      description: "",
      status: "active",
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setFormData({
      class_id: String(item.class_id || ""),
      subject_id: String(item.subject_id || ""),
      description: resolveHtmlMediaUrls(item.description || ""),
      status: item.status || "active",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!formData.class_id || !formData.subject_id) {
      toast.error("ক্লাস ও বিষয় উভয়ই নির্বাচন করুন");
      return;
    }
    const payload = {
      ...formData,
      description: stripHtmlMediaOrigins(formData.description || ""),
    };
    setSaving(true);
    try {
      if (editing) {
        const res = await axiosInstance.put(`/v1/syllabuses/${editing.id}`, payload);
        if (res.data?.success) {
          toast.success("সিলেবাস সফলভাবে আপডেট করা হয়েছে!");
          setModalOpen(false);
          await fetchBootstrap(true);
        }
      } else {
        const res = await axiosInstance.post("/v1/syllabuses", payload);
        if (res.data?.success) {
          toast.success("নতুন সিলেবাস যোগ করা হয়েছে!");
          setModalOpen(false);
          await fetchBootstrap(true);
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সিলেবাস সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await axiosInstance.delete(`/v1/syllabuses/${deleteTarget.id}`);
      if (res.data?.success) {
        toast.success("সিলেবাস মুছে ফেলা হয়েছে!");
        setDeleteTarget(null);
        await fetchBootstrap(true);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  const handlePrintSyllabus = (item) => {
    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>সিলেবাস — ${escapeHtml(item.class_name)} — ${escapeHtml(item.subject_name)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: 'Baloo Da 2', 'Hind Siliguri', sans-serif; line-height: 1.8; color: #1e293b; margin: 0; }
    ${PRINT_BRANDING_CSS}
    .meta { display: flex; justify-content: center; gap: 28px; font-size: 15px; font-weight: 700; color: #475569; margin: 16px 0 24px; }
    .meta span { color: #1C7D5A; }
    .content { font-size: 14px; }
    .content img { max-width: 100%; border-radius: 8px; }
  </style>
</head>
<body>
  ${buildPrintBrandingHeaderHtml({ title: "ক্লাস সিলেবাস" })}
  <div class="meta">
    <div>ক্লাস: <span>${escapeHtml(item.class_name)}</span></div>
    <div>বিষয়: <span>${escapeHtml(item.subject_name)}</span></div>
  </div>
  <div class="content">${resolveHtmlMediaUrls(item.description || "") || "<p>কোনো বিবরণ নেই</p>"}</div>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা আছে, অনুগ্রহ করে Allow করুন");
      return;
    }
    printDocumentWithWait(win, html);
  };

  const kpiCards = [
    {
      label: "মোট সিলেবাস",
      value: toBnNumber(summary.total),
      sub: "মোট এন্ট্রি",
      icon: ClipboardList,
      iconBg: "bg-[#eaf3ef]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      label: "সক্রিয় সিলেবাস",
      value: toBnNumber(summary.active),
      sub: "চলমান",
      icon: CheckCircle2,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      label: "ক্লাস কভারেজ",
      value: toBnNumber(summary.coveredClasses),
      sub: `মোট ক্লাস: ${toBnNumber(classes.length)}`,
      icon: LayoutGrid,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
    {
      label: "মোট বিষয়",
      value: toBnNumber(summary.totalSubjects),
      sub: "সক্রিয় তালিকা",
      icon: BookOpen,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },
  ];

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
              <ClipboardList className="w-3.5 h-3.5 text-emerald-200" />
              একাডেমিক কারিকুলাম
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              ক্লাস সিলেবাস
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              ক্লাস ও বিষয় ভিত্তিক পাঠ্যক্রম তৈরি, সংরক্ষণ ও প্রিন্ট করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => fetchBootstrap(true)}
              disabled={refreshing}
              className="px-3.5 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center cursor-pointer"
              title="রিফ্রেশ"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              সিলেবাস যোগ করুন
            </button>
          </div>
        </div>
      </section>

      {/* ================= KPI CARDS ================= */}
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

      {/* ================= MAIN CARD ================= */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ক্লাস বা বিষয় খুঁজুন..."
              className="w-full pl-9 pr-8 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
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

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={filterClassId}
              onChange={(e) => {
                setFilterClassId(e.target.value);
                setFilterSubjectId("");
              }}
              className="px-3.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
            >
              <option value="">সব ক্লাস</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="px-3.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
            >
              <option value="">সব বিষয়</option>
              {filterSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            <p className="text-xs font-bold">সিলেবাস লোড হচ্ছে...</p>
          </div>
        ) : filteredSyllabuses.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <ClipboardList className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-800">কোনো সিলেবাস পাওয়া যায়নি</p>
              <p className="text-xs font-medium text-slate-400 mt-1">
                নতুন সিলেবাস যোগ করে ক্লাস ভিত্তিক পাঠ্যক্রম যুক্ত করুন
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              সিলেবাস যোগ করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-[#f4f8f6] text-slate-600">
                <tr>
                  <th className="px-6 py-3.5 text-left text-xs font-extrabold w-16">ক্রমিক</th>
                  <th className="px-5 py-3.5 text-left text-xs font-extrabold">ক্লাস</th>
                  <th className="px-5 py-3.5 text-left text-xs font-extrabold">বিষয়</th>
                  <th className="px-5 py-3.5 text-left text-xs font-extrabold">বিবরণ ও ছবি</th>
                  <th className="px-4 py-3.5 text-center text-xs font-extrabold w-28">অবস্থা</th>
                  <th className="px-6 py-3.5 text-right text-xs font-extrabold w-40">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSyllabuses.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-3.5 text-sm font-bold text-slate-500">
                      {toBnNumber(idx + 1)}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-extrabold text-slate-900">
                      {item.class_name}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                        {item.subject_name}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 max-w-[280px]">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-medium text-slate-600 truncate">
                          {item.preview_text || (item.image_count > 0 ? "ছবি যুক্ত সিলেবাস" : "কোনো বিবরণ নেই")}
                        </p>
                        {item.image_count > 0 && (
                          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#1C7D5A] border border-emerald-200/70 text-[10px] font-extrabold">
                            <ImageIcon className="w-3 h-3" />
                            {toBnNumber(item.image_count)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center ${item.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                            : "bg-rose-50 text-rose-700 border-rose-200/70"
                          }`}
                      >
                        {item.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewTarget(item)}
                          title="দেখুন"
                          className="p-2 rounded-[8px] bg-blue-50 hover:bg-blue-100 text-blue-600 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintSyllabus(item)}
                          title="প্রিন্ট / ডাউনলোড"
                          className="p-2 rounded-[8px] bg-[#fef6e4] hover:bg-amber-100 text-amber-700 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          title="সম্পাদনা"
                          className="p-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] cursor-pointer"
                        >
                          <SquarePen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          title="মুছুন"
                          className="p-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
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
        )}
      </section>

      {/* ================= MODAL: ADD / EDIT SYLLABUS ================= */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            className="w-full max-w-[760px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editing ? "সিলেবাস সম্পাদনা" : "নতুন সিলেবাস যোগ করুন"}
              </h2>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">ক্লাস</label>
                  <select
                    value={formData.class_id}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, class_id: e.target.value, subject_id: "" }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="">ক্লাস নির্বাচন</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">বিষয়</label>
                  <select
                    value={formData.subject_id}
                    onChange={(e) => setFormData((p) => ({ ...p, subject_id: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="">বিষয় নির্বাচন</option>
                    {formSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">অবস্থা</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="active">সক্রিয়</option>
                    <option value="inactive">নিষ্ক্রিয়</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">সিলেবাসের বিবরণ</label>
                <RichTextEditor
                  value={formData.description}
                  onChange={(val) => setFormData((p) => ({ ...p, description: val }))}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: VIEW SYLLABUS ================= */}
      {viewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => setViewTarget(null)}
        >
          <div
            className="w-full max-w-[700px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{viewTarget.class_name}</h2>
                <p className="text-xs font-bold text-[#1C7D5A]">{viewTarget.subject_name}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrintSyllabus(viewTarget)}
                  className="px-3.5 py-1.5 rounded-[8px] bg-[#eaf4f0] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  প্রিন্ট
                </button>
                <button
                  type="button"
                  onClick={() => setViewTarget(null)}
                  className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div
              className="p-6 overflow-y-auto prose max-w-none text-sm text-slate-700"
              dangerouslySetInnerHTML={{
                __html: resolveHtmlMediaUrls(viewTarget.description || "") || "<p>কোনো বিবরণ যোগ করা হয়নি</p>",
              }}
            />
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
            className="w-full max-w-[400px] bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">নিশ্চিত করুন</h3>
                <p className="text-xs font-medium text-slate-500 mt-1">
                  "{deleteTarget.class_name} — {deleteTarget.subject_name}" সিলেবাসটি মুছে ফেলতে চান?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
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
                onClick={handleDelete}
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

export default SyllabusPage;
