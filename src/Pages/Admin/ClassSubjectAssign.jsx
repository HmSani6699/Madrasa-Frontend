import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Search,
  X,
  SquarePen,
  ArrowLeft
} from "lucide-react";
import XLSX from "xlsx-js-style";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import SelectInputField from "../../components/SelectInputField";
import ExportMenu from "../../components/ExportMenu";
import { useAuth } from "../../context/AuthContext";
import { exportToCSV, printHtmlReport } from "../../utils/reportExport";

const ClassSubjectAssign = () => {
  const { currentMadrasa } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [subjectTypes, setSubjectTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form States for Assignment
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState([]); // array of subject codes

  const fetchInitialData = async () => {
    try {
      const [classesRes, sectionsRes, subjectTypesRes] = await Promise.all([
        axiosInstance.get("/v1/classes"),
        axiosInstance.get("/v1/sections"),
        axiosInstance.get("/subject-types/v1")
      ]);
      if (classesRes.data.success) setClasses(classesRes.data.data);
      if (sectionsRes.data.success) setSections(sectionsRes.data.data);
      if (subjectTypesRes.data.success) setSubjectTypes(subjectTypesRes.data.data);
    } catch (err) {
      console.error("Error fetching initial data:", err);
    }
  };

  const fetchAssignedSubjects = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get(`/v1/subjects`);
      if (response.data.success) {
        setSubjects(response.data.data);
      }
    } catch (err) {
      console.error("Error fetching subjects:", err);
      toast.error("Failed to fetch assigned subjects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
    fetchAssignedSubjects();
  }, []);

  // Group assigned subjects by class and section
  const groupedData = useMemo(() => {
    const groups = {};
    subjects.forEach(sub => {
      const key = `${sub.class_id}_${sub.section_id || 'none'}`;
      if (!groups[key]) {
        groups[key] = {
          class_id: sub.class_id,
          className: sub.className,
          section_id: sub.section_id,
          sectionName: sub.sectionName,
          subjects: []
        };
      }
      groups[key].subjects.push(sub);
    });
    return Object.values(groups);
  }, [subjects]);

  const filteredData = useMemo(() => {
    if (!searchTerm) return groupedData;
    return groupedData.filter(g =>
      g.className?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      g.sectionName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      g.subjects.some(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [groupedData, searchTerm]);

  // Handlers
  const openAssignModal = (group = null) => {
    if (group) {
      setSelectedClassId(group.class_id);
      setSelectedSectionId(group.section_id || "");
      setSelectedSubjects(group.subjects.map(s => s.code));
    } else {
      setSelectedClassId("");
      setSelectedSectionId("");
      setSelectedSubjects([]);
    }
    setIsModalOpen(true);
  };

  const handleSubjectToggle = (code) => {
    setSelectedSubjects(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  // When class or section changes in modal, auto-load existing subjects
  useEffect(() => {
    if (isModalOpen && selectedClassId) {
      const existing = subjects.filter(s => s.class_id === selectedClassId && (s.section_id || "") === selectedSectionId);
      setSelectedSubjects(existing.map(s => s.code));
    }
  }, [selectedClassId, selectedSectionId, isModalOpen]);

  const handleAssign = async () => {
    if (!selectedClassId) {
      toast.error("Please select a class");
      return;
    }

    setLoading(true);
    try {
      const subjectsPayload = selectedSubjects.map(code => {
        const st = subjectTypes.find(t => t.code === code);
        return { name: st.name, code: st.code };
      });

      const response = await axiosInstance.post("/v1/subjects/bulk-assign", {
        class_id: selectedClassId,
        section_id: selectedSectionId,
        subjects: subjectsPayload
      });

      if (response.data.success) {
        toast.success("Subjects assigned successfully!");
        fetchAssignedSubjects();
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error("Assign error:", err);
      toast.error(err.response?.data?.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const buildAssignExportRows = (list) =>
    list.map((group, idx) => ({
      sl: idx + 1,
      className: group.className || "N/A",
      sectionName: group.sectionName || "N/A",
      subjectCount: group.subjects.length,
      subjectsText:
        group.subjects
          .map((s) => (s.code ? `${s.name} (${s.code})` : s.name))
          .join(", ") || "None",
    }));

  const getAssignExportMeta = (rows) => {
    const totalAssigned = rows.reduce((sum, r) => sum + r.subjectCount, 0);
    const subtitleParts = [
      `Class Groups: ${rows.length}`,
      `Subjects Assigned: ${totalAssigned}`,
    ];
    if (searchTerm.trim()) {
      subtitleParts.push(`Search: "${searchTerm.trim()}"`);
    }
    return { totalAssigned, subtitleParts };
  };

  const handleExportPDF = () => {
    if (!filteredData.length) {
      toast.error("No class subject assignments available to export");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    const { totalAssigned, subtitleParts } = getAssignExportMeta(rows);

    printHtmlReport({
      title: "Class & Subject Assignment Report",
      subtitle: subtitleParts.join(" • "),
      madrasaName: currentMadrasa?.name || "Madrasa Management System",
      madrasaAddress: currentMadrasa?.address || "",
      madrasaPhone: currentMadrasa?.phone || "",
      logo: currentMadrasa?.logo || "",
      summaryItems: [
        { label: "Class Groups", value: String(rows.length) },
        { label: "Total Subjects Assigned", value: String(totalAssigned) },
      ],
      columns: [
        { label: "SL", align: "center" },
        { label: "Class", align: "left" },
        { label: "Section", align: "center" },
        { label: "Subject Count", align: "center" },
        { label: "Assigned Subjects", align: "left" },
      ],
      rows: rows.map((r) => [
        r.sl,
        r.className,
        r.sectionName,
        r.subjectCount,
        r.subjectsText,
      ]),
      signatureLabel: "Authorized Signature",
      orientation: "landscape",
    });
  };

  const handleExportExcel = () => {
    if (!filteredData.length) {
      toast.error("No class subject assignments available to export");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    const { subtitleParts } = getAssignExportMeta(rows);

    const headers = [
      "SL",
      "Class",
      "Section",
      "Subject Count",
      "Assigned Subjects",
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
      [{ v: `${currentMadrasa?.name || "Madrasa Management"} — Class & Subject Assignment`, s: titleStyle }],
      [{ v: [`Generated: ${new Date().toLocaleDateString("en-GB")}`, ...subtitleParts].join("  •  "), s: subtitleStyle }],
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

    const minWidths = [6, 20, 16, 15, 45];
    const maxWidths = [8, 30, 24, 18, 68];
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
    XLSX.utils.book_append_sheet(wb, ws, "Class Subjects");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Class_Subject_Assign_${dateStr}.xlsx`);
    toast.success("Excel file downloaded");
  };

  const handleExportCSV = () => {
    if (!filteredData.length) {
      toast.error("No class subject assignments available to export");
      return;
    }

    const rows = buildAssignExportRows(filteredData);
    exportToCSV({
      filename: "Class_Subject_Assign",
      headers: ["SL", "Class", "Section", "Subject Count", "Assigned Subjects"],
      rows: rows.map((r) => [
        r.sl,
        r.className,
        r.sectionName,
        r.subjectCount,
        r.subjectsText,
      ]),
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
            Class & Subject Assign
          </h1>
        </button>

        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search class, section..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-0.5 focus:ring-blue-500 transition-all"
            />
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <ExportMenu
              disabled={loading || filteredData.length === 0}
              onExportPDF={handleExportPDF}
              onExportExcel={handleExportExcel}
              onExportCSV={handleExportCSV}
            />
            <button
              onClick={() => openAssignModal()}
              className="w-full md:w-auto px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Assign Subjects
            </button>
          </div>
        </div>
      </div>

      {/* Grouped List Table */}
      <div className="bg-white rounded-[8px]  shadow-xl shadow-slate-100/50 overflow-hidden relative">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-slate-500 font-bold">Loading Assignments...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-4">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-slate-500 font-bold">No assignments found</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-gray-200 rounded-[8px]">
            <table className="w-full">
              <thead className="bg-[#1C7D5A18]">
                <tr>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">Class</th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">Section</th>
                  <th className="px-10 py-3.5 text-left text-[12px] font-black">Subjects</th>
                  <th className="px-10 py-3.5 text-center text-[12px] font-black">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y-2 divide-slate-50">
                {filteredData.map((group, idx) => (
                  <tr key={idx} className="group hover:bg-amber-50/10 transition-all duration-300">
                    <td className="px-10 py-3.5">
                      <span className="text-sm font-bold text-slate-500">
                        {group.className || "N/A"}
                      </span>
                    </td>
                    <td className="px-10 py-3.5 text-center">
                      <span className="text-sm font-bold text-slate-500">
                        {group.sectionName || "N/A"}
                      </span>
                    </td>
                    <td className="px-10 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        {group.subjects.map(s => (
                          <span key={s._id} className="text-xs font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded-md border border-slate-200">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-3 justify-center">
                        <button className="cursor-pointer" onClick={() => openAssignModal(group)}>
                          <SquarePen className="w-4 h-4 text-[#1C7D5A]" />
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

      {/* Assign Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-2xl shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b-2 border-slate-50 flex items-center justify-between bg-gradient-to-r from-white to-slate-50/50">
              <h2 className="text-[20px] font-black text-slate-800 tracking-tight">
                Assign Subjects
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-[2px] bg-slate-100 hover:bg-red-500 text-slate-500 hover:text-white rounded-2xl transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
                <SelectInputField
                  title={'Class'}
                  options={classes.map(c => ({ value: c._id, label: c.name }))}
                  value={selectedClassId}
                  setValue={(val) => { setSelectedClassId(val); setSelectedSectionId(""); }}
                />
                <SelectInputField
                  title={'Section'}
                  options={sections.filter(s => {
                    const cls = classes.find(c => c._id === selectedClassId);
                    return (s.class_id?._id || s.class_id) === selectedClassId || (cls && cls.section_id === s._id);
                  }).map(s => ({ value: s._id, label: s.name }))}
                  value={selectedSectionId}
                  setValue={(val) => setSelectedSectionId(val)}
                />
              </div>

              <div>
                <label className="text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                  Select Subjects
                </label>
                {subjectTypes.length === 0 ? (
                  <p className="text-sm text-slate-400 italic">No subject types available. Please add them first in Subject Types menu.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {subjectTypes.map(st => (
                      <label key={st.code} className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${selectedSubjects.includes(st.code) ? 'border-[#1C7D5A] bg-[#1C7D5A]/5' : 'border-slate-100 hover:border-slate-300'}`}>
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
                  className=" px-4 py-2 bg-red-200 text-red-700 rounded-[8px] cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  onClick={handleAssign}
                  className=" px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer"
                >
                  Save Assignments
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
