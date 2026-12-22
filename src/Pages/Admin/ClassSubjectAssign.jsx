import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Search,
  X,
  SquarePen,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import SelectInputField from "../../components/SelectInputField";
import ExportMenu from "../../components/ExportMenu";
import { useAuth } from "../../context/AuthContext";
import { exportToCSV, printHtmlReport } from "../../utils/reportExport";
import { toBanglaDigits } from "../../components/PrintStudio/printPresets";

const ClassSubjectAssign = () => {
  const { currentMadrasa } = useAuth();
  const [classFilter, setClassFilter] = useState("");

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("add"); // "add" | "edit"
  const [editingGroup, setEditingGroup] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { group, subject? }

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [subjectTypes, setSubjectTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form States for Assignment
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState([]); // array of subject codes

  const fetchInitialData = async () => {
    try {
      const [classesRes, sectionsRes, subjectTypesRes] = await Promise.all([
        axiosInstance.get("/v1/classes"),
        axiosInstance.get("/v1/sections"),
        axiosInstance.get("/subject-types/v1"),
      ]);
      if (classesRes.data.success) setClasses(classesRes.data.data || []);
      if (sectionsRes.data.success) setSections(sectionsRes.data.data || []);
      if (subjectTypesRes.data.success) setSubjectTypes(subjectTypesRes.data.data || []);
    } catch (err) {
      console.error("Error fetching initial data:", err);
      toast.error("ক্লাস, সেকশন বা বিষয়ের তথ্য লোড করতে সমস্যা হয়েছে");
    }
  };

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get("/v1/subjects/assignments");
      if (response.data.success) {
        setAssignments(response.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching assignments:", err);
      toast.error("নির্ধারিত বিষয়সমূহ লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
    fetchAssignments();
  }, []);

  const filteredData = useMemo(() => {
    if (!classFilter) return assignments;
    return assignments.filter(
      (g) => String(g.class_id ?? "") === String(classFilter)
    );
  }, [assignments, classFilter]);

  // All selectable subjects (subject_types + any assigned subjects missing from subject_types)
  const modalSubjectOptions = useMemo(() => {
    const byCode = new Map();
    subjectTypes.forEach((st) => {
      const code = String(st.code || "").trim();
      if (!code) return;
      byCode.set(code, { code, name: st.name });
    });
    if (editingGroup && Array.isArray(editingGroup.subjects)) {
      editingGroup.subjects.forEach((s) => {
        const code = String(s.code || "").trim();
        if (!code || byCode.has(code)) return;
        byCode.set(code, { code, name: s.name });
      });
    }
    return Array.from(byCode.values());
  }, [subjectTypes, editingGroup]);

  const filteredModalSections = useMemo(() => {
    if (!selectedClassId) return [];
    const targetClassId = String(selectedClassId);
    return sections.filter((s) => {
      const secClassId =
        s.class_id?._id ?? s.class_id?.id ?? s.class_id ?? s.classId?._id ?? s.classId;
      return secClassId != null && String(secClassId) === targetClassId;
    });
  }, [sections, selectedClassId]);

  const getCodesForTarget = (classId, sectionId) => {
    if (!classId) return [];
    const targetClassId = String(classId);
    const targetSectionId = sectionId ? String(sectionId) : "";
    const match = assignments.find((a) => {
      if (targetSectionId) {
        return (
          a.scope === "section" &&
          String(a.class_id) === targetClassId &&
          String(a.section_id) === targetSectionId
        );
      }
      return a.scope === "class" && String(a.class_id) === targetClassId;
    });
    return match ? (match.subjects || []).map((s) => s.code) : [];
  };

  // Handlers
  const openAddModal = () => {
    setModalType("add");
    setEditingGroup(null);
    setSelectedClassId("");
    setSelectedSectionId("");
    setSelectedSubjects([]);
    setIsModalOpen(true);
  };

  const openEditModal = (group) => {
    setModalType("edit");
    setEditingGroup(group);
    setSelectedClassId(group.class_id != null ? String(group.class_id) : "");
    setSelectedSectionId(group.section_id != null ? String(group.section_id) : "");
    setSelectedSubjects((group.subjects || []).map((s) => s.code));
    setIsModalOpen(true);
  };

  const handleClassChange = (val) => {
    setSelectedClassId(val);
    setSelectedSectionId("");
    if (modalType === "add") {
      setSelectedSubjects(getCodesForTarget(val, ""));
    }
  };

  const handleSectionChange = (val) => {
    setSelectedSectionId(val);
    if (modalType === "add") {
      setSelectedSubjects(getCodesForTarget(selectedClassId, val));
    }
  };

  const handleSubjectToggle = (code) => {
    setSelectedSubjects((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleToggleAllSubjects = () => {
    if (selectedSubjects.length === modalSubjectOptions.length) {
      setSelectedSubjects([]);
    } else {
      setSelectedSubjects(modalSubjectOptions.map((o) => o.code));
    }
  };

  const handleSave = async () => {
    if (!selectedClassId) {
      toast.error("দয়া করে একটি ক্লাস নির্বাচন করুন");
      return;
    }

    const optionMap = new Map(modalSubjectOptions.map((o) => [o.code, o]));
    const subjectsPayload = selectedSubjects
      .map((code) => optionMap.get(code))
      .filter(Boolean)
      .map((o) => ({ name: o.name, code: o.code }));

    if (modalType === "add" && subjectsPayload.length === 0) {
      toast.error("অন্তত একটি বিষয় নির্বাচন করুন");
      return;
    }

    setSubmitting(true);
    try {
      if (modalType === "edit" && editingGroup) {
        const res = await axiosInstance.put("/v1/subjects/assignments", {
          previous_class_id: editingGroup.class_id,
          previous_section_id: editingGroup.section_id || null,
          class_id: Number(selectedClassId),
          section_id: selectedSectionId ? Number(selectedSectionId) : null,
          subjects: subjectsPayload,
        });
        if (res.data.success) {
          toast.success(
            subjectsPayload.length > 0
              ? "বিষয় বণ্টন সফলভাবে আপডেট করা হয়েছে!"
              : "এই ক্লাস/সেকশনের সব বিষয় সরানো হয়েছে!"
          );
          await fetchAssignments();
          setIsModalOpen(false);
          setEditingGroup(null);
        }
      } else {
        const res = await axiosInstance.post("/v1/subjects/bulk-assign", {
          class_id: Number(selectedClassId),
          section_id: selectedSectionId ? Number(selectedSectionId) : null,
          subjects: subjectsPayload,
        });
        if (res.data.success) {
          toast.success("বিষয়সমূহ সফলভাবে নির্ধারণ করা হয়েছে!");
          await fetchAssignments();
          setIsModalOpen(false);
        }
      }
    } catch (err) {
      console.error("Assign error:", err);
      toast.error(err?.response?.data?.message || "কাজটি সম্পন্ন করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.group) return;
    const { group, subject } = deleteTarget;

    setSubmitting(true);
    try {
      const params = {
        class_id: group.class_id,
        ...(group.section_id ? { section_id: group.section_id } : {}),
        ...(subject ? { subject_id: subject.id ?? subject._id } : {}),
      };
      const res = await axiosInstance.delete("/v1/subjects/assignments", { params });
      if (res.data.success) {
        toast.success(
          subject
            ? `"${subject.name}" বিষয়টি সফলভাবে সরানো হয়েছে!`
            : "বিষয় বণ্টন সফলভাবে মুছে ফেলা হয়েছে!"
        );
        await fetchAssignments();
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error("Delete assignment error:", err);
      toast.error(err?.response?.data?.message || "মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const buildAssignExportRows = (list) =>
    list.map((group, idx) => ({
      sl: idx + 1,
      className: group.className || "নেই",
      sectionName: group.sectionName || "সকল সেকশন",
      subjectCount: group.subjects.length,
      subjectsText:
        group.subjects
          .map((s) => (s.code ? `${s.name} (${s.code})` : s.name))
          .join(", ") || "কোনোটি নয়",
    }));

  const getAssignExportMeta = (rows) => {
    const totalAssigned = rows.reduce((sum, r) => sum + r.subjectCount, 0);
    const subtitleParts = [
      `ক্লাস গ্রুপ: ${toBanglaDigits(rows.length)}`,
      `মোট নির্ধারিত বিষয়: ${toBanglaDigits(totalAssigned)}`,
    ];
    return { totalAssigned, subtitleParts };
  };

  const handleExportPDF = () => {
    if (!filteredData.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাস ও বিষয় বণ্টনের তথ্য নেই");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    const { totalAssigned, subtitleParts } = getAssignExportMeta(rows);

    printHtmlReport({
      title: "ক্লাস ও বিষয় বণ্টন রিপোর্ট",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা সিস্টেম",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "ক্লাস গ্রুপ", value: toBanglaDigits(rows.length) },
        { label: "মোট নির্ধারিত বিষয়", value: toBanglaDigits(totalAssigned) },
      ],
      columns: [
        { label: "ক্রমিক", align: "center" },
        { label: "ক্লাস", align: "left" },
        { label: "সেকশন", align: "center" },
        { label: "বিষয় সংখ্যা", align: "center" },
        { label: "নির্ধারিত বিষয়সমূহ", align: "left" },
      ],
      rows: rows.map((r) => [
        toBanglaDigits(r.sl),
        r.className,
        r.sectionName,
        toBanglaDigits(r.subjectCount),
        r.subjectsText,
      ]),
      signatureLabel: "অনুমোদিত স্বাক্ষর",
      orientation: "landscape",
    });
  };

  const handleExportExcel = () => {
    if (!filteredData.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাস ও বিষয় বণ্টনের তথ্য নেই");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    const { subtitleParts } = getAssignExportMeta(rows);

    const headers = [
      "ক্রমিক",
      "ক্লাস",
      "সেকশন",
      "বিষয় সংখ্যা",
      "নির্ধারিত বিষয়সমূহ",
    ];
    const totalCols = headers.length;
    const borderThin = {
      top: { style: "thin", color: { rgb: "CBD5E1" } },
      bottom: { style: "thin", color: { rgb: "CBD5E1" } },
      left: { style: "thin", color: { rgb: "CBD5E1" } },
      right: { style: "thin", color: { rgb: "CBD5E1" } },
    };

    const titleStyle = {
      font: { bold: true, sz: 14, color: { rgb: "123628" } },
      fill: { fgColor: { rgb: "ECFDF5" } },
      alignment: { horizontal: "center", vertical: "center" },
    };
    const subtitleStyle = {
      font: { sz: 10, color: { rgb: "475569" } },
      fill: { fgColor: { rgb: "F8FAFC" } },
      alignment: { horizontal: "center", vertical: "center" },
    };
    const headerStyle = {
      font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "1C7D5A" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: borderThin,
    };

    const aoa = [
      [{ v: `${currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা"} — ক্লাস ও বিষয় বণ্টন`, s: titleStyle }],
      [{ v: [`তৈরির তারিখ: ${new Date().toLocaleDateString("bn-BD")}`, ...subtitleParts].join("  •  "), s: subtitleStyle }],
      [],
      headers.map((h) => ({ v: h, s: headerStyle })),
      ...rows.map((r, idx) => {
        const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
        const cellStyle = (align = "left", wrap = false) => ({
          font: { sz: 10, color: { rgb: "1E293B" } },
          fill: { fgColor: { rgb: bg } },
          alignment: { horizontal: align, vertical: "center", wrapText: wrap },
          border: borderThin,
        });
        return [
          { v: r.sl, t: "n", s: cellStyle("center") },
          { v: r.className, s: { ...cellStyle("left"), font: { bold: true, sz: 10, color: { rgb: "0F172A" } } } },
          { v: r.sectionName, s: cellStyle("center") },
          { v: r.subjectCount, t: "n", s: { ...cellStyle("center"), font: { bold: true, sz: 10, color: { rgb: "1C7D5A" } } } },
          { v: r.subjectsText, s: cellStyle("left", true) },
        ];
      }),
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
    ];
    ws["!rows"] = [
      { hpt: 28 },
      { hpt: 20 },
      { hpt: 8 },
      { hpt: 26 },
      ...rows.map((r) => ({
        hpt: Math.max(22, Math.ceil(r.subjectsText.length / 58) * 16),
      })),
    ];

    const minWidths = [8, 22, 18, 15, 45];
    const maxWidths = [10, 32, 26, 18, 68];
    const rawValues = rows.map((r) => [
      String(r.sl),
      r.className,
      r.sectionName,
      String(r.subjectCount),
      r.subjectsText,
    ]);
    ws["!cols"] = headers.map((header, colIdx) => {
      const longestCell = rawValues.reduce(
        (maxLen, row) => Math.max(maxLen, String(row[colIdx] || "").length),
        header.length
      );
      const width = Math.min(maxWidths[colIdx], Math.max(minWidths[colIdx], longestCell + 3));
      return { wch: width };
    });

    const lastColLetter = XLSX.utils.encode_col(totalCols - 1);
    ws["!autofilter"] = { ref: `A4:${lastColLetter}${4 + rows.length}` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ক্লাস ও বিষয়");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Class_Subject_Assign_${dateStr}.xlsx`);
    toast.success("এক্সেল ফাইল ডাউনলোড হয়েছে");
  };

  const handleExportCSV = () => {
    if (!filteredData.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাস ও বিষয় বণ্টনের তথ্য নেই");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    exportToCSV({
      filename: "Class_Subject_Assign",
      headers: ["ক্রমিক", "ক্লাস", "সেকশন", "বিষয় সংখ্যা", "নির্ধারিত বিষয়সমূহ"],
      rows: rows.map((r) => [
        r.sl,
        r.className,
        r.sectionName,
        r.subjectCount,
        r.subjectsText,
      ]),
    });
    toast.success("সিএসভি ফাইল ডাউনলোড হয়েছে");
  };

  return (
    <div className="animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 w-full">
        <button
          type="button"
          className="flex items-center gap-2 text-[18px] font-semibold"
        >
          <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            ক্লাস ও বিষয় বণ্টন
          </h1>
        </button>

        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full md:w-auto px-3 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-1 focus:ring-[#1C7D5A] transition-all"
          >
            <option value="">সকল ক্লাস</option>
            {classes.map((c) => (
              <option key={c._id ?? c.id} value={String(c._id ?? c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <ExportMenu
              disabled={loading || filteredData.length === 0}
              onExportPDF={handleExportPDF}
              onExportExcel={handleExportExcel}
              onExportCSV={handleExportCSV}
              label="এক্সপোর্ট"
              pdfLabel="পিডিএফ এক্সপোর্ট"
              preparingLabel="প্রস্তুত হচ্ছে..."
              excelLabel="এক্সেল এক্সপোর্ট"
              csvLabel="সিএসভি এক্সপোর্ট"
            />
            <button
              onClick={openAddModal}
              className="w-full md:w-auto px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              বিষয় নির্ধারণ করুন
            </button>
          </div>
        </div>
      </div>

      {/* Grouped List Table */}
      <div className="bg-white rounded-[8px] shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">বণ্টনের তথ্য লোড হচ্ছে...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-slate-500 font-bold">কোনো বিষয় বণ্টন পাওয়া যায়নি</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-gray-200 rounded-[8px]">
            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-8 py-3.5 text-left text-[12px] font-black">ক্রমিক</th>
                  <th className="px-8 py-3.5 text-left text-[12px] font-black">ক্লাস</th>
                  <th className="px-8 py-3.5 text-center text-[12px] font-black">সেকশন</th>
                  <th className="px-8 py-3.5 text-left text-[12px] font-black">বিষয়সমূহ</th>
                  <th className="px-8 py-3.5 text-center text-[12px] font-black">অ্যাকশন</th>
                </tr>
              </thead>

              <tbody className="divide-y-2 divide-slate-50">
                {filteredData.map((group, idx) => (
                  <tr
                    key={group.key}
                    className="group hover:bg-amber-50/10 transition-all duration-300"
                  >
                    <td className="px-8 py-3.5 text-sm font-bold text-slate-500">
                      {toBanglaDigits(idx + 1)}
                    </td>
                    <td className="px-8 py-3.5">
                      <span
                        onClick={() => openEditModal(group)}
                        className="text-sm font-black text-slate-800 cursor-pointer hover:text-[#1C7D5A] transition-colors"
                      >
                        {group.className || "নেই"}
                      </span>
                    </td>
                    <td className="px-8 py-3.5 text-center">
                      {group.sectionName ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#1C7D5A] border border-emerald-100 text-xs font-bold">
                          {group.sectionName}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold">
                          সকল সেকশন
                        </span>
                      )}
                    </td>
                    <td className="px-8 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        {group.subjects.map((s) => (
                          <span
                            key={s._id ?? s.id}
                            className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md border border-slate-200"
                          >
                            {s.name}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ group, subject: s })}
                              title={`"${s.name}" সরিয়ে ফেলুন`}
                              aria-label={`${s.name} সরান`}
                              className="text-slate-400 hover:text-red-500 cursor-pointer transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-8 py-3.5">
                      <div className="flex items-center gap-3 justify-center">
                        <button
                          className="cursor-pointer"
                          onClick={() => openEditModal(group)}
                          title="সম্পাদনা করুন"
                          aria-label="সম্পাদনা করুন"
                        >
                          <SquarePen className="w-4 h-4 text-[#1C7D5A]" />
                        </button>
                        <button
                          className="cursor-pointer"
                          onClick={() => setDeleteTarget({ group })}
                          title="মুছে ফেলুন"
                          aria-label="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Assign Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b-2 border-slate-50 flex items-center justify-between bg-gradient-to-r from-white to-slate-50/50">
              <h2 className="text-[20px] font-black text-slate-800 tracking-tight">
                {modalType === "edit"
                  ? "বিষয় বণ্টন সম্পাদনা করুন"
                  : "বিষয় নির্ধারণ করুন"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-[2px] bg-slate-100 hover:bg-red-500 text-slate-500 hover:text-white rounded-2xl transition-all active:scale-90 cursor-pointer"
                title="বন্ধ করুন"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
                <SelectInputField
                  title={"ক্লাস"}
                  required={true}
                  placeholder={"ক্লাস নির্বাচন করুন"}
                  options={classes.map((c) => ({
                    value: String(c._id ?? c.id),
                    label: c.name,
                  }))}
                  value={selectedClassId}
                  setValue={handleClassChange}
                />
                <SelectInputField
                  title={"সেকশন (ঐচ্ছিক)"}
                  placeholder={
                    !selectedClassId
                      ? "প্রথমে ক্লাস নির্বাচন করুন"
                      : filteredModalSections.length === 0
                        ? "এই ক্লাসে কোনো সেকশন নেই (সকল সেকশন)"
                        : "সকল সেকশন (ক্লাস-ভিত্তিক)"
                  }
                  options={filteredModalSections.map((s) => ({
                    value: String(s._id ?? s.id),
                    label: s.name,
                  }))}
                  value={selectedSectionId}
                  setValue={handleSectionChange}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[12px] font-bold text-slate-500">
                    বিষয় নির্বাচন করুন ({toBanglaDigits(selectedSubjects.length)} টি নির্বাচিত)
                  </label>
                  {modalSubjectOptions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleAllSubjects}
                      className="text-xs font-bold text-[#1C7D5A] hover:underline cursor-pointer"
                    >
                      {selectedSubjects.length === modalSubjectOptions.length
                        ? "সব বাদ দিন"
                        : "সব নির্বাচন করুন"}
                    </button>
                  )}
                </div>

                {modalSubjectOptions.length === 0 ? (
                  <p className="text-sm text-slate-400 italic">
                    কোনো বিষয়ের ধরন পাওয়া যায়নি। দয়া করে প্রথমে বিষয়ের ধরন মেনু থেকে যোগ করুন।
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {modalSubjectOptions.map((st) => (
                      <label
                        key={st.code}
                        className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                          selectedSubjects.includes(st.code)
                            ? "border-[#1C7D5A] bg-[#1C7D5A]/5"
                            : "border-slate-100 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="w-4 h-4 text-[#1C7D5A] rounded focus:ring-[#1C7D5A]"
                          checked={selectedSubjects.includes(st.code)}
                          onChange={() => handleSubjectToggle(st.code)}
                        />
                        <div>
                          <p className="text-sm font-bold text-slate-700">{st.name}</p>
                          <p className="text-xs font-bold text-slate-400">{st.code}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-end justify-end gap-4 mt-8">
                <button
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-100 text-slate-600 font-bold rounded-[8px] cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>

                <button
                  onClick={handleSave}
                  disabled={submitting}
                  className="px-6 py-2 bg-[#1C7D5A] text-white font-bold rounded-[8px] cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? "সংরক্ষণ হচ্ছে..."
                    : modalType === "edit"
                      ? "আপডেট করুন"
                      : "বণ্টন সংরক্ষণ করুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="bg-white rounded-[8px] w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-300 overflow-hidden">
            <div className="p-8 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                <Trash2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-800">মুছে ফেলার নিশ্চিতকরণ</h2>
                <p className="text-slate-500 text-sm">
                  {deleteTarget.subject ? (
                    <>
                      আপনি কি নিশ্চিতভাবে{" "}
                      <span className="font-bold text-slate-700">
                        {deleteTarget.group.className}
                        {deleteTarget.group.sectionName
                          ? ` (${deleteTarget.group.sectionName})`
                          : ""}
                      </span>{" "}
                      থেকে{" "}
                      <span className="font-bold text-slate-700">
                        "{deleteTarget.subject.name}"
                      </span>{" "}
                      বিষয়টি সরিয়ে ফেলতে চান?
                    </>
                  ) : (
                    <>
                      আপনি কি নিশ্চিতভাবে{" "}
                      <span className="font-bold text-slate-700">
                        {deleteTarget.group.className}
                        {deleteTarget.group.sectionName
                          ? ` (${deleteTarget.group.sectionName})`
                          : " (সকল সেকশন)"}
                      </span>{" "}
                      এর সব নির্ধারিত বিষয় মুছে ফেলতে চান?
                    </>
                  )}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={submitting}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-[8px] font-bold cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={submitting}
                  className="flex-1 py-2 bg-red-500 text-white rounded-[8px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "মুছে ফেলা হচ্ছে..." : "মুছে ফেলুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassSubjectAssign;
