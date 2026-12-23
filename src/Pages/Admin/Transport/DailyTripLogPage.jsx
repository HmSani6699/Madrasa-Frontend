import { useState, useEffect, useCallback } from "react";
import {
  ClipboardList,
  Search,
  Bus,
  XCircle,
  Clock,
  Loader2,
  Printer,
  Sunrise,
  Sunset,
  Calendar,
} from "lucide-react";
import { toast } from "react-hot-toast";
import transportService from "../../../services/transportService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import StudentAvatar from "../../../components/StudentAvatar";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { TRIP_STATUS_OPTIONS, getTodayDateStr } from "./transportConstants";
import TransportPageHeader from "./TransportPageHeader";
import TransportKpiCards from "./TransportKpiCards";

const DailyTripLogPage = ({ embedded = false }) => {
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [routeFilter, setRouteFilter] = useState("all");
  const [tripStatusFilter, setTripStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);

  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [roster, setRoster] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [summary, setSummary] = useState({
    total: 0,
    pickupBoarded: 0,
    pickupDropped: 0,
    pickupAbsent: 0,
    returnBoarded: 0,
    returnDropped: 0,
    returnAbsent: 0,
  });

  const activeFilterCount = (routeFilter !== "all" ? 1 : 0) + (tripStatusFilter !== "all" ? 1 : 0);

  const fetchTrips = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await transportService.getDailyTrips(
          {
            date: selectedDate,
            route_id: routeFilter !== "all" ? routeFilter : undefined,
            trip_status: tripStatusFilter !== "all" ? tripStatusFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setRoster(res.data?.roster || []);
          if (Array.isArray(res.data?.routes)) setRoutes(res.data.routes);
          setSummary(res.data?.summary || {});
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("দৈনিক ট্রিপ তথ্য লোড ব্যর্থ হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [selectedDate, routeFilter, tripStatusFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchTrips(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchTrips]);

  const handleStatusChange = async (studentId, trip, status) => {
    try {
      await transportService.updateTripStatus({
        date: selectedDate,
        student_id: studentId,
        trip,
        status,
      });
      fetchTrips();
    } catch {
      toast.error("স্ট্যাটাস আপডেট ব্যর্থ হয়েছে");
    }
  };

  const handleBulkStatus = async (trip, status) => {
    try {
      const res = await transportService.bulkUpdateTripStatus({
        date: selectedDate,
        route_id: routeFilter !== "all" ? routeFilter : undefined,
        trip,
        status,
      });
      toast.success(res.message || "সবার স্ট্যাটাস আপডেট হয়েছে");
      fetchTrips();
    } catch {
      toast.error("বাল্ক আপডেট ব্যর্থ হয়েছে");
    }
  };

  const kpiCards = [
    {
      title: "মোট নির্ধারিত ছাত্র",
      value: `${toBnNumber(summary.total || 0)} জন`,
      subtitle: `তারিখ: ${selectedDate}`,
      icon: Bus,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "সকাল পিকআপ",
      value: `${toBnNumber((summary.pickupBoarded || 0) + (summary.pickupDropped || 0))} জন`,
      subtitle: `গাড়িতে: ${toBnNumber(summary.pickupBoarded || 0)} | পৌঁছেছে: ${toBnNumber(summary.pickupDropped || 0)}`,
      icon: Sunrise,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
    {
      title: "বিকাল রিটার্ন",
      value: `${toBnNumber((summary.returnBoarded || 0) + (summary.returnDropped || 0))} জন`,
      subtitle: `গাড়িতে: ${toBnNumber(summary.returnBoarded || 0)} | বাসায়: ${toBnNumber(summary.returnDropped || 0)}`,
      icon: Sunset,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "অনুপস্থিত",
      value: `${toBnNumber(summary.pickupAbsent || 0)} / ${toBnNumber(summary.returnAbsent || 0)}`,
      subtitle: "সকাল / বিকাল",
      icon: XCircle,
      color: "text-rose-600",
      bg: "bg-[#feecec]",
    },
  ];

  const getBadgeStyle = (val) =>
    TRIP_STATUS_OPTIONS.find((o) => o.value === val)?.className ||
    "bg-slate-100 text-slate-600 border-slate-200";

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <>
          <TransportPageHeader
            title="দৈনিক পিকআপ ও ড্রপ ট্রিপ লগ"
            subtitle="সকালের পিকআপ এবং বিকালের রিটার্ন ট্রিপে প্রতিটি ছাত্রের অবস্থান রেকর্ড করুন"
            icon={ClipboardList}
            rightActions={
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 bg-white/15 hover:bg-white/25 border border-white/25 text-white rounded-[8px] text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer print:hidden"
              >
                <Printer className="w-4 h-4" />
                প্রিন্ট
              </button>
            }
          />

          <TransportKpiCards cards={kpiCards} />
        </>
      )}

      {embedded && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiCards.map((c) => (
            <div key={c.title} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-500">{c.title}</p>
                <p className="text-lg font-black text-slate-900 leading-tight mt-0.5">{c.value}</p>
              </div>
              <div className={`w-9 h-9 rounded-xl ${c.bg} ${c.color} flex items-center justify-center shrink-0`}>
                <c.icon className="w-4 h-4" />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Sharp Minimal Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="নাম, আইডি বা স্টপেজ খুঁজুন..."
                className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="h-10 flex items-center gap-2 px-3 bg-slate-50 border border-slate-200 rounded-[8px]">
                <Calendar className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setPage(1);
                  }}
                  className="text-sm font-bold text-[#123628] bg-transparent focus:outline-none cursor-pointer"
                />
              </div>

              <FilterDropdown
                activeCount={activeFilterCount}
                onReset={() => {
                  setRouteFilter("all");
                  setTripStatusFilter("all");
                  setPage(1);
                }}
              >
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">রুট</label>
                  <select
                    value={routeFilter}
                    onChange={(e) => {
                      setRouteFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                  >
                    <option value="all">সকল সক্রিয় রুট</option>
                    {routes.map((r) => (
                      <option key={r._id} value={r._id}>{r.route_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">ট্রিপ অবস্থা</label>
                  <select
                    value={tripStatusFilter}
                    onChange={(e) => {
                      setTripStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                  >
                    <option value="all">সকল অবস্থা</option>
                    <optgroup label="সকাল পিকআপ">
                      <option value="pickup:pending">অপেক্ষমান</option>
                      <option value="pickup:boarded">গাড়িতে উঠেছে</option>
                      <option value="pickup:dropped">পৌঁছে গেছে</option>
                      <option value="pickup:absent">অনুপস্থিত</option>
                    </optgroup>
                    <optgroup label="বিকাল রিটার্ন">
                      <option value="return:pending">অপেক্ষমান</option>
                      <option value="return:boarded">গাড়িতে উঠেছে</option>
                      <option value="return:dropped">বাসায় পৌঁছেছে</option>
                      <option value="return:absent">অনুপস্থিত</option>
                    </optgroup>
                  </select>
                </div>
              </FilterDropdown>
            </div>
          </div>

          {/* Quick Bulk Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-400">দ্রুত আপডেট:</span>
            <button
              type="button"
              onClick={() => handleBulkStatus("pickup", "boarded")}
              className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
            >
              সকাল: গাড়িতে উঠেছে
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatus("pickup", "dropped")}
              className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
            >
              সকাল: পৌঁছেছে
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatus("return", "boarded")}
              className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer"
            >
              বিকাল: রিটার্নে উঠেছে
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatus("return", "dropped")}
              className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 hover:bg-teal-100 text-[11px] font-bold cursor-pointer"
            >
              বিকাল: বাসায় পৌঁছেছে
            </button>
          </div>
        </div>

        {fetching && !initialLoading && (
          <div className="h-0.5 w-full bg-[#e8f5f0] overflow-hidden">
            <div className="h-full w-1/3 bg-[#1C7D5A] animate-pulse rounded-full" />
          </div>
        )}

        <div className={`overflow-x-auto transition-opacity ${fetching && !initialLoading ? "opacity-65" : ""}`}>
          {initialLoading ? (
            <div className="p-14 text-center">
              <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#1C7D5A] mb-2" />
              <p className="text-sm text-slate-500">ট্রিপ তালিকা লোড হচ্ছে...</p>
            </div>
          ) : roster.length === 0 ? (
            <div className="p-14 text-center">
              <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-600">কোনো সক্রিয় ছাত্র পাওয়া যায়নি</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                <tr className="whitespace-nowrap">
                  <th className="py-3.5 px-5">ছাত্র ও শ্রেণি</th>
                  <th className="py-3.5 px-3">রুট ও স্টপেজ</th>
                  <th className="py-3.5 px-3">অভিভাবক ফোন</th>
                  <th className="py-3.5 px-3">সকাল পিকআপ</th>
                  <th className="py-3.5 px-5">বিকাল রিটার্ন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {roster.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70 whitespace-nowrap">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <StudentAvatar
                          photo={r.photo}
                          name={r.student_name}
                          seed={r.student_id}
                          sizeClass="w-9 h-9"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{r.student_name}</div>
                          <div className="text-xs text-slate-500">
                            {r.class_name} • রোল: {r.roll_number || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-700">{r.route_name || "—"}</div>
                      <div className="text-xs text-slate-500">
                        {r.stoppage || "—"} {r.vehicle_no ? `(${r.vehicle_no})` : ""}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-bold text-slate-600">
                      {r.guardian_contact || "—"}
                    </td>
                    <td className="py-3.5 px-3">
                      {r.trip_type === "Drop" ? (
                        <span className="text-xs text-slate-400">শুধু যাওয়া</span>
                      ) : (
                        <select
                          value={r.pickup_status}
                          onChange={(e) => handleStatusChange(r.student_id, "pickup", e.target.value)}
                          className={`px-2.5 py-1 rounded-[8px] text-xs font-bold border outline-none cursor-pointer ${getBadgeStyle(
                            r.pickup_status
                          )}`}
                        >
                          {TRIP_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3.5 px-5">
                      {r.trip_type === "Pickup" ? (
                        <span className="text-xs text-slate-400">শুধু আসা</span>
                      ) : (
                        <select
                          value={r.return_status}
                          onChange={(e) => handleStatusChange(r.student_id, "return", e.target.value)}
                          className={`px-2.5 py-1 rounded-[8px] text-xs font-bold border outline-none cursor-pointer ${getBadgeStyle(
                            r.return_status
                          )}`}
                        >
                          {TRIP_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <ServerPagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
};

export default DailyTripLogPage;
