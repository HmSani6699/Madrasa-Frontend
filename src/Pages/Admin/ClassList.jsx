import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  Trash2,
  X,
  SquarePen,
  ArrowLeft,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import InputField from "../../components/InputField";
import SelectInputField from "../../components/SelectInputField";
import ExportMenu from "../../components/ExportMenu";
import { useAuth } from "../../context/AuthContext";
import { exportToCSV, printHtmlReport } from "../../utils/reportExport";

const ClassList = () => {
  const { currentMadrasa } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState([]);
  const [classes, setClasses] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("add"); // "add" | "edit"
  const [selectedClass, setSelectedClass] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Form States
  const [formData, setFormData] = useState({
    name: "",

    section_id: "", // Store selected section ID
    students: "",
    subjects: "",
    status: "active",
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [classRes, sectionRes] = await Promise.all([
        axiosInstance.get("/v1/classes"),
        axiosInstance.get("/v1/sections")
      ]);

      if (classRes.data.success) {
        setClasses(classRes.data.data);
      }
      if (sectionRes.data.success) {
        setSections(sectionRes.data.data);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("Failed to fetch data");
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
    setSelectedClass(cls);
    setFormData({
      name: cls.name || "",

      section_id: cls.section_id || "",
      students: cls.students || "",
      subjects: cls.subjects || "",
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
    try {
      if (modalType === "add") {
        const response = await axiosInstance.post("/v1/classes", formData);
        if (response.data.success) {
          toast.success("Class added successfully!");
          fetchData();
        }
      } else {
        const response = await axiosInstance.put(`/v1/classes/${selectedClass._id}`, formData);
        if (response.data.success) {
          toast.success("Class updated successfully!");
          fetchData();
        }
      }
      setIsModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Action error:", err);
      toast.error("Operation failed");
    }
  };

  const handleDelete = async () => {
    try {
      const response = await axiosInstance.delete(`/v1/classes/${selectedClass._id}`);
      if (response.data.success) {
        toast.success("Class deleted successfully!");
        fetchData();
      }
      setIsDeleteModalOpen(false);
      setSelectedClass(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Failed to delete class");
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      level: "Primary",
      section_id: "",
      students: "",
      subjects: "",
      status: "active",
    });
    setSelectedClass(null);
  };

  const filteredClasses = Array.isArray(classes)
    ? classes.filter((c) =>
        (c.name || "").toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  const buildClassExportRows = (list) =>
    list.map((cls, idx) => {
      const rawStatus = (cls.status || "").toLowerCase();
      const statusLabel =
        rawStatus === "active"
          ? "Active"
          : rawStatus === "inactive"
            ? "Inactive"
            : cls.status || "-";

      return {
        sl: idx + 1,
        name: cls.name || "-",
        sectionName: sections.find((s) => s._id === cls.section_id)?.name || "N/A",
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
    if (!filteredClasses.length) {
      toast.error("No class records available to export");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    const { activeCount, inactiveCount, subtitleParts } = getClassExportMeta(rows);

    printHtmlReport({
      title: "Class List Report",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "Madrasa Management System",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "Total Classes", value: String(rows.length) },
        { label: "Active", value: String(activeCount) },
        { label: "Inactive", value: String(inactiveCount) },
      ],
      columns: [
        { label: "SL", align: "center" },
        { label: "Class Name", align: "left" },
        { label: "Section", align: "center" },
        { label: "Students", align: "center" },
        { label: "Subjects", align: "center" },
        { label: "Status", align: "center" },
      ],
      rows: rows.map((r) => [
        r.sl,
        r.name,
        r.sectionName,
        r.students,
        r.subjects,
        r.statusLabel,
      ]),
      signatureLabel: "Authorized Signature",
      orientation: "portrait",
    });
  };

  const handleExportExcel = () => {
    if (!filteredClasses.length) {
      toast.error("No class records available to export");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    const { subtitleParts } = getClassExportMeta(rows);

    const headers = ["SL", "Class Name", "Section", "Students", "Subjects", "Status"];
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
      [{ v: `${currentMadrasa?.name || "Madrasa Management"} — Class List`, s: titleStyle }],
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

    const minWidths = [6, 22, 16, 12, 12, 12];
    const maxWidths = [8, 36, 26, 16, 16, 16];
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
    XLSX.utils.book_append_sheet(wb, ws, "Classes");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Class_List_${dateStr}.xlsx`);
    toast.success("Excel file downloaded");
  };

  const handleExportCSV = () => {
    if (!filteredClasses.length) {
      toast.error("No class records available to export");
      return;
    }

    const rows = buildClassExportRows(filteredClasses);
    exportToCSV({
      filename: "Class_List",
      headers: ["SL", "Class Name", "Section", "Students", "Subjects", "Status"],
      rows: rows.map((r) => [
        r.sl,
        r.name,
        r.sectionName,
        r.students,
        r.subjects,
        r.statusLabel,
      ]),
    });
    toast.success("CSV file downloaded");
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
            Class Name
          </h1>
        </button>

        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-[300px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Class Name..."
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
            />
            <button
              onClick={openAddModal}
              className="px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Class
            </button>
          </div>
        </div>
      </div>

      {/* Class List Table */}
      <div className="bg-white rounded-[8px]  shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">Loading classes...</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-gray-200 rounded-[8px]">

            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">
                    Name
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Section
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Students
                  </th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">
                    Subjects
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
                {filteredClasses.map((cls) => (
                  <tr
                    key={cls._id}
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
                      <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold">
                        {sections.find(s => s._id === cls.section_id)?.name || "N/A"}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {cls.students}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {cls.subjects}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest  ${cls.status === "active"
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
                        {cls.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-3 justify-center">
                        <button className="cursor-pointer" onClick={() => openEditModal(cls)}>
                          <SquarePen className="w-4 h-4 text-[#1C7D5A]" />
                        </button>
                        <button className="cursor-pointer" onClick={() => openDeleteModal(cls)}>
                          <Trash2 className="w-4 w-4 text-red-500" />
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
            <div className="p-6 border-b-2 border-slate-100 flex items-center justify-between bg-white">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                {modalType === "add" ? "Add New Class" : "Update Class"}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">

              <InputField
                title={'Class Name'}
                placeholder={'Enter your calss name'}
                value={formData.name}
                setValue={(val) => setFormData({ ...formData, name: val })}
              />

              <SelectInputField
                title={'Section'}
                options={sections.map(s => ({ value: s._id, label: s.name }))}
                value={formData.section_id}
                setValue={(val) => setFormData({ ...formData, section_id: val })}
              />

              <div className="flex items-center justify-between gap-4">
                <InputField
                  title={'No of Students'}
                  placeholder={'Enter your  number'}
                  type={'number'}
                  value={formData.students}
                  setValue={(val) => setFormData({ ...formData, students: parseInt(val) || 0 })}
                />
                <InputField
                  title={'No of Subjects'}
                  placeholder={'Enter your  number'}
                  type={'number'}
                  value={formData.subjects}
                  setValue={(val) => setFormData({ ...formData, subjects: parseInt(val) || 0 })}
                />
              </div>
              <SelectInputField
                title={'Status'}
                options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]}
                value={formData.status}
                setValue={(val) => setFormData({ ...formData, status: val })}
              />
              <div className="p-6 border-t-2 border-slate-100 bg-slate-50 flex justify-end gap-4 mt-2.5 -mx-5 -mb-5">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 font-bold text-slate-600 hover:bg-white rounded-xl transition-all border-2 border-transparent hover:border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAction}
                  className="px-8 py-3 bg-[#1C7D5A] hover:bg-blue-900 text-white font-bold rounded-[8px] shadow-lg  transition-all flex items-center gap-2 cursor-pointer"
                >
                  {modalType === "add" ? "Add Class" : "Update Class"}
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
                <h2 className="text-xl font-bold text-slate-800">Confirm Deletion</h2>
                <p className="text-slate-500">
                  Are you sure you want to delete class <span className="font-bold text-slate-700">{selectedClass?.name}</span>?
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-[8px] font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 py-2 bg-red-500 text-white rounded-[8px] font-bold cursor-pointer"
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

export default ClassList;
