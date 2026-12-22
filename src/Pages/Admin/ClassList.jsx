import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  Trash2,
  X,
  SquarePen,
  ArrowLeft,
  Check,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import InputField from "../../components/InputField";
import SelectInputField from "../../components/SelectInputField";
import ExportMenu from "../../components/ExportMenu";
import { useAuth } from "../../context/AuthContext";
import { exportToCSV, printHtmlReport } from "../../utils/reportExport";
import { toBanglaDigits } from "../../components/PrintStudio/printPresets";

const ClassList = () => {
  const { currentMadrasa } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState([]);
  const [sectionTemplates, setSectionTemplates] = useState([]);
  const [newSectionInput, setNewSectionInput] = useState("");
  const [classes, setClasses] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("add"); // "add" | "edit"
  const [selectedClass, setSelectedClass] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const [formData, setFormData] = useState({
    name: "",
    section_names: [], // Reusable section names (independent per class in MySQL)
    status: "active",
  });

  const getClassId = (cls) => cls?._id ?? cls?.id;

  const getClassSections = (cls) => {
    if (Array.isArray(cls?.sections) && cls.sections.length > 0) {
      return cls.sections;
    }
    const targetId = String(getClassId(cls) ?? "");
    return sections.filter((s) => String(s.class_id ?? "") === targetId);
  };

  const getClassSectionNames = (cls) => {
    const clsSections = getClassSections(cls);
    return clsSections.length > 0
      ? clsSections.map((s) => s.name).join(", ")
      : "নেই";
  };

  const availableSectionNames = (() => {
    const seen = new Set();
    const list = [];
    const addName = (raw) => {
      const name = String(raw ?? "").trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(name);
    };
    sectionTemplates.forEach((t) => addName(t.name));
    sections.forEach((s) => addName(s.name));
    formData.section_names.forEach((n) => addName(n));
    return list;
  })();

  const toggleSectionName = (name) => {
    setFormData((prev) => {
      const exists = prev.section_names.some(
        (n) => n.toLowerCase() === name.toLowerCase()
      );
      return {
        ...prev,
        section_names: exists
          ? prev.section_names.filter((n) => n.toLowerCase() !== name.toLowerCase())
          : [...prev.section_names, name],
      };
    });
  };

  const handleAddInlineSectionName = () => {
    const trimmed = newSectionInput.trim();
    if (!trimmed) return;
    setFormData((prev) => {
      const exists = prev.section_names.some(
        (n) => n.toLowerCase() === trimmed.toLowerCase()
      );
      return {
        ...prev,
        section_names: exists ? prev.section_names : [...prev.section_names, trimmed],
      };
    });
    setNewSectionInput("");
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [classRes, sectionRes, templateRes] = await Promise.all([
        axiosInstance.get("/v1/classes"),
        axiosInstance.get("/v1/sections"),
        axiosInstance.get("/v1/sections/templates").catch(() => ({ data: { success: false, data: [] } })),
      ]);

      if (classRes.data.success) {
        setClasses(classRes.data.data);
      }
      if (sectionRes.data.success) {
        setSections(sectionRes.data.data);
      }
      if (templateRes?.data?.success) {
        setSectionTemplates(templateRes.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAddModal = () => {
    resetForm();
    setModalType("add");
    setIsModalOpen(true);
  };

  const openEditModal = (cls) => {
    const clsSections = getClassSections(cls);
    const names = Array.isArray(cls.section_names) && cls.section_names.length > 0
      ? cls.section_names
      : clsSections.map((s) => s.name);
    setSelectedClass(cls);
    setNewSectionInput("");
    setFormData({
      name: cls.name || "",
      section_names: names,
      status: cls.status || "active",
    });
    setModalType("edit");
    setIsModalOpen(true);
  };

  const openDeleteModal = (cls) => {
    setSelectedClass(cls);
    setIsDeleteModalOpen(true);
  };

  const handleAction = async () => {
    const trimmedName = (formData.name || "").trim();
    if (!trimmedName) {
      toast.error("ক্লাসের নাম লিখুন");
      return;
    }

    const finalSectionNames = [...formData.section_names];
    const pendingInline = newSectionInput.trim();
    if (pendingInline && !finalSectionNames.some((n) => n.toLowerCase() === pendingInline.toLowerCase())) {
      finalSectionNames.push(pendingInline);
    }

    const payload = {
      name: trimmedName,
      section_names: finalSectionNames,
      status: formData.status || "active",
    };

    setSubmitting(true);
    try {
      if (modalType === "add") {
        const response = await axiosInstance.post("/v1/classes", payload);
        if (response.data.success) {
          toast.success("ক্লাস সফলভাবে যোগ করা হয়েছে!");
          await fetchData();
        }
      } else {
        const classId = getClassId(selectedClass);
        const response = await axiosInstance.put(`/v1/classes/${classId}`, payload);
        if (response.data.success) {
          toast.success("ক্লাস সফলভাবে আপডেট করা হয়েছে!");
          await fetchData();
        }
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Action error:", err);
      toast.error(err?.response?.data?.message || "কাজটি সম্পন্ন করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      const classId = getClassId(selectedClass);
      const response = await axiosInstance.delete(`/v1/classes/${classId}`);
      if (response.data.success) {
        toast.success("ক্লাস সফলভাবে মুছে ফেলা হয়েছে!");
        await fetchData();
      }
      setIsDeleteModalOpen(false);
      setSelectedClass(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(err?.response?.data?.message || "ক্লাস মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      section_names: [],
      status: "active",
    });
    setNewSectionInput("");
    setSelectedClass(null);
  };

  const filteredClasses = Array.isArray(classes)
    ? classes.filter((c) => {
        const q = searchTerm.toLowerCase();
        return (
          (c.name || "").toLowerCase().includes(q) ||
          getClassSectionNames(c).toLowerCase().includes(q)
        );
      })
    : [];

  const buildClassExportRows = (list) =>
    list.map((cls, idx) => {
      const rawStatus = (cls.status || "").toLowerCase();
      const statusLabel =
        rawStatus === "active"
          ? "সক্রিয়"
          : rawStatus === "inactive"
            ? "নিষ্ক্রিয়"
            : cls.status || "-";

      return {
        sl: idx + 1,
        name: cls.name || "-",
        sectionName: getClassSectionNames(cls),
        students: Number(cls.students ?? 0),
        subjects: Number(cls.subjects ?? 0),
        status: cls.status || "",
        statusLabel,
      };
    });

  const getClassExportMeta = (rows) => {
    const activeCount = rows.filter(
      (r) => (r.status || "").toLowerCase() === "active"
    ).length;
    const inactiveCount = rows.filter(
      (r) => (r.status || "").toLowerCase() === "inactive"
    ).length;

    const subtitleParts = [
      `মোট: ${toBanglaDigits(rows.length)}`,
      `সক্রিয়: ${toBanglaDigits(activeCount)}`,
      `নিষ্ক্রিয়: ${toBanglaDigits(inactiveCount)}`,
    ];
    if (searchTerm.trim()) {
      subtitleParts.push(`অনুসন্ধান: "${searchTerm.trim()}"`);
    }
    return { activeCount, inactiveCount, subtitleParts };
  };

  const handleExportPDF = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    const { activeCount, inactiveCount, subtitleParts } = getClassExportMeta(rows);

    printHtmlReport({
      title: "ক্লাস তালিকা রিপোর্ট",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা সিস্টেম",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "মোট ক্লাস", value: toBanglaDigits(rows.length) },
        { label: "সক্রিয়", value: toBanglaDigits(activeCount) },
        { label: "নিষ্ক্রিয়", value: toBanglaDigits(inactiveCount) },
      ],
      columns: [
        { label: "ক্রমিক", align: "center" },
        { label: "ক্লাসের নাম", align: "left" },
        { label: "সেকশন", align: "center" },
        { label: "ছাত্র সংখ্যা", align: "center" },
        { label: "বিষয় সংখ্যা", align: "center" },
        { label: "অবস্থা", align: "center" },
      ],
      rows: rows.map((r) => [
        toBanglaDigits(r.sl),
        r.name,
        r.sectionName,
        toBanglaDigits(r.students),
        toBanglaDigits(r.subjects),
        r.statusLabel,
      ]),
      signatureLabel: "অনুমোদিত স্বাক্ষর",
      orientation: "portrait",
    });
  };

  const handleExportExcel = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    const { subtitleParts } = getClassExportMeta(rows);

    const headers = ["ক্রমিক", "ক্লাসের নাম", "সেকশন", "ছাত্র সংখ্যা", "বিষয় সংখ্যা", "অবস্থা"];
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
      [{ v: `${currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা"} — ক্লাস তালিকা`, s: titleStyle }],
      [{ v: [`তৈরির তারিখ: ${new Date().toLocaleDateString("bn-BD")}`, ...subtitleParts].join("  •  "), s: subtitleStyle }],
      [],
      headers.map((h) => ({ v: h, s: headerStyle })),
      ...rows.map((r, idx) => {
        const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
        const isActive = (r.status || "").toLowerCase() === "active";
        const cellStyle = (align = "left") => ({
          font: { sz: 10, color: { rgb: "1E293B" } },
          fill: { fgColor: { rgb: bg } },
          alignment: { horizontal: align, vertical: "center" },
          border: borderThin,
        });
        const statusStyle = {
          font: { bold: true, sz: 10, color: { rgb: isActive ? "059669" : "E11D48" } },
          fill: { fgColor: { rgb: isActive ? "ECFDF5" : "FFF1F2" } },
          alignment: { horizontal: "center", vertical: "center" },
          border: borderThin,
        };

        return [
          { v: r.sl, t: "n", s: cellStyle("center") },
          { v: r.name, s: { ...cellStyle("left"), font: { bold: true, sz: 10, color: { rgb: "0F172A" } } } },
          { v: r.sectionName, s: cellStyle("center") },
          { v: r.students, t: "n", s: cellStyle("center") },
          { v: r.subjects, t: "n", s: cellStyle("center") },
          { v: r.statusLabel, s: statusStyle },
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
      ...rows.map(() => ({ hpt: 22 })),
    ];

    const minWidths = [8, 24, 18, 14, 14, 14];
    const maxWidths = [10, 36, 26, 18, 18, 18];
    const rawValues = rows.map((r) => [
      String(r.sl),
      r.name,
      r.sectionName,
      String(r.students),
      String(r.subjects),
      r.statusLabel,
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
    XLSX.utils.book_append_sheet(wb, ws, "ক্লাস তালিকা");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Class_List_${dateStr}.xlsx`);
    toast.success("এক্সেল ফাইল ডাউনলোড হয়েছে");
  };

  const handleExportCSV = () => {
    if (!filteredClasses.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো ক্লাসের তথ্য নেই");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    exportToCSV({
      filename: "Class_List",
      headers: ["ক্রমিক", "ক্লাসের নাম", "সেকশন", "ছাত্র সংখ্যা", "বিষয় সংখ্যা", "অবস্থা"],
      rows: rows.map((r) => [
        r.sl,
        r.name,
        r.sectionName,
        r.students,
        r.subjects,
        r.statusLabel,
      ]),
    });
    toast.success("সিএসভি ফাইল ডাউনলোড হয়েছে");
  };

  return (
    <div className=" animate-in fade-in duration-500 ">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 w-full">



        <button
          type="button"
          className="flex items-center gap-2 text-[18px] font-semibold"
        >
          <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            ক্লাস তালিকা
          </h1>
        </button>

        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-[300px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="ক্লাসের নাম দিয়ে খুঁজুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-0.5 focus:ring-blue-500 transition-all"
              />
            </div>

          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <ExportMenu
              disabled={loading || filteredClasses.length === 0}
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
              className="px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              ক্লাস যোগ করুন
            </button>
          </div>
        </div>
      </div>

      {/* Class List Table */}
      <div className="bg-white rounded-[8px]  shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">ক্লাস লোড হচ্ছে...</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-gray-200 rounded-[8px]">

            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">
                    ক্লাসের নাম
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    সেকশন
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    ছাত্র সংখ্যা
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    বিষয় সংখ্যা
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    অবস্থা
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    অ্যাকশন
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-50">
                {filteredClasses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-10 py-12 text-center text-sm font-bold text-slate-400"
                    >
                      কোনো ক্লাস পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  filteredClasses.map((cls) => {
                    const clsSections = getClassSections(cls);
                    return (
                  <tr
                    key={getClassId(cls)}
                    className="group hover:bg-amber-50/10 transition-all duration-300"
                  >
                    <td className="px-10 py-3.5">
                      <span
                        onClick={() => openEditModal(cls)}
                        className="text-base font-black text-slate-800 tracking-tight cursor-pointer hover:text-[#1C7D5A] transition-colors"
                      >
                        {cls.name}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      {clsSections.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          {clsSections.map((sec) => (
                            <span
                              key={sec._id ?? sec.id}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#1C7D5A] border border-emerald-100 text-xs font-bold"
                            >
                              {sec.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold">
                          নেই
                        </span>
                      )}
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {toBanglaDigits(cls.students ?? 0)}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {toBanglaDigits(cls.subjects ?? 0)}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold ${cls.status === "active"
                          ? "bg-blue-50 text-blue-700 border-blue-100"
                          : "bg-rose-50 text-rose-700 border-rose-100"
                          }`}
                      >
                        <div
                          className={`w-1.5 h-1.5 rounded-full ${cls.status === "active"
                            ? "bg-blue-500"
                            : "bg-rose-500"
                            }`}
                        />
                        {cls.status === "active" ? "সক্রিয়" : cls.status === "inactive" ? "নিষ্ক্রিয়" : cls.status || "-"}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-3 justify-center">
                        <button className="cursor-pointer" onClick={() => openEditModal(cls)} title="সম্পাদনা করুন" aria-label="সম্পাদনা করুন">
                          <SquarePen className="w-4 h-4 text-[#1C7D5A]" />
                        </button>
                        <button className="cursor-pointer" onClick={() => openDeleteModal(cls)} title="মুছে ফেলুন" aria-label="মুছে ফেলুন">
                          <Trash2 className="w-4 w-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                    );
                  }))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-lg shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b-2 border-slate-100 flex items-center justify-between bg-white">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                {modalType === "add" ? "নতুন ক্লাস যোগ করুন" : "ক্লাস আপডেট করুন"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                title="বন্ধ করুন"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">

              <InputField
                title={'ক্লাসের নাম'}
                required={true}
                placeholder={'ক্লাসের নাম লিখুন'}
                value={formData.name}
                setValue={(val) => setFormData({ ...formData, name: val })}
              />

              <div className="w-full">
                <label className="text-sm font-bold text-slate-700 mb-2 block">
                  সেকশন / গ্রুপ (একাধিক নির্বাচন করা যাবে)
                </label>

                {availableSectionNames.length > 0 ? (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {availableSectionNames.map((name) => {
                      const isSelected = formData.section_names.some(
                        (n) => n.toLowerCase() === name.toLowerCase()
                      );
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggleSectionName(name)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-sm"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[#1C7D5A]"
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                          {name}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mb-2">
                    এখনো কোনো সেকশন নেই — নিচে নতুন সেকশনের নাম লিখে যোগ করুন।
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSectionInput}
                    onChange={(e) => setNewSectionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddInlineSectionName();
                      }
                    }}
                    placeholder="নতুন সেকশন নাম লিখুন (যেমন: ক, গ)"
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-900 rounded-[6px] text-sm outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddInlineSectionName}
                    className="px-3 py-1.5 bg-emerald-50 text-[#1C7D5A] border border-emerald-200 rounded-[6px] text-xs font-bold hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                  >
                    + যোগ
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 mt-1.5">
                  একই সেকশন নাম (যেমন: ক, গ) একাধিক ক্লাসে ব্যবহার করা যাবে — প্রতিটি ক্লাসের তথ্য আলাদা থাকবে।
                </p>
              </div>

              {modalType === "edit" && selectedClass && (
                <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-[6px] p-3 text-xs font-bold text-slate-600">
                  <div>ছাত্র সংখ্যা (স্বয়ংক্রিয়): <span className="text-slate-800">{toBanglaDigits(selectedClass.students ?? 0)}</span></div>
                  <div>বিষয় সংখ্যা (স্বয়ংক্রিয়): <span className="text-slate-800">{toBanglaDigits(selectedClass.subjects ?? 0)}</span></div>
                </div>
              )}

              <SelectInputField
                title={'অবস্থা'}
                placeholder={'অবস্থা নির্বাচন করুন'}
                options={[{ value: "active", label: "সক্রিয়" }, { value: "inactive", label: "নিষ্ক্রিয়" }]}
                value={formData.status}
                setValue={(val) => setFormData({ ...formData, status: val })}
              />
              <div className="p-6 border-t-2 border-slate-100 bg-slate-50 flex justify-end gap-4 mt-2.5 -mx-5 -mb-5">
                <button
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="px-6 py-3 font-bold text-slate-600 hover:bg-white rounded-xl transition-all border-2 border-transparent hover:border-slate-200 cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleAction}
                  disabled={submitting}
                  className="px-8 py-3 bg-[#1C7D5A] hover:bg-[#156347] text-white font-bold rounded-[8px] shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? "সংরক্ষণ হচ্ছে..."
                    : modalType === "add"
                      ? "ক্লাস যোগ করুন"
                      : "আপডেট করুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="bg-white rounded-[8px] w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-300 overflow-hidden">
            <div className="p-8 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                <Trash2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-800">মুছে ফেলার নিশ্চিতকরণ</h2>
                <p className="text-slate-500">
                  আপনি কি নিশ্চিতভাবে <span className="font-bold text-slate-700">{selectedClass?.name}</span> ক্লাসটি মুছে ফেলতে চান?
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={submitting}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-[8px] font-bold cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleDelete}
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

export default ClassList;
