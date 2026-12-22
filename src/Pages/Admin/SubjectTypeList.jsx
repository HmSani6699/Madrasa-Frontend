import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  X,
  AlertCircle,
  Trash2,
  SquarePen,
  ArrowLeft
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

const SubjectTypeList = () => {
  const { currentMadrasa } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("add"); // "add" | "edit"
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Focus States
  const [selectedSubject, setSelectedSubject] = useState(null);

  // Form States
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    status: "active",
  });

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSubjects = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append("search", searchTerm);

      const response = await axiosInstance.get(`/subject-types/v1?${params.toString()}`);
      if (response.data.success) {
        setSubjects(response.data.data);
      }
    } catch (err) {
      console.error("Error fetching subject types:", err);
      toast.error("বিষয়ের ধরন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, [searchTerm]);

  // Handlers
  const openAddModal = () => {
    resetForm();
    setModalType("add");
    setIsModalOpen(true);
  };

  const openEditModal = (subject) => {
    setSelectedSubject(subject);
    setFormData({
      name: subject.name,
      code: subject.code,
      status: subject.status,
    });
    setModalType("edit");
    setIsModalOpen(true);
  };

  const openDeleteModal = (subject) => {
    setSelectedSubject(subject);
    setIsDeleteModalOpen(true);
  };

  const handleAction = async () => {
    setLoading(true);
    try {
      if (modalType === "add") {
        const response = await axiosInstance.post("/subject-types/v1", formData);
        if (response.data.success) {
          toast.success("বিষয়ের ধরন সফলভাবে যোগ করা হয়েছে!");
          fetchSubjects();
        }
      } else {
        const response = await axiosInstance.put(`/subject-types/v1/${selectedSubject._id}`, formData);
        if (response.data.success) {
          toast.success("বিষয়ের ধরন সফলভাবে আপডেট করা হয়েছে!");
          fetchSubjects();
        }
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Action error:", err);
      toast.error("কাজটি সম্পন্ন করা যায়নি");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.delete(`/subject-types/v1/${selectedSubject._id}`);
      if (response.data.success) {
        toast.success("বিষয়ের ধরন মুছে ফেলা হয়েছে!");
        fetchSubjects();
      }
      setIsDeleteModalOpen(false);
      setSelectedSubject(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      code: "",
      status: "active",
    });
    setSelectedSubject(null);
  };

  const buildSubjectExportRows = (list) =>
    list.map((sub, idx) => {
      const rawStatus = (sub.status || "").toLowerCase();
      const statusLabel =
        rawStatus === "active"
          ? "সক্রিয়"
          : rawStatus === "inactive"
            ? "নিষ্ক্রিয়"
            : sub.status || "-";

      return {
        sl: idx + 1,
        name: sub.name || "-",
        code: sub.code || "-",
        status: sub.status || "",
        statusLabel,
      };
    });

  const getSubjectExportMeta = (rows) => {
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
    if (!subjects.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো বিষয়ের তথ্য নেই");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    const { activeCount, inactiveCount, subtitleParts } = getSubjectExportMeta(rows);

    printHtmlReport({
      title: "বিষয়ের ধরন তালিকা রিপোর্ট",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা সিস্টেম",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "মোট বিষয়", value: toBanglaDigits(rows.length) },
        { label: "সক্রিয়", value: toBanglaDigits(activeCount) },
        { label: "নিষ্ক্রিয়", value: toBanglaDigits(inactiveCount) },
      ],
      columns: [
        { label: "ক্রমিক", align: "center" },
        { label: "বিষয়ের নাম", align: "left" },
        { label: "কোড", align: "center" },
        { label: "অবস্থা", align: "center" },
      ],
      rows: rows.map((r) => [toBanglaDigits(r.sl), r.name, r.code, r.statusLabel]),
      signatureLabel: "অনুমোদিত স্বাক্ষর",
      orientation: "portrait",
    });
  };

  const handleExportExcel = () => {
    if (!subjects.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো বিষয়ের তথ্য নেই");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    const { subtitleParts } = getSubjectExportMeta(rows);

    const headers = ["ক্রমিক", "বিষয়ের নাম", "কোড", "অবস্থা"];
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
      [{ v: `${currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা"} — বিষয়ের ধরন তালিকা`, s: titleStyle }],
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
          { v: r.code, s: { ...cellStyle("center"), font: { bold: true, sz: 10, color: { rgb: "1C7D5A" } } } },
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

    const minWidths = [8, 28, 16, 14];
    const maxWidths = [10, 42, 24, 18];
    const rawValues = rows.map((r) => [
      String(r.sl),
      r.name,
      r.code,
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
    XLSX.utils.book_append_sheet(wb, ws, "বিষয়ের ধরন");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Subject_Type_List_${dateStr}.xlsx`);
    toast.success("এক্সেল ফাইল ডাউনলোড হয়েছে");
  };

  const handleExportCSV = () => {
    if (!subjects.length) {
      toast.error("এক্সপোর্ট করার জন্য কোনো বিষয়ের তথ্য নেই");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    exportToCSV({
      filename: "Subject_Type_List",
      headers: ["ক্রমিক", "বিষয়ের নাম", "কোড", "অবস্থা"],
      rows: rows.map((r) => [r.sl, r.name, r.code, r.statusLabel]),
    });
    toast.success("সিএসভি ফাইল ডাউনলোড হয়েছে");
  };

  return (
    <div className="animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 w-full">



        <button
          type="button"
          className="flex items-center gap-2 text-[18px] font-semibold"
        >
          <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            বিষয়ের ধরন
          </h1>
        </button>



        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="নাম বা কোড দিয়ে খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-0.5 focus:ring-blue-500 transition-all"
            />
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <ExportMenu
              disabled={loading || subjects.length === 0}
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
              নতুন বিষয় যোগ করুন
            </button>
          </div>
        </div>
      </div>

      {/* Subject List Table - Enhanced Padding & Spacing */}
      <div className="bg-white rounded-[8px]  shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">বিষয়ের ধরন লোড হচ্ছে...</p>
          </div>
        ) : subjects.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-slate-500 font-bold">কোনো বিষয়ের ধরন পাওয়া যায়নি</p>
          </div>
        ) : (
          <div className="overflow-x-auto  rounded-[8px]">
            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">
                    বিষয়ের নাম
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    কোড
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
                {subjects.map((sub) => (
                  <tr
                    key={sub._id}
                    className="group hover:bg-amber-50/10 transition-all duration-300"
                  >
                    <td className="px-10 py-3.5">
                      <span className="text-sm font-bold text-slate-500">
                        {sub.name}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {sub.code}
                      </span>
                    </td>

                    <td className="px-10 py-3.5 text-center">
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1 rounded-lg border transition-all ${sub.status === "active"
                          ? "bg-blue-50 border-blue-100 text-blue-700"
                          : "bg-slate-50 border-slate-100 text-slate-400"
                          }`}
                      >
                        <span className="text-[12px] font-bold">
                          {sub.status === "active" ? "সক্রিয়" : sub.status === "inactive" ? "নিষ্ক্রিয়" : sub.status || "-"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-3 justify-center">
                        <button className="cursor-pointer" onClick={() => openEditModal(sub)} title="সম্পাদনা করুন" aria-label="সম্পাদনা করুন">
                          <SquarePen className="w-4 h-4  text-[#1C7D5A]" />
                        </button>
                        <button className="cursor-pointer" onClick={() => openDeleteModal(sub)} title="মুছে ফেলুন" aria-label="মুছে ফেলুন">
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

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-lg shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b-2 border-slate-50 flex items-center justify-between bg-gradient-to-r from-white to-slate-50/50">
              <h2 className="text-[20px] font-black text-slate-800 tracking-tight">
                {modalType === "add" ? "নতুন বিষয়ের ধরন যোগ করুন" : "বিষয়ের ধরন আপডেট করুন"}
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

            <div className="p-5 ">
              <div className="grid grid-cols-1 gap-4">
                <InputField
                  title={'বিষয়ের নাম'}
                  placeholder={'বিষয়ের নাম লিখুন'}
                  value={formData.name}
                  setValue={(val) => setFormData({ ...formData, name: val })}
                />
                <InputField
                  title={'বিষয় কোড'}
                  placeholder={'বিষয় কোড লিখুন'}
                  value={formData.code}
                  setValue={(val) => setFormData({ ...formData, code: val })}
                />
                <SelectInputField
                  title={'অবস্থা'}
                  placeholder={'অবস্থা নির্বাচন করুন'}
                  options={[{ value: "active", label: "সক্রিয়" }, { value: "inactive", label: "নিষ্ক্রিয়" }]}
                  value={formData.status}
                  setValue={(val) => setFormData({ ...formData, status: val })}
                />
              </div>
              <div className="flex items-end justify-end gap-4 mt-6">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className=" px-4 py-2 bg-red-200 text-red-700 rounded-[8px] cursor-pointer"
                >
                  বাতিল
                </button>

                <button
                  onClick={handleAction}
                  className=" px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer"
                >
                  {modalType === "add" ? "বিষয়ের ধরন যোগ করুন" : "আপডেট করুন"}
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
            <div className="p-6 text-center space-y-8">
              <div className="w-15 h-15 bg-rose-50 text-rose-500 rounded-[2.5rem] flex items-center justify-center mx-auto border-4 border-white shadow-2xl shadow-rose-100 relative">
                <div className="absolute inset-0 bg-rose-500 rounded-[2.5rem] animate-ping opacity-10" />
                <AlertCircle className="w-10 h-10 relative z-10" />
              </div>
              <div className="space-y-3">
                <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                  আপনি কি নিশ্চিত?
                </h2>
                <p className="text-sm font-bold text-slate-400 px-6 leading-relaxed">
                  আপনি কি
                  <span className="text-slate-800 font-black underline decoration-rose-500 underline-offset-4 px-[8px]">
                    {selectedSubject?.name}
                  </span>
                  বিষয়টি মুছে ফেলতে চান?
                </p>
              </div>

              <div className="flex flex-col lg:flex-row gap-4 mt-4">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="w-full py-5 font-black text-slate-400 border border-slate-200 cursor-pointer hover:bg-slate-50 rounded-[8px] transition-all text-[14px]"
                >
                  বাতিল
                </button>{" "}
                <button
                  onClick={handleDelete}
                  className="w-full py-5 bg-rose-500 text-white font-black cursor-pointer rounded-[8px] shadow-xl shadow-rose-200 hover:bg-rose-600 active:scale-95 transition-all text-[14px]"
                >
                  মুছে ফেলুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubjectTypeList;
