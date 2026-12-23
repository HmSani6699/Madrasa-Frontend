import { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  Search,
  Edit2,
  Trash2,
  X,
  Check,
  Loader2,
  Users,
  Bus,
  MapPin,
  Download,
  Wallet,
} from "lucide-react";
import { toast } from "react-hot-toast";
import transportService from "../../../services/transportService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import StudentAvatar from "../../../components/StudentAvatar";
import { toBnNumber } from "../../../utils/admissionHelpers";
import {
  TRIP_TYPES,
  TRIP_TYPE_BADGE,
  formatCurrency,
  getTodayDateStr,
} from "./transportConstants";
import TransportPageHeader from "./TransportPageHeader";
import TransportKpiCards from "./TransportKpiCards";

const TransportStudentsPage = ({
  embedded = false,
  onRefreshDashboard,
  openAddTrigger = 0,
}) => {
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [students, setStudents] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [routeFilter, setRouteFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [tripFilter, setTripFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Add Student Modal (server-paginated & filtered)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [admissionStudents, setAdmissionStudents] = useState([]);
  const [admPagination, setAdmPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [admPage, setAdmPage] = useState(1);
  const [loadingAdmission, setLoadingAdmission] = useState(false);
  const [admissionFilter, setAdmissionFilter] = useState("not-enrolled");
  const [admissionSearch, setAdmissionSearch] = useState("");
  const debouncedAdmSearch = useDebouncedValue(admissionSearch, 300);
  const [selectedIds, setSelectedIds] = useState([]);
  const [enrollForm, setEnrollForm] = useState({
    route_id: "",
    stoppage: "",
    trip_type: "Both",
    monthly_fee: 1000,
    waiver_percent: 0,
  });
  const [submittingEnroll, setSubmittingEnroll] = useState(false);

  // Edit Modal
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const activeFilterCount =
    (routeFilter !== "all" ? 1 : 0) +
    (classFilter !== "all" ? 1 : 0) +
    (tripFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  const fetchDashboard = useCallback(async () => {
    if (embedded) return;
    try {
      const dashRes = await transportService.getDashboard(getTodayDateStr());
      if (dashRes.success) setDashboard(dashRes.data);
    } catch {
      // non-blocking
    }
  }, [embedded]);

  const notifyDashboard = () => {
    fetchDashboard();
    onRefreshDashboard?.();
  };

  useEffect(() => {
    if (openAddTrigger > 0) {
      const firstActiveRoute = routes.find((r) => r.status === "Active") || routes[0];
      const firstStop = firstActiveRoute?.stops?.[0];
      setEnrollForm({
        route_id: firstActiveRoute?._id || "",
        stoppage: firstStop?.stop_name || "",
        trip_type: "Both",
        monthly_fee: firstStop?.monthly_fee ?? firstActiveRoute?.default_fee ?? 1000,
        waiver_percent: 0,
      });
      setSelectedIds([]);
      setAdmPage(1);
      setIsAddModalOpen(true);
    }
  }, [openAddTrigger, routes]);

  const fetchStudents = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await transportService.getTransportStudents(
          {
            route_id: routeFilter !== "all" ? routeFilter : undefined,
            class_name: classFilter !== "all" ? classFilter : undefined,
            trip_type: tripFilter !== "all" ? tripFilter : undefined,
            status: statusFilter !== "all" ? statusFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setStudents(res.data || []);
          if (Array.isArray(res.routes)) setRoutes(res.routes);
          if (Array.isArray(res.classes)) setClasses(res.classes);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("ট্রান্সপোর্ট ছাত্র তালিকা লোড ব্যর্থ হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [routeFilter, classFilter, tripFilter, statusFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchStudents(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchStudents]);

  const fetchAdmissionStudents = useCallback(
    async (signal) => {
      if (!isAddModalOpen) return;
      try {
        setLoadingAdmission(true);
        const res = await transportService.getAdmissionStudents(
          {
            filter: admissionFilter,
            search: debouncedAdmSearch || undefined,
            page: admPage,
            limit: 10,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setAdmissionStudents(res.data || []);
          if (res.pagination) setAdmPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("ভর্তি ছাত্রদের তালিকা লোড ব্যর্থ হয়েছে");
      } finally {
        setLoadingAdmission(false);
      }
    },
    [isAddModalOpen, admissionFilter, debouncedAdmSearch, admPage]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchAdmissionStudents(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchAdmissionStudents]);

  const openAddModal = () => {
    const firstActiveRoute = routes.find((r) => r.status === "Active") || routes[0];
    const firstStop = firstActiveRoute?.stops?.[0];
    setEnrollForm({
      route_id: firstActiveRoute?._id || "",
      stoppage: firstStop?.stop_name || "",
      trip_type: "Both",
      monthly_fee: firstStop?.monthly_fee ?? firstActiveRoute?.default_fee ?? 1000,
      waiver_percent: 0,
    });
    setSelectedIds([]);
    setAdmPage(1);
    setIsAddModalOpen(true);
  };

  const handleEnrollRouteChange = (routeId) => {
    const r = routes.find((rt) => String(rt._id) === String(routeId));
    const firstStop = r?.stops?.[0];
    setEnrollForm((prev) => ({
      ...prev,
      route_id: routeId,
      stoppage: firstStop?.stop_name || "",
      monthly_fee: firstStop?.monthly_fee ?? r?.default_fee ?? prev.monthly_fee,
    }));
  };

  const handleEnrollStopChange = (stopName) => {
    const r = routes.find((rt) => String(rt._id) === String(enrollForm.route_id));
    const st = r?.stops?.find((s) => s.stop_name === stopName);
    setEnrollForm((prev) => ({
      ...prev,
      stoppage: stopName,
      monthly_fee: st?.monthly_fee ?? r?.default_fee ?? prev.monthly_fee,
    }));
  };

  const handleBulkEnroll = async () => {
    if (selectedIds.length === 0) return toast.error("কমপক্ষে একজন ছাত্র নির্বাচন করুন");
    if (!enrollForm.route_id) return toast.error("একটি রুট নির্বাচন করুন");

    try {
      setSubmittingEnroll(true);
      const res = await transportService.bulkEnrollStudents({
        student_ids: selectedIds,
        ...enrollForm,
        monthly_fee: Number(enrollForm.monthly_fee || 0),
        waiver_percent: Number(enrollForm.waiver_percent || 0),
      });
      toast.success(res.message || "ছাত্রদের ট্রান্সপোর্টে যুক্ত করা হয়েছে");
      setIsAddModalOpen(false);
      setSelectedIds([]);
      fetchStudents();
      notifyDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || "যুক্ত করতে সমস্যা হয়েছে");
    } finally {
      setSubmittingEnroll(false);
    }
  };

  const openEditModal = (st) => {
    setEditingStudent(st);
    setEditForm({
      route_id: st.route_id || "",
      stoppage: st.stoppage || "",
      trip_type: st.trip_type || "Both",
      monthly_fee: st.monthly_fee ?? 0,
      waiver_percent: st.waiver_percent ?? 0,
      pickup_address: st.pickup_address || st.address || "",
      status: st.status || "Active",
      note: st.note || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingStudent || !editForm) return;
    try {
      setSavingEdit(true);
      await transportService.updateTransportStudent(editingStudent._id, {
        ...editForm,
        monthly_fee: Number(editForm.monthly_fee || 0),
        waiver_percent: Number(editForm.waiver_percent || 0),
      });
      toast.success("ছাত্রের ট্রান্সপোর্ট তথ্য আপডেট হয়েছে");
      setEditingStudent(null);
      fetchStudents();
      notifyDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || "আপডেট ব্যর্থ হয়েছে");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`${name} কে ট্রান্সপোর্ট থেকে সরাতে চান?`)) return;
    try {
      await transportService.deleteTransportStudent(id);
      toast.success("ছাত্রটি তালিকা থেকে সরানো হয়েছে");
      fetchStudents();
      notifyDashboard();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      const blob = await transportService.exportTransportStudentsCsv({
        route_id: routeFilter !== "all" ? routeFilter : undefined,
        class_name: classFilter !== "all" ? classFilter : undefined,
        trip_type: tripFilter !== "all" ? tripFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        search: debouncedSearch || undefined,
      });
      const url = URL.createObjectURL(new Blob([blob], { type: "text/csv;charset=utf-8;" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `transport-students-${getTodayDateStr()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("CSV ডাউনলোড হয়েছে");
    } catch {
      toast.error("CSV ডাউনলোড করতে সমস্যা হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const selectedEnrollRoute = routes.find((r) => String(r._id) === String(enrollForm.route_id));
  const selectedEditRoute = routes.find((r) => String(r._id) === String(editForm?.route_id));

  const kpiCards = [
    {
      title: "মোট পরিবহন ছাত্র",
      value: `${toBnNumber(dashboard?.studentsSummary?.total || 0)} জন`,
      subtitle: `নিষ্ক্রিয়: ${toBnNumber(dashboard?.studentsSummary?.inactive || 0)} জন`,
      icon: Users,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "উভয়মুখী (আসা+যাওয়া)",
      value: `${toBnNumber(dashboard?.studentsSummary?.bothWay || 0)} জন`,
      subtitle: `আসা: ${toBnNumber(dashboard?.studentsSummary?.pickupOnly || 0)} | যাওয়া: ${toBnNumber(
        dashboard?.studentsSummary?.dropOnly || 0
      )}`,
      icon: Bus,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "সক্রিয় রুট",
      value: `${toBnNumber(dashboard?.routesSummary?.active || 0)} টি`,
      subtitle: `সক্রিয় গাড়ি: ${toBnNumber(dashboard?.vehiclesSummary?.active || 0)} টি`,
      icon: MapPin,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
    },
    {
      title: "সম্ভাব্য মাসিক আয়",
      value: formatCurrency(dashboard?.studentsSummary?.expectedMonthlyFee),
      subtitle: `চলতি মাসে আদায়: ${formatCurrency(dashboard?.monthlyFinance?.collected)}`,
      icon: Wallet,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
  ];

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <>
          <TransportPageHeader
            title="ট্রান্সপোর্ট ছাত্র তালিকা ও রুট বরাদ্দ"
            subtitle="অ্যাডমিশন থেকে ছাত্রদের রুট, স্টপেজ ও মাসিক পরিবহন ফি নির্ধারণ করুন"
            icon={Users}
            expiryAlerts={dashboard?.expiryAlerts || []}
            rightActions={
              <button
                type="button"
                onClick={openAddModal}
                className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] rounded-[8px] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                ছাত্র যুক্ত করুন
              </button>
            }
          />

          <TransportKpiCards cards={kpiCards} />
        </>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Sharp Minimal Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="নাম, আইডি বা স্টপেজ খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <FilterDropdown
              activeCount={activeFilterCount}
              onReset={() => {
                setRouteFilter("all");
                setClassFilter("all");
                setTripFilter("all");
                setStatusFilter("all");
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
                  <option value="all">সকল রুট</option>
                  {routes.map((r) => (
                    <option key={r._id} value={r._id}>{r.route_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">শ্রেণি</label>
                <select
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">ট্রিপ ধরন</label>
                  <select
                    value={tripFilter}
                    onChange={(e) => {
                      setTripFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                  >
                    <option value="all">সকল ট্রিপ</option>
                    {TRIP_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">অবস্থা</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                  >
                    <option value="all">সকল অবস্থা</option>
                    <option value="Active">সক্রিয়</option>
                    <option value="Inactive">নিষ্ক্রিয়</option>
                  </select>
                </div>
              </div>
            </FilterDropdown>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={exporting || pagination.total === 0}
              className="h-10 px-3.5 bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              CSV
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
              <p className="text-sm text-slate-500">তালিকা লোড হচ্ছে...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="p-14 text-center">
              <Bus className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-600">কোনো ট্রান্সপোর্ট ছাত্র পাওয়া যায়নি</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                <tr className="whitespace-nowrap">
                  <th className="py-3.5 px-5">ছাত্রের তথ্য</th>
                  <th className="py-3.5 px-3">রুট ও স্টপেজ</th>
                  <th className="py-3.5 px-3">ট্রিপ ধরন</th>
                  <th className="py-3.5 px-3">মাসিক ফি</th>
                  <th className="py-3.5 px-3">অভিভাবক</th>
                  <th className="py-3.5 px-3">অবস্থা</th>
                  <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {students.map((st) => {
                  const tripBadge = TRIP_TYPE_BADGE[st.trip_type] || TRIP_TYPE_BADGE.Both;
                  return (
                    <tr key={st._id} className="hover:bg-slate-50/70 whitespace-nowrap">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar
                            photo={st.photo}
                            name={st.student_name}
                            seed={st.student_id || st.id}
                            sizeClass="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">{st.student_name}</div>
                            <div className="text-xs text-slate-500">
                              {st.class_name}
                              {st.section_name ? ` (${st.section_name})` : ""} • রোল: {st.roll_number || "—"} •{" "}
                              {st.student_code || "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-800">{st.route_name || "রুট নির্ধারিত নয়"}</div>
                        <div className="text-xs text-slate-500">
                          স্টপেজ: {st.stoppage || "—"} {st.vehicle_no ? `• ${st.vehicle_no}` : ""}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${tripBadge.className}`}>
                          {tripBadge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-extrabold text-[#1C7D5A]">{formatCurrency(st.net_monthly_fee)}</div>
                        {Number(st.waiver_percent || 0) > 0 && (
                          <div className="text-[11px] text-slate-400">
                            মূল: {formatCurrency(st.monthly_fee)} ({st.waiver_percent}% ছাড়)
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-600">
                        <div className="font-bold">{st.guardian_name || "—"}</div>
                        <div>{st.guardian_contact || "—"}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${st.status === "Active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                            }`}
                        >
                          {st.status === "Active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(st)}
                            className="p-1.5 text-slate-500 hover:text-[#1C7D5A] hover:bg-[#e8f5f0] rounded-lg cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(st._id, st.student_name)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Enroll Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <h3 className="text-base font-bold flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#F2B83B]" />
                অ্যাডমিশন থেকে ট্রান্সপোর্টে ছাত্র যুক্ত করুন
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="bg-[#f4f8f6] border border-slate-200/80 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">রুট *</label>
                  <select
                    value={enrollForm.route_id}
                    onChange={(e) => handleEnrollRouteChange(e.target.value)}
                    className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold"
                  >
                    <option value="">রুট বেছে নিন</option>
                    {routes.map((r) => (
                      <option key={r._id} value={r._id}>{r.route_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">স্টপেজ</label>
                  {selectedEnrollRoute?.stops?.length > 0 ? (
                    <select
                      value={enrollForm.stoppage}
                      onChange={(e) => handleEnrollStopChange(e.target.value)}
                      className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold"
                    >
                      <option value="">স্টপেজ বেছে নিন</option>
                      {selectedEnrollRoute.stops.map((s, idx) => (
                        <option key={idx} value={s.stop_name}>
                          {s.stop_name} ({formatCurrency(s.monthly_fee)})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={enrollForm.stoppage}
                      onChange={(e) => setEnrollForm({ ...enrollForm, stoppage: e.target.value })}
                      placeholder="স্টপেজের নাম"
                      className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs"
                    />
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ট্রিপ ধরন</label>
                  <select
                    value={enrollForm.trip_type}
                    onChange={(e) => setEnrollForm({ ...enrollForm, trip_type: e.target.value })}
                    className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold"
                  >
                    {TRIP_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">মাসিক ফি (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={enrollForm.monthly_fee}
                    onChange={(e) => setEnrollForm({ ...enrollForm, monthly_fee: e.target.value })}
                    className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ছাড় (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={enrollForm.waiver_percent}
                    onChange={(e) => setEnrollForm({ ...enrollForm, waiver_percent: e.target.value })}
                    className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-bold"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={admissionSearch}
                    onChange={(e) => {
                      setAdmissionSearch(e.target.value);
                      setAdmPage(1);
                    }}
                    placeholder="ছাত্রের নাম, রোল বা আইডি খুঁজুন..."
                    className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <FilterDropdown
                  activeCount={admissionFilter !== "not-enrolled" ? 1 : 0}
                  onReset={() => {
                    setAdmissionFilter("not-enrolled");
                    setAdmPage(1);
                  }}
                >
                  <div>
                    <label className="text-xs font-bold text-slate-600 mb-1.5 block">ছাত্রের তালিকা</label>
                    <select
                      value={admissionFilter}
                      onChange={(e) => {
                        setAdmissionFilter(e.target.value);
                        setAdmPage(1);
                      }}
                      className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                    >
                      <option value="not-enrolled">এখনো যুক্ত হয়নি</option>
                      <option value="non-residential">অনাবাসিক ছাত্র</option>
                      <option value="all">সকল ছাত্র</option>
                    </select>
                  </div>
                </FilterDropdown>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="divide-y divide-slate-100">
                  {loadingAdmission ? (
                    <div className="p-8 text-center">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#1C7D5A]" />
                    </div>
                  ) : admissionStudents.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">কোনো ছাত্র পাওয়া যায়নি</div>
                  ) : (
                    admissionStudents.map((st) => {
                      const checked = selectedIds.includes(st._id);
                      return (
                        <label
                          key={st._id}
                          className={`flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-slate-50 ${checked ? "bg-[#e8f5f0]" : ""
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(st._id)
                                    ? prev.filter((id) => id !== st._id)
                                    : [...prev, st._id]
                                )
                              }
                              className="w-4 h-4 accent-[#1C7D5A]"
                            />
                            <StudentAvatar
                              photo={st.photo}
                              name={st.name}
                              seed={st.id}
                              sizeClass="w-8 h-8"
                              textClass="text-[11px]"
                            />
                            <div>
                              <div className="text-sm font-bold text-slate-800">{st.name}</div>
                              <div className="text-xs text-slate-500">
                                {st.class_name} • রোল: {st.roll_number || "—"} • {st.address || "—"}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs">
                            {st.is_enrolled && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                                যুক্ত আছে ({st.route_name})
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <ServerPagination
                  page={admPagination.page}
                  limit={admPagination.limit}
                  total={admPagination.total}
                  totalPages={admPagination.totalPages}
                  onPageChange={setAdmPage}
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-bold text-[#123628]">
                নির্বাচিত: {toBnNumber(selectedIds.length)} জন
              </span>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-[8px] text-sm font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleBulkEnroll}
                  disabled={submittingEnroll || selectedIds.length === 0}
                  className="px-5 py-2 rounded-[8px] text-sm font-bold bg-[#1C7D5A] text-white hover:bg-[#16674a] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submittingEnroll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  যুক্ত করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingStudent && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">{editingStudent.student_name} — সম্পাদনা</h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">রুট</label>
                  <select
                    value={editForm.route_id}
                    onChange={(e) => {
                      const r = routes.find((rt) => String(rt._id) === String(e.target.value));
                      const firstStop = r?.stops?.[0];
                      setEditForm({
                        ...editForm,
                        route_id: e.target.value,
                        stoppage: firstStop?.stop_name || editForm.stoppage,
                        monthly_fee: firstStop?.monthly_fee ?? r?.default_fee ?? editForm.monthly_fee,
                      });
                    }}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="">রুট বেছে নিন</option>
                    {routes.map((r) => (
                      <option key={r._id} value={r._id}>{r.route_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">স্টপেজ</label>
                  {selectedEditRoute?.stops?.length > 0 ? (
                    <select
                      value={editForm.stoppage}
                      onChange={(e) => {
                        const st = selectedEditRoute.stops.find((s) => s.stop_name === e.target.value);
                        setEditForm({
                          ...editForm,
                          stoppage: e.target.value,
                          monthly_fee: st?.monthly_fee ?? editForm.monthly_fee,
                        });
                      }}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                    >
                      <option value="">স্টপেজ বেছে নিন</option>
                      {selectedEditRoute.stops.map((s, idx) => (
                        <option key={idx} value={s.stop_name}>
                          {s.stop_name} ({formatCurrency(s.monthly_fee)})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={editForm.stoppage}
                      onChange={(e) => setEditForm({ ...editForm, stoppage: e.target.value })}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                    />
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ট্রিপ ধরন</label>
                  <select
                    value={editForm.trip_type}
                    onChange={(e) => setEditForm({ ...editForm, trip_type: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    {TRIP_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">অবস্থা</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="Active">সক্রিয়</option>
                    <option value="Inactive">নিষ্ক্রিয়</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">মাসিক ফি (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.monthly_fee}
                    onChange={(e) => setEditForm({ ...editForm, monthly_fee: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ছাড় (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editForm.waiver_percent}
                    onChange={(e) => setEditForm({ ...editForm, waiver_percent: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">পিকআপ ঠিকানা</label>
                <input
                  value={editForm.pickup_address}
                  onChange={(e) => setEditForm({ ...editForm, pickup_address: e.target.value })}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 rounded-[8px] text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-[8px] text-sm font-bold bg-[#1C7D5A] text-white hover:bg-[#16674a] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                  আপডেট করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransportStudentsPage;
