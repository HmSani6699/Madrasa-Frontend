import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Search,
  Printer,
  Download,
  FilterX,
  Loader2,
  Users,
  Wallet,
  UtensilsCrossed,
  Bus,
  ArrowRight,
  Phone,
} from "lucide-react";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import { useAuth } from "../../context/AuthContext";
import ServerPagination from "../../components/ServerPagination";
import { useDebouncedValue } from "../../utils/admissionHelpers";
import { exportToCSV, printHtmlReport, formatBDT } from "../../utils/reportExport";

const DEFAULT_LIMIT = 15;
const isCanceled = (err) =>
  err?.name === "CanceledError" || err?.code === "ERR_CANCELED" || err?.name === "AbortError";

const DueFeesReport = () => {
  const { currentMadrasa } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [classes, setClasses] = useState([]);
  const [summary, setSummary] = useState({
    students: 0,
    tuition: 0,
    boarding: 0,
    transport: 0,
    grandTotal: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [selectedClass, setSelectedClass] = useState("all");
  const [dueType, setDueType] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const abortRef = useRef(null);

  const buildFilterParams = useCallback(
    (overrides = {}) => ({
      class_id: selectedClass,
      due_type: dueType,
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      ...overrides,
    }),
    [selectedClass, dueType, debouncedSearch]
  );

  const fetchDueReport = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await accountantService.getDueFeesReport(
        buildFilterParams({ page: currentPage, limit }),
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      if (res?.success) {
        setRows(Array.isArray(res.data) ? res.data : []);
        setClasses(Array.isArray(res.classes) ? res.classes : []);
        setSummary(
          res.summary || {
            students: 0,
            tuition: 0,
            boarding: 0,
            transport: 0,
            grandTotal: 0,
          }
        );
        setPagination(
          res.pagination || { page: currentPage, limit, total: 0, totalPages: 1 }
        );
      } else {
        toast.error(res?.message || "বকেয়া ফি রিপোর্ট লোড করা যায়নি");
      }
    } catch (err) {
      if (isCanceled(err) || controller.signal.aborted) return;
      console.error("Due Fees Report Error:", err);
      toast.error(err?.response?.data?.message || "বকেয়া ফি রিপোর্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [buildFilterParams, currentPage, limit]);

  useEffect(() => {
    fetchDueReport();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchDueReport]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const hasActiveFilters = searchTerm || selectedClass !== "all" || dueType !== "all";

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedClass("all");
    setDueType("all");
    setCurrentPage(1);
  };

  const fetchAllForExport = async () => {
    setExporting(true);
    try {
      const res = await accountantService.getDueFeesReport(
        buildFilterParams({ export: "all" })
      );
      if (res?.success && Array.isArray(res.data)) {
        return { rows: res.data, summary: res.summary || summary };
      }
      toast.error("এক্সপোর্ট ডাটা লোড করা যায়নি");
      return null;
    } catch {
      toast.error("এক্সপোর্ট করতে সমস্যা হয়েছে");
      return null;
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = async () => {
    const result = await fetchAllForExport();
    if (!result || result.rows.length === 0) {
      if (result) toast.error("ডাউনলোড করার মতো কোনো তথ্য নেই");
      return;
    }
    const headers = [
      "ক্রম",
      "আইডি",
      "শিক্ষার্থীর নাম",
      "ক্লাস",
      "রোল",
      "অভিভাবক",
      "মোবাইল",
      "টিউশন/ফি বকেয়া (৳)",
      "বোর্ডিং বকেয়া (৳)",
      "ট্রান্সপোর্ট বকেয়া (৳)",
      "সর্বমোট বকেয়া (৳)",
    ];
    const dataRows = result.rows.map((r, i) => [
      i + 1,
      r.student_code,
      r.name,
      r.class_name,
      r.roll_number,
      r.guardian_name,
      r.guardian_phone,
      r.tuition_due,
      r.boarding_due,
      r.transport_due,
      r.total_due,
    ]);
    const totalRow = [
      "",
      "",
      `মোট (${result.summary.students} জন)`,
      "",
      "",
      "",
      "",
      result.summary.tuition,
      result.summary.boarding,
      result.summary.transport,
      result.summary.grandTotal,
    ];
    exportToCSV({ filename: "due-fees-report", headers, rows: dataRows, totalRow });
  };

  const handlePrint = async () => {
    const result = await fetchAllForExport();
    if (!result || result.rows.length === 0) {
      if (result) toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
      return;
    }
    printHtmlReport({
      title: "বকেয়া ফি রিপোর্ট (Due Fees Report)",
      subtitle: `মোট বকেয়া শিক্ষার্থী: ${result.summary.students} জন`,
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা",
      madrasaAddress: currentMadrasa?.address || "",
      summaryItems: [
        { label: "বকেয়া শিক্ষার্থী", value: `${result.summary.students} জন` },
        { label: "টিউশন/একাডেমিক বকেয়া", value: formatBDT(result.summary.tuition) },
        { label: "বোর্ডিং বকেয়া", value: formatBDT(result.summary.boarding) },
        { label: "ট্রান্সপোর্ট বকেয়া", value: formatBDT(result.summary.transport) },
        { label: "সর্বমোট বকেয়া", value: formatBDT(result.summary.grandTotal) },
      ],
      columns: [
        { label: "ক্রম", align: "center" },
        { label: "আইডি" },
        { label: "শিক্ষার্থীর নাম" },
        { label: "ক্লাস ও রোল" },
        { label: "অভিভাবক ও ফোন" },
        { label: "টিউশন বকেয়া", align: "right" },
        { label: "বোর্ডিং বকেয়া", align: "right" },
        { label: "ট্রান্সপোর্ট বকেয়া", align: "right" },
        { label: "সর্বমোট বকেয়া", align: "right" },
      ],
      rows: result.rows.map((r, i) => [
        i + 1,
        r.student_code,
        r.name,
        `${r.class_name} (রোল: ${r.roll_number})`,
        `${r.guardian_name} (${r.guardian_phone})`,
        formatBDT(r.tuition_due),
        formatBDT(r.boarding_due),
        formatBDT(r.transport_due),
        formatBDT(r.total_due),
      ]),
    });
  };

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 flex items-center gap-3">
            <AlertCircle className="w-7 h-7 text-rose-600" />
            বকেয়া ফি রিপোর্ট
          </h1>

        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting || summary.students === 0}
            onClick={handlePrint}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#1C7D5A]" />
            রিপোর্ট প্রিন্ট
          </button>
          <button
            type="button"
            disabled={exporting || summary.students === 0}
            onClick={handleExportCSV}
            className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            CSV ডাউনলোড
          </button>
        </div>
      </div>

      {/* KPI Cards (Server-Aggregated) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-[8px] p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">বকেয়া শিক্ষার্থী</p>
            <p className="text-xl font-black text-slate-800 mt-1">{summary.students} জন</p>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[8px] p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">একাডেমিক / টিউশন</p>
            <p className="text-xl font-black text-amber-600 mt-1">{formatBDT(summary.tuition)}</p>
          </div>
          <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[8px] p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">বোর্ডিং বকেয়া</p>
            <p className="text-xl font-black text-indigo-600 mt-1">{formatBDT(summary.boarding)}</p>
          </div>
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[8px] p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">ট্রান্সপোর্ট বকেয়া</p>
            <p className="text-xl font-black text-sky-600 mt-1">{formatBDT(summary.transport)}</p>
          </div>
          <div className="w-10 h-10 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center">
            <Bus className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#123628] text-white rounded-[8px] p-4  border-[#1C7D5A] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-white/75">সর্বমোট বকেয়া</p>
            <p className="text-xl font-black text-[#F2B83B] mt-1">{formatBDT(summary.grandTotal)}</p>
          </div>
          <div className="w-10 h-10 bg-white/10 text-[#F2B83B] rounded-xl flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters (100% Server-Side) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => handleFilterChange(setSearchTerm)(e.target.value)}
            placeholder="ছাত্রের নাম, আইডি, রোল বা অভিভাবকের মোবাইল..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
          />
        </div>

        <select
          value={selectedClass}
          onChange={(e) => handleFilterChange(setSelectedClass)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          <option value="all">সকল ক্লাস</option>
          {classes.map((cls) => (
            <option key={cls._id || cls.id} value={cls._id || cls.id}>
              {cls.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={dueType}
            onChange={(e) => handleFilterChange(setDueType)(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল বকেয়ার ধরন</option>
            <option value="tuition">টিউশন / একাডেমিক ফি</option>
            <option value="boarding">বোর্ডিং বিল</option>
            <option value="transport">ট্রান্সপোর্ট বিল</option>
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              title="রিসেট"
              className="p-2 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-[8px] border border-slate-200 cursor-pointer shrink-0"
            >
              <FilterX className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A] mb-3" />
            <p className="text-sm font-bold text-slate-500">তথ্য লোড হচ্ছে...</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <AlertCircle className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-sm font-bold text-slate-500">
              কোনো বকেয়া শিক্ষার্থী পাওয়া যায়নি
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[980px]">
                <thead className="bg-[#f4f8f6] text-slate-700 text-[11px] uppercase font-black tracking-wider whitespace-nowrap">
                  <tr>
                    <th className="px-4 py-3.5">#</th>
                    <th className="px-4 py-3.5">শিক্ষার্থীর তথ্য</th>
                    <th className="px-4 py-3.5">ক্লাস ও রোল</th>
                    <th className="px-4 py-3.5">অভিভাবক ও ফোন</th>
                    <th className="px-4 py-3.5 text-right">টিউশন বকেয়া</th>
                    <th className="px-4 py-3.5 text-right">বোর্ডিং বকেয়া</th>
                    <th className="px-4 py-3.5 text-right">ট্রান্সপোর্ট বকেয়া</th>
                    <th className="px-4 py-3.5 text-right">সর্বমোট বকেয়া</th>
                    <th className="px-4 py-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row, idx) => {
                    const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                    return (
                      <tr key={row._id || row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 text-xs font-bold text-slate-400">#{serial}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{row.name}</div>
                          <div className="text-xs font-mono text-slate-400">ID: {row.student_code}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs font-bold text-slate-700">{row.class_name}</div>
                          <div className="text-[11px] text-slate-400">
                            {row.section_name ? `${row.section_name} • ` : ""}রোল: {row.roll_number}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-bold text-slate-700">{row.guardian_name}</div>
                          <div className="text-xs text-slate-500 inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {row.guardian_phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-amber-600">
                          {row.tuition_due > 0 ? formatBDT(row.tuition_due) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-indigo-600">
                          {row.boarding_due > 0 ? formatBDT(row.boarding_due) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-sky-600">
                          {row.transport_due > 0 ? formatBDT(row.transport_due) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap font-black text-rose-600">
                          {formatBDT(row.total_due)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              const stuId = row.student_id || row.id || row._id;
                              navigate("/admin/accounting/fees?tab=collect", {
                                state: {
                                  preselectedStudent: {
                                    id: stuId,
                                    student_id: stuId,
                                    student_code: row.student_code,
                                    full_name: row.name,
                                    class_name: row.class_name,
                                    section_name: row.section_name,
                                    roll_number: row.roll_number,
                                    guardian_phone: row.guardian_phone,
                                  },
                                },
                              });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#e8f5f0] hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white border border-[#1C7D5A]/25 rounded-[8px] text-xs font-bold transition-colors cursor-pointer"
                          >
                            আদায় করুন
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[#f8faf9] border-t-2 border-slate-200 text-sm font-black">
                  <tr>
                    <td colSpan="4" className="px-4 py-3 text-right text-slate-700">
                      সর্বমোট ({summary.students} জন শিক্ষার্থী):
                    </td>
                    <td className="px-4 py-3 text-right text-amber-600 whitespace-nowrap">
                      {formatBDT(summary.tuition)}
                    </td>
                    <td className="px-4 py-3 text-right text-indigo-600 whitespace-nowrap">
                      {formatBDT(summary.boarding)}
                    </td>
                    <td className="px-4 py-3 text-right text-sky-600 whitespace-nowrap">
                      {formatBDT(summary.transport)}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-600 whitespace-nowrap">
                      {formatBDT(summary.grandTotal)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <ServerPagination
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              onPageChange={(nextPage) => setCurrentPage(nextPage)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setCurrentPage(1);
              }}
              limitOptions={[15, 30, 50]}
              itemLabel="জন শিক্ষার্থী"
            />
          </>
        )}
      </div>
    </div>
  );
};

export default DueFeesReport;
