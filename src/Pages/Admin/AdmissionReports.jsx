import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Filter,
  FileText,
  Calendar,
  Users,
  ChevronRight,
  ChevronLeft,
  Eye,
  Trash2,
  Edit,
  Plus,
  Phone,
  ArrowLeft
} from "lucide-react";

import XLSX from "xlsx-js-style";

import SelectInputField from "../../components/SelectInputField";
import ExportMenu from "../../components/ExportMenu";
import { Link, useNavigate } from "react-router";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { exportToCSV, printAdmissionReport } from "../../utils/reportExport";

const AdmissionReports = () => {
  const { currentMadrasa } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [filters, setFilters] = useState({
    class_id: "All",
    academicYear: "All",
    gender: "All",
    bloodGroup: "All",
    religion: "All",
    startDate: "",
    endDate: ""
  });

  const [admissions, setAdmissions] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [classes, setClasses] = useState([]);
  const [showFilter, setShowFilter] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/v1/classes");
      if (res.data.success) {
        setClasses(res.data.data.map(c => ({ label: c.name, value: c._id })));
      }
    } catch (err) {
      console.error("Error fetching classes:", err);
    }
  }, []);

  const fetchAdmissions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        academicYear: filters.academicYear === "All" ? "" : filters.academicYear,
        class_id: filters.class_id === "All" ? "" : filters.class_id,
        gender: filters.gender === "All" ? "" : filters.gender,
        bloodGroup: filters.bloodGroup === "All" ? "" : filters.bloodGroup,
        religion: filters.religion === "All" ? "" : filters.religion,
        startDate: filters.startDate || "",
        endDate: filters.endDate || ""
      });

      const res = await axiosInstance.get(`/v1/admission?${params.toString()}`);
      if (res.data.success) {
        setAdmissions(res.data.data);
        setTotalItems(res.data.total);
      }
    } catch (err) {
      console.error("Error fetching admissions:", err);
      toast.error("Failed to fetch admission reports");
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, searchTerm, filters]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  useEffect(() => {
    fetchAdmissions();
  }, [fetchAdmissions]);

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this admission?")) return;

    try {
      const res = await axiosInstance.delete(`/v1/admission/${id}`);
      if (res.data.success) {
        toast.success("Admission deleted successfully");
        fetchAdmissions();
      }
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(err.response?.data?.message || "Failed to delete admission");
    }
  };

  const stats = [
    { label: 'Total Admissions', value: totalItems.toLocaleString(), delta: '', color: 'emerald', icon: FileText },
    { label: 'Filtered Result', value: totalItems.toLocaleString(), delta: '', color: 'blue', icon: Users },
    { label: 'Academic Year', value: filters.academicYear, delta: '', color: 'indigo', icon: Calendar },
  ];

  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);

  const paginate = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  const fetchAllMatchingAdmissions = async () => {
    if (totalItems <= admissions.length) return admissions;
    const params = new URLSearchParams({
      page: 1,
      limit: Math.max(totalItems, 1000),
      search: searchTerm,
      academicYear: filters.academicYear === "All" ? "" : filters.academicYear,
      class_id: filters.class_id === "All" ? "" : filters.class_id,
      gender: filters.gender === "All" ? "" : filters.gender,
      bloodGroup: filters.bloodGroup === "All" ? "" : filters.bloodGroup,
      religion: filters.religion === "All" ? "" : filters.religion,
      startDate: filters.startDate || "",
      endDate: filters.endDate || "",
    });
    const res = await axiosInstance.get(`/v1/admission?${params.toString()}`);
    if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length) {
      return res.data.data;
    }
    return admissions;
  };

  const getAdmissionExportMeta = () => {
    const selectedClassLabel =
      filters.class_id === "All"
        ? "All"
        : classes.find((c) => c.value === filters.class_id)?.label || "All";

    const filterItems = [
      { label: "Year", value: filters.academicYear },
      { label: "Class", value: selectedClassLabel },
    ];
    if (filters.gender !== "All") {
      filterItems.push({ label: "Gender", value: filters.gender });
    }
    if (filters.bloodGroup !== "All") {
      filterItems.push({ label: "Blood", value: filters.bloodGroup });
    }
    if (filters.religion !== "All") {
      filterItems.push({ label: "Religion", value: filters.religion });
    }
    if (filters.startDate || filters.endDate) {
      filterItems.push({
        label: "Date",
        value: `${filters.startDate || "..."} to ${filters.endDate || "..."}`,
      });
    }
    if (searchTerm.trim()) {
      filterItems.push({ label: "Search", value: searchTerm.trim() });
    }
    return { selectedClassLabel, filterItems };
  };

  const buildAdmissionExportRows = (list) =>
    list.map((student, idx) => ({
      sl: idx + 1,
      studentId: student.student_id || student._id?.toString().slice(-6).toUpperCase() || "-",
      fullName:
        [student.firstName, student.lastName].filter(Boolean).join(" ") ||
        student.name ||
        "N/A",
      className: student.classInfo?.name || "N/A",
      guardian: student.guardian?.fatherName || "N/A",
      contact: student.guardian?.contact || "N/A",
      admissionDate: student.admissionDate
        ? new Date(student.admissionDate).toLocaleDateString("en-GB")
        : "N/A",
    }));

  const handleExportPDF = async () => {
    if (!admissions.length) {
      toast.error("No admission records available to export");
      return;
    }

    setPrintingPdf(true);
    try {
      const exportRows = await fetchAllMatchingAdmissions();
      const { selectedClassLabel, filterItems } = getAdmissionExportMeta();

      printAdmissionReport({
        documentTitle: `Admission Report - ${filters.academicYear}`,
        reportTitle: "Admission Report",
        filterItems,
        rows: exportRows,
        footerLeftText: "Admission Detailed Records",
        footerRightText: `Year: ${filters.academicYear} • Class: ${selectedClassLabel}`,
      });
    } catch (err) {
      console.error("Error preparing admission PDF report:", err);
      toast.error("Failed to prepare PDF report");
    } finally {
      setPrintingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    if (!admissions.length) {
      toast.error("No admission records available to export");
      return;
    }

    try {
      const rawRows = await fetchAllMatchingAdmissions();
      const rows = buildAdmissionExportRows(rawRows);
      const { selectedClassLabel } = getAdmissionExportMeta();

      const headers = [
        "SL",
        "Student ID",
        "Full Name",
        "Class",
        "Guardian",
        "Contact",
        "Admission Date",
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

      const subtitleParts = [
        `Generated: ${new Date().toLocaleDateString("en-GB")}`,
        `Year: ${filters.academicYear}`,
        `Class: ${selectedClassLabel}`,
        `Total: ${rows.length}`,
      ];
      if (searchTerm.trim()) {
        subtitleParts.push(`Search: "${searchTerm.trim()}"`);
      }

      const aoa = [
        [{ v: `${currentMadrasa?.name || "Madrasa Management"} — Admission Report`, s: titleStyle }],
        [{ v: subtitleParts.join("  •  "), s: subtitleStyle }],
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
            { v: r.studentId, s: { ...cellStyle("center"), font: { bold: true, sz: 10, color: { rgb: "1C7D5A" } } } },
            { v: r.fullName, s: { ...cellStyle("left"), font: { bold: true, sz: 10, color: { rgb: "0F172A" } } } },
            { v: r.className, s: cellStyle("center") },
            { v: r.guardian, s: cellStyle("left") },
            { v: r.contact, s: cellStyle("center") },
            { v: r.admissionDate, s: cellStyle("center") },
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

      const minWidths = [6, 15, 24, 16, 22, 16, 16];
      const maxWidths = [8, 22, 36, 24, 32, 22, 20];
      const rawValues = rows.map((r) => [
        String(r.sl),
        r.studentId,
        r.fullName,
        r.className,
        r.guardian,
        r.contact,
        r.admissionDate,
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
      XLSX.utils.book_append_sheet(wb, ws, "Admission Report");
      const dateStr = new Date().toISOString().split("T")[0];
      XLSX.writeFile(wb, `Admission_Report_${dateStr}.xlsx`);
      toast.success("Excel file downloaded");
    } catch (err) {
      console.error("Error exporting Excel:", err);
      toast.error("Failed to export Excel file");
    }
  };

  const handleExportCSV = async () => {
    if (!admissions.length) {
      toast.error("No admission records available to export");
      return;
    }

    try {
      const rawRows = await fetchAllMatchingAdmissions();
      const rows = buildAdmissionExportRows(rawRows);
      exportToCSV({
        filename: "Admission_Report",
        headers: [
          "SL",
          "Student ID",
          "Full Name",
          "Class",
          "Guardian",
          "Contact",
          "Admission Date",
        ],
        rows: rows.map((r) => [
          r.sl,
          r.studentId,
          r.fullName,
          r.className,
          r.guardian,
          r.contact,
          r.admissionDate,
        ]),
      });
      toast.success("CSV file downloaded");
    } catch (err) {
      console.error("Error exporting CSV:", err);
      toast.error("Failed to export CSV file");
    }
  };

  return (
    <div className="min-h-screen   animate-in fade-in duration-700">
      <div className="max-w-[1600px] mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-5 w-full">
          <div>
            <button
              type="button"
              className="flex items-center gap-2 text-[18px] font-semibold"
            >
              <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
              <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">

                Admission Report
              </h1>
            </button>




          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            {/* Quick Search */}
            <div className="relative hidden md:block w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name or ID..."
                className="w-full pl-10 pr-4 py-2 bg-[#1C7D5A]/5 border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-0.5 focus:ring-[#1C7D5A] transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="relative">
              <button onClick={() => setShowFilter(!showFilter)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-[8px] cursor-pointer flex items-center gap-2 font-bold transition-colors border border-slate-200" > <Filter className="w-4 h-4 text-slate-500" /> Filter</button>

              {
                showFilter && (
                  <div className="absolute top-full right-0 mt-2 bg-white rounded-lg shadow-lg p-4 w-full lg:w-[500px] z-50 border border-slate-100 animate-in fade-in zoom-in duration-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <SelectInputField
                          title={'Academic Year'}
                          value={filters.academicYear}
                          setValue={(val) => setFilters({ ...filters, academicYear: val })}
                          options={[{ label: "All Years", value: "All" }, { label: "2025-2026", value: "2025-2026" }, { label: "2026-2027", value: "2026-2027" }]}
                        />
                      </div>
                      <div>
                        <SelectInputField
                          title={'Class'}
                          value={filters.class_id}
                          setValue={(val) => setFilters({ ...filters, class_id: val })}
                          options={[{ label: "All Classes", value: "All" }, ...classes]}
                        />
                      </div>
                      <div>
                        <SelectInputField
                          title={'Gender'}
                          value={filters.gender}
                          setValue={(val) => setFilters({ ...filters, gender: val })}
                          options={[{ label: "All", value: "All" }, { label: "Male", value: "Male" }, { label: "Female", value: "Female" }, { label: "Other", value: "Other" }]}
                        />
                      </div>
                      <div>
                        <SelectInputField
                          title={'Blood Group'}
                          value={filters.bloodGroup}
                          setValue={(val) => setFilters({ ...filters, bloodGroup: val })}
                          options={[{ label: "All", value: "All" }, { label: "A+", value: "A+" }, { label: "A-", value: "A-" }, { label: "B+", value: "B+" }, { label: "B-", value: "B-" }, { label: "AB+", value: "AB+" }, { label: "AB-", value: "AB-" }, { label: "O+", value: "O+" }, { label: "O-", value: "O-" }]}
                        />
                      </div>
                      <div>
                        <SelectInputField
                          title={'Religion'}
                          value={filters.religion}
                          setValue={(val) => setFilters({ ...filters, religion: val })}
                          options={[{ label: "All", value: "All" }, { label: "Islam", value: "Islam" }, { label: "Hinduism", value: "Hinduism" }, { label: "Christianity", value: "Christianity" }, { label: "Buddhism", value: "Buddhism" }, { label: "Other", value: "Other" }]}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-sm font-bold text-slate-700 mb-2 block">Start Date</label>
                          <input
                            type="date"
                            value={filters.startDate}
                            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                            className="w-full px-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[6px] outline-none focus:outline-none focus:ring-0.5 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all h-[42px]"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-bold text-slate-700 mb-2 block">End Date</label>
                          <input
                            type="date"
                            value={filters.endDate}
                            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                            className="w-full px-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[6px] outline-none focus:outline-none focus:ring-0.5 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all h-[42px]"
                          />
                        </div>
                      </div>
                    </div>


                    <div className="flex justify-end gap-2 mt-6">
                      <button
                        onClick={() => {
                          setFilters({ class_id: "All", academicYear: "All", gender: "All", bloodGroup: "All", religion: "All", startDate: "", endDate: "" });
                          setShowFilter(false);
                          setCurrentPage(1);
                          fetchAdmissions();
                        }}
                        className="px-4 py-2 text-xs font-bold bg-slate-100 text-slate-600 rounded-[8px] cursor-pointer hover:bg-slate-200 transition-colors"
                      >
                        Reset
                      </button>
                      <button
                        onClick={() => {
                          setShowFilter(false);
                          setCurrentPage(1);
                          fetchAdmissions();
                        }}
                        className="px-4 py-2 text-xs font-bold bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer hover:bg-[#002c55] transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )
              }
            </div>

            <Link to="/admin/admission/create" className="w-full sm:w-auto">
              <button

                className="w-full px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Student
              </button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {stats.map((stat, idx) => (
            <div key={idx} className="bg-white rounded-[12px] shadow-sm  p-5 hover:shadow-md transition-all relative overflow-hidden group">
              <div className="absolute -top-[10%] -left-[40%] h-[287px] w-[350px] bg-[#1C7D5A18] rounded-full group-hover:scale-110 transition-transform duration-500"></div>
              <div className="flex items-center justify-between relative z-10">
                <div>

                  <p className="text-2xl font-black text-slate-800">
                    {stat.value}
                  </p>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mT-1">
                    {stat.label}
                  </p>
                </div>
                <div className={`w-12 h-12 bg-white border border-slate-100 rounded-xl flex items-center justify-center shadow-sm`}>
                  <stat.icon className={`w-5 h-5 text-[#1C7D5A]`} />
                </div>
              </div>
            </div>
          ))}
        </div>



        {/* Individual Student Records */}
        <div className="bg-white rounded-[8px] shadow-sm min-h-[400px]">
          <div>
            <div className="px-5 py-3 border-b-2 border-slate-100 flex justify-between items-center gap-3">
              <h2 className="text-[18px] font-black text-slate-800  tracking-tight flex items-center gap-3 whitespace-nowrap">
                <Users className="w-6 h-6 text-[#1C7D5A]" />
                Detailed Records
              </h2>

              <ExportMenu
                disabled={loading || admissions.length === 0}
                pdfLoading={printingPdf}
                onExportPDF={handleExportPDF}
                onExportExcel={handleExportExcel}
                onExportCSV={handleExportCSV}
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-[#1C7D5A]/5">
                <tr className="whitespace-nowrap">
                  <th className="px-10 py-3 text-[14px] text-left">Student ID</th>
                  <th className="px-10 py-3 text-[14px] text-left">Full Name</th>
                  <th className="px-10 py-3 text-[14px] text-center">Class</th>
                  <th className="px-10 py-3 text-[14px] text-center">Guardian</th>
                  <th className="px-10 py-3 text-[14px] text-center">Admission Date</th>
                  <th className="px-10 py-3 text-[14px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-10 py-20 text-center font-bold text-slate-400">Loading records...</td>
                  </tr>
                ) : admissions.length > 0 ? (
                  admissions.map((student, i) => (
                    <tr key={student._id} className="group hover:bg-slate-50/50 transition-all text-center md:text-left whitespace-nowrap">
                      <td className="px-10 py-3 font-mono  font-black text-slate-400 uppercase">
                        {student.student_id || student._id.toString().slice(-6).toUpperCase()}
                      </td>
                      <td className="px-10 py-3">
                        <div className="flex items-center gap-4 justify-center md:justify-start">
                          <div className="w-10 h-10 bg-[#1C7D5A]/10 rounded-full flex items-center justify-center font-black text-[#1C7D5A]">
                            <img
                              src={student.photo}
                              alt={student.firstName}
                              className="w-full h-full object-cover rounded-full"
                            />
                          </div>
                          <span className="text-sm font-black text-slate-800 uppercase tracking-tight">{student.firstName}</span>
                        </div>
                      </td>
                      <td className="px-10 py-3 text-center">
                        <span className="text-xs font-black text-slate-700 uppercase">{student.classInfo?.name || "N/A"}</span>
                      </td>
                      <td className="px-10 py-3 ">
                        <p className="font-semibold text-[16px]">{student.guardian?.fatherName || "N/A"}</p>
                        <p className="flex items-center gap-2 text-[14px]"> <Phone className="h-3 w-3" /> {student.guardian?.contact || "N/A"}</p>
                      </td>
                      <td className="px-10 py-3 text-center  text-slate-500">
                        {student.admissionDate ? new Date(student.admissionDate).toLocaleDateString() : "N/A"}
                      </td>
                      <td className="px-10 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/admin/student/profile/${student._id}`}>
                            <button className="text-[#1C7D5A] mt-[10px] cursor-pointer" title="View Profile">
                              <Eye className="w-5 h-5" />
                            </button>
                          </Link>
                          <Link to={`/admin/admission/create?edit=true&id=${student._id}&guardianId=${student.guardian_id}`}>
                            <button className="text-blue-600 mt-[10px] cursor-pointer" title="Edit Admission">
                              <Edit className="w-4 h-4" />
                            </button>
                          </Link>
                          <button
                            onClick={() => handleDelete(student._id)}
                            className="text-red-600  cursor-pointer" title="Delete record">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="px-10 py-20 text-center font-bold text-slate-400">No admissions found for the selected filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="bg-slate-50/50 px-6 py-4 border-t-2 border-slate-50 flex flex-col sm:flex-row items-end justify-end gap-4">

            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-2 border-2 border-slate-200 rounded-xl bg-white text-slate-600 hover:bg-slate-50 hover:border-[#1C7D5A] hover:text-[#1C7D5A] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-1">
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`w-10 h-10 rounded-xl text-xs font-black transition-all border-2 ${currentPage === i + 1
                      ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-lg "
                      : "bg-white border-slate-200 text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
                      }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 border-2 border-slate-200 rounded-xl bg-white text-slate-600 hover:bg-slate-50 hover:border-[#1C7D5A] hover:text-[#1C7D5A] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdmissionReports;
