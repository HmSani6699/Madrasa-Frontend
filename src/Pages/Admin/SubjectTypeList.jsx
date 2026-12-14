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
      toast.error("Failed to fetch subject types");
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
          toast.success("Subject type added successfully!");
          fetchSubjects();
        }
      } else {
        const response = await axiosInstance.put(`/subject-types/v1/${selectedSubject._id}`, formData);
        if (response.data.success) {
          toast.success("Subject type updated successfully!");
          fetchSubjects();
        }
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Action error:", err);
      toast.error("Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.delete(`/subject-types/v1/${selectedSubject._id}`);
      if (response.data.success) {
        toast.success("Subject type deleted!");
        fetchSubjects();
      }
      setIsDeleteModalOpen(false);
      setSelectedSubject(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Failed to delete");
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
          ? "Active"
          : rawStatus === "inactive"
            ? "Inactive"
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
      `Total: ${rows.length}`,
      `Active: ${activeCount}`,
      `Inactive: ${inactiveCount}`,
    ];
    if (searchTerm.trim()) {
      subtitleParts.push(`Search: "${searchTerm.trim()}"`);
    }
    return { activeCount, inactiveCount, subtitleParts };
  };

  const handleExportPDF = () => {
    if (!subjects.length) {
      toast.error("No subject type records available to export");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    const { activeCount, inactiveCount, subtitleParts } = getSubjectExportMeta(rows);

    printHtmlReport({
      title: "Subject Type List Report",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "Madrasa Management System",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "Total Subjects", value: String(rows.length) },
        { label: "Active", value: String(activeCount) },
        { label: "Inactive", value: String(inactiveCount) },
      ],
      columns: [
        { label: "SL", align: "center" },
        { label: "Subject Name", align: "left" },
        { label: "Code", align: "center" },
        { label: "Status", align: "center" },
      ],
      rows: rows.map((r) => [r.sl, r.name, r.code, r.statusLabel]),
      signatureLabel: "Authorized Signature",
      orientation: "portrait",
    });
  };

  const handleExportExcel = () => {
    if (!subjects.length) {
      toast.error("No subject type records available to export");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    const { subtitleParts } = getSubjectExportMeta(rows);

    const headers = ["SL", "Subject Name", "Code", "Status"];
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
      [{ v: `${currentMadrasa?.name || "Madrasa Management"} — Subject Type List`, s: titleStyle }],
      [{ v: [`Generated: ${new Date().toLocaleDateString("en-GB")}`, ...subtitleParts].join("  •  "), s: subtitleStyle }],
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

    const minWidths = [6, 26, 16, 14];
    const maxWidths = [8, 40, 24, 18];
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
    XLSX.utils.book_append_sheet(wb, ws, "Subject Types");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Subject_Type_List_${dateStr}.xlsx`);
    toast.success("Excel file downloaded");
  };

  const handleExportCSV = () => {
    if (!subjects.length) {
      toast.error("No subject type records available to export");
      return;
    }

    const rows = buildSubjectExportRows(subjects);
    exportToCSV({
      filename: "Subject_Type_List",
      headers: ["SL", "Subject Name", "Code", "Status"],
      rows: rows.map((r) => [r.sl, r.name, r.code, r.statusLabel]),
    });
    toast.success("CSV file downloaded");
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
            Subject Name
          </h1>
        </button>



        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Name or Code..."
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
            />
            <button
              onClick={openAddModal}
              className="w-full md:w-auto px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Subject Name
            </button>
          </div>
        </div>
      </div>

      {/* Subject List Table - Enhanced Padding & Spacing */}
      <div className="bg-white rounded-[8px]  shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">Loading Subject Types...</p>
          </div>
        ) : subjects.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-slate-500 font-bold">No subject types found</p>
          </div>
        ) : (
          <div className="overflow-x-auto  rounded-[8px]">
            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">
                    Subject Name
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Code
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Status
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Action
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
                        <span className="text-[10px] font-black uppercase tracking-widest">
                          {sub.status}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-3 justify-center">
                        <button className="cursor-pointer" onClick={() => openEditModal(sub)}>
                          <SquarePen className="w-4 h-4  text-[#1C7D5A]" />
                        </button>
                        <button className="cursor-pointer" onClick={() => openDeleteModal(sub)}>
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
                {modalType === "add" ? "Add Subject Type" : "Update Subject Type"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-[2px] bg-slate-100 hover:bg-red-500 text-slate-500 hover:text-white rounded-2xl transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 ">
              <div className="grid grid-cols-1 gap-4">
                <InputField
                  title={'Subject Name'}
                  placeholder={'Enter subject name'}
                  value={formData.name}
                  setValue={(val) => setFormData({ ...formData, name: val })}
                />
                <InputField
                  title={'Subject Code'}
                  placeholder={'Enter subject code'}
                  value={formData.code}
                  setValue={(val) => setFormData({ ...formData, code: val })}
                />
                <SelectInputField
                  title={'Status'}
                  options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]}
                  value={formData.status}
                  setValue={(val) => setFormData({ ...formData, status: val })}
                />
              </div>
              <div className="flex items-end justify-end gap-4 mt-6">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className=" px-4 py-2 bg-red-200 text-red-700 rounded-[8px] cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  onClick={handleAction}
                  className=" px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer"
                >
                  {modalType === "add" ? "Add Subject Type" : "Update Subject Type"}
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
                  Are you sure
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
                  className="w-full py-5 font-black text-slate-400 border border-slate-200 cursor-pointer hover:bg-slate-50 rounded-[8px] transition-all uppercase tracking-widest text-[14px]"
                >
                  Cancel
                </button>{" "}
                <button
                  onClick={handleDelete}
                  className="w-full py-5 bg-rose-500 text-white font-black cursor-pointer rounded-[8px] shadow-xl shadow-rose-200 hover:bg-rose-600 active:scale-95 transition-all uppercase tracking-widest text-[14px]"
                >
                  Delete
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
