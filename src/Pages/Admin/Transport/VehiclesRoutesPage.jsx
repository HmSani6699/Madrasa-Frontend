import { useState, useEffect, useCallback } from "react";
import {
  Bus,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  X,
  Loader2,
  Phone,
  Users,
  Clock,
  Search,
  CheckCircle2,
  Wallet,
} from "lucide-react";
import { toast } from "react-hot-toast";
import transportService from "../../../services/transportService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import { toBnNumber } from "../../../utils/admissionHelpers";
import {
  VEHICLE_TYPES,
  VEHICLE_STATUS_BADGE,
  formatCurrency,
  getTodayDateStr,
} from "./transportConstants";
import TransportPageHeader from "./TransportPageHeader";
import TransportKpiCards from "./TransportKpiCards";

const emptyVehicleForm = {
  vehicle_no: "",
  vehicle_name: "",
  vehicle_type: "Van",
  seat_capacity: 14,
  driver_name: "",
  driver_phone: "",
  driver_license: "",
  helper_name: "",
  helper_phone: "",
  fitness_expiry: "",
  tax_token_expiry: "",
  insurance_expiry: "",
  status: "Active",
  note: "",
};

const emptyRouteForm = {
  route_name: "",
  route_code: "",
  vehicle_id: "",
  start_point: "",
  end_point: "মাদ্রাসা ক্যাম্পাস",
  morning_start_time: "07:00",
  afternoon_return_time: "16:30",
  default_fee: 1000,
  stops: [{ stop_name: "", pickup_time: "07:15", drop_time: "16:45", monthly_fee: 1000, landmark: "" }],
  status: "Active",
  note: "",
};

const VehiclesRoutesPage = ({
  embedded = false,
  onRefreshDashboard,
  openAddVehicleTrigger = 0,
  openAddRouteTrigger = 0,
}) => {
  const [activeTab, setActiveTab] = useState("routes");
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);

  const [dashboard, setDashboard] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [routePagination, setRoutePagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [routePage, setRoutePage] = useState(1);

  const [vehicles, setVehicles] = useState([]);
  const [vehicleOptions, setVehicleOptions] = useState([]);
  const [vehiclePagination, setVehiclePagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [vehiclePage, setVehiclePage] = useState(1);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState("all");

  // Modals
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [vehicleForm, setVehicleForm] = useState(emptyVehicleForm);
  const [savingVehicle, setSavingVehicle] = useState(false);

  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState(null);
  const [routeForm, setRouteForm] = useState(emptyRouteForm);
  const [savingRoute, setSavingRoute] = useState(false);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (activeTab === "vehicles" && vehicleTypeFilter !== "all" ? 1 : 0);

  const fetchDashboard = useCallback(async () => {
    if (embedded) return;
    try {
      const dashRes = await transportService.getDashboard(getTodayDateStr());
      if (dashRes.success) setDashboard(dashRes.data);
    } catch {
      // non-blocking
    }
  }, [embedded]);

  const fetchActiveList = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const cfg = signal ? { signal } : {};
        if (activeTab === "routes") {
          const res = await transportService.getRoutes(
            {
              search: debouncedSearch || undefined,
              status: statusFilter !== "all" ? statusFilter : undefined,
              page: routePage,
              limit: 10,
            },
            cfg
          );
          if (res.success) {
            setRoutes(res.data || []);
            if (Array.isArray(res.vehicles)) setVehicleOptions(res.vehicles);
            if (res.pagination) setRoutePagination(res.pagination);
          }
        } else {
          const res = await transportService.getVehicles(
            {
              search: debouncedSearch || undefined,
              status: statusFilter !== "all" ? statusFilter : undefined,
              vehicle_type: vehicleTypeFilter !== "all" ? vehicleTypeFilter : undefined,
              page: vehiclePage,
              limit: 15,
            },
            cfg
          );
          if (res.success) {
            setVehicles(res.data || []);
            if (res.pagination) setVehiclePagination(res.pagination);
          }
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("ট্রান্সপোর্ট তথ্য লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [activeTab, debouncedSearch, statusFilter, vehicleTypeFilter, routePage, vehiclePage]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchActiveList(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchActiveList]);

  const refreshAll = () => {
    fetchDashboard();
    fetchActiveList();
    onRefreshDashboard?.();
  };

  useEffect(() => {
    if (openAddVehicleTrigger > 0) {
      setEditingVehicleId(null);
      setVehicleForm(emptyVehicleForm);
      setIsVehicleModalOpen(true);
    }
  }, [openAddVehicleTrigger]);

  useEffect(() => {
    if (openAddRouteTrigger > 0) {
      setEditingRouteId(null);
      setRouteForm({
        ...emptyRouteForm,
        vehicle_id: vehicleOptions.find((v) => v.status === "Active")?._id || "",
      });
      setIsRouteModalOpen(true);
    }
  }, [openAddRouteTrigger, vehicleOptions]);

  const openAddVehicle = () => {
    setEditingVehicleId(null);
    setVehicleForm(emptyVehicleForm);
    setIsVehicleModalOpen(true);
  };

  const openEditVehicle = (v) => {
    setEditingVehicleId(v._id);
    setVehicleForm({
      vehicle_no: v.vehicle_no || "",
      vehicle_name: v.vehicle_name || "",
      vehicle_type: v.vehicle_type || "Van",
      seat_capacity: v.seat_capacity || 14,
      driver_name: v.driver_name || "",
      driver_phone: v.driver_phone || "",
      driver_license: v.driver_license || "",
      helper_name: v.helper_name || "",
      helper_phone: v.helper_phone || "",
      fitness_expiry: v.fitness_expiry || "",
      tax_token_expiry: v.tax_token_expiry || "",
      insurance_expiry: v.insurance_expiry || "",
      status: v.status || "Active",
      note: v.note || "",
    });
    setIsVehicleModalOpen(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      setSavingVehicle(true);
      const payload = { ...vehicleForm, seat_capacity: Number(vehicleForm.seat_capacity || 14) };
      if (editingVehicleId) {
        await transportService.updateVehicle(editingVehicleId, payload);
        toast.success("গাড়ির তথ্য আপডেট হয়েছে");
      } else {
        await transportService.createVehicle(payload);
        toast.success("নতুন গাড়ি যুক্ত হয়েছে");
      }
      setIsVehicleModalOpen(false);
      refreshAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleDeleteVehicle = async (id, no) => {
    if (!window.confirm(`${no} গাড়িটি কি মুছে ফেলতে চান?`)) return;
    try {
      await transportService.deleteVehicle(id);
      toast.success("গাড়ি মুছে ফেলা হয়েছে");
      refreshAll();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const openAddRoute = () => {
    setEditingRouteId(null);
    setRouteForm({
      ...emptyRouteForm,
      vehicle_id: vehicleOptions.find((v) => v.status === "Active")?._id || "",
    });
    setIsRouteModalOpen(true);
  };

  const openEditRoute = (r) => {
    setEditingRouteId(r._id);
    setRouteForm({
      route_name: r.route_name || "",
      route_code: r.route_code || "",
      vehicle_id: r.vehicle_id || "",
      start_point: r.start_point || "",
      end_point: r.end_point || "মাদ্রাসা ক্যাম্পাস",
      morning_start_time: r.morning_start_time || "07:00",
      afternoon_return_time: r.afternoon_return_time || "16:30",
      default_fee: r.default_fee ?? 1000,
      stops:
        r.stops && r.stops.length > 0
          ? r.stops
          : [{ stop_name: "", pickup_time: "07:15", drop_time: "16:45", monthly_fee: r.default_fee ?? 1000, landmark: "" }],
      status: r.status || "Active",
      note: r.note || "",
    });
    setIsRouteModalOpen(true);
  };

  const handleAddStopRow = () => {
    setRouteForm((prev) => ({
      ...prev,
      stops: [
        ...prev.stops,
        { stop_name: "", pickup_time: "", drop_time: "", monthly_fee: Number(prev.default_fee || 0), landmark: "" },
      ],
    }));
  };

  const handleStopChange = (idx, field, val) => {
    setRouteForm((prev) => ({
      ...prev,
      stops: prev.stops.map((s, i) => (i === idx ? { ...s, [field]: val } : s)),
    }));
  };

  const handleRemoveStopRow = (idx) => {
    setRouteForm((prev) => ({
      ...prev,
      stops: prev.stops.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    const cleanedStops = (routeForm.stops || [])
      .filter((s) => s.stop_name && s.stop_name.trim())
      .map((s) => ({
        stop_name: s.stop_name.trim(),
        pickup_time: s.pickup_time || "",
        drop_time: s.drop_time || "",
        monthly_fee: Number(s.monthly_fee ?? routeForm.default_fee ?? 0),
        landmark: s.landmark || "",
      }));

    try {
      setSavingRoute(true);
      const payload = { ...routeForm, default_fee: Number(routeForm.default_fee || 0), stops: cleanedStops };
      if (editingRouteId) {
        await transportService.updateRoute(editingRouteId, payload);
        toast.success("রুটের তথ্য আপডেট হয়েছে");
      } else {
        await transportService.createRoute(payload);
        toast.success("নতুন রুট তৈরি হয়েছে");
      }
      setIsRouteModalOpen(false);
      refreshAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "রুট সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSavingRoute(false);
    }
  };

  const handleDeleteRoute = async (id, name) => {
    if (!window.confirm(`${name} রুটটি কি মুছে ফেলতে চান?`)) return;
    try {
      await transportService.deleteRoute(id);
      toast.success("রুট মুছে ফেলা হয়েছে");
      refreshAll();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const kpiCards = [
    {
      title: "সক্রিয় গাড়ি",
      value: `${toBnNumber(dashboard?.vehiclesSummary?.active || 0)} / ${toBnNumber(
        dashboard?.vehiclesSummary?.total || 0
      )}`,
      subtitle: `মোট আসন: ${toBnNumber(dashboard?.vehiclesSummary?.totalSeats || 0)} জন`,
      icon: Bus,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "সক্রিয় রুট",
      value: `${toBnNumber(dashboard?.routesSummary?.active || 0)} টি`,
      subtitle: `মোট রুট: ${toBnNumber(dashboard?.routesSummary?.total || 0)} টি`,
      icon: MapPin,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "পরিবহন ছাত্র",
      value: `${toBnNumber(dashboard?.studentsSummary?.total || 0)} জন`,
      subtitle: `সম্ভাব্য ফি: ${formatCurrency(dashboard?.studentsSummary?.expectedMonthlyFee)}`,
      icon: Users,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
    },
    {
      title: "চলতি মাসের ব্যালেন্স",
      value: formatCurrency(dashboard?.monthlyFinance?.balance),
      subtitle: `আদায়: ${formatCurrency(dashboard?.monthlyFinance?.collected)} | খরচ: ${formatCurrency(
        dashboard?.monthlyFinance?.expense
      )}`,
      icon: Wallet,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
  ];

  const switchTab = (nextTab) => {
    setActiveTab(nextTab);
    setStatusFilter("all");
    setVehicleTypeFilter("all");
  };

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <>
          <TransportPageHeader
            title="গাড়ি, ড্রাইভার ও রুট ম্যানেজমেন্ট"
            subtitle="মাদ্রাসার গাড়ি, চালকের তথ্য, রুট, স্টপেজ ও এলাকাভিত্তিক ভাড়া নির্ধারণ করুন"
            icon={Bus}
            expiryAlerts={dashboard?.expiryAlerts || []}
            rightActions={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openAddVehicle}
                  className="h-10 px-4 bg-white/15 hover:bg-white/25 border border-white/25 text-white rounded-[8px] text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  নতুন গাড়ি
                </button>
                <button
                  type="button"
                  onClick={openAddRoute}
                  className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] rounded-[8px] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  নতুন রুট
                </button>
              </div>
            }
          />

          <TransportKpiCards cards={kpiCards} />
        </>
      )}

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Sharp Minimal Toolbar: Segmented Tabs + Search + Filter Dropdown */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 gap-1 self-start">
            <button
              type="button"
              onClick={() => switchTab("routes")}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "routes"
                  ? "bg-white text-[#123628] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" />
              রুট ও স্টপেজ ({toBnNumber(routePagination.total)})
            </button>
            <button
              type="button"
              onClick={() => switchTab("vehicles")}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "vehicles"
                  ? "bg-white text-[#123628] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Bus className="w-3.5 h-3.5 text-[#1C7D5A]" />
              গাড়ি ও ড্রাইভার ({toBnNumber(vehiclePagination.total || vehicleOptions.length)})
            </button>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setRoutePage(1);
                  setVehiclePage(1);
                }}
                placeholder={activeTab === "routes" ? "রুট বা এলাকা খুঁজুন..." : "গাড়ি বা ড্রাইভার খুঁজুন..."}
                className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <FilterDropdown
              activeCount={activeFilterCount}
              onReset={() => {
                setStatusFilter("all");
                setVehicleTypeFilter("all");
                setRoutePage(1);
                setVehiclePage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">অবস্থা (Status)</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setRoutePage(1);
                    setVehiclePage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                >
                  <option value="all">সকল অবস্থা</option>
                  <option value="Active">সক্রিয় (Active)</option>
                  {activeTab === "vehicles" && <option value="Maintenance">মেরামতাধীন</option>}
                  <option value="Inactive">বন্ধ (Inactive)</option>
                </select>
              </div>
              {activeTab === "vehicles" && (
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">গাড়ির ধরন</label>
                  <select
                    value={vehicleTypeFilter}
                    onChange={(e) => {
                      setVehicleTypeFilter(e.target.value);
                      setVehiclePage(1);
                    }}
                    className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                  >
                    <option value="all">সকল ধরন</option>
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </FilterDropdown>
          </div>
        </div>

        {fetching && !initialLoading && (
          <div className="h-0.5 w-full bg-[#e8f5f0] overflow-hidden">
            <div className="h-full w-1/3 bg-[#1C7D5A] animate-pulse rounded-full" />
          </div>
        )}

        {/* Body */}
        <div className={`transition-opacity ${fetching && !initialLoading ? "opacity-65" : ""}`}>
          {initialLoading ? (
            <div className="p-14 text-center">
              <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#1C7D5A] mb-2" />
              <p className="text-sm text-slate-500">তথ্য লোড হচ্ছে...</p>
            </div>
          ) : activeTab === "routes" ? (
            routes.length === 0 ? (
              <div className="p-14 text-center">
                <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-600">কোনো রুট পাওয়া যায়নি</p>
              </div>
            ) : (
              <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {routes.map((r) => (
                  <div
                    key={r._id}
                    className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 hover:border-[#1C7D5A]/40 transition-all space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {r.route_code && (
                            <span className="px-2 py-0.5 rounded-md bg-[#e8f5f0] text-[#123628] text-xs font-extrabold">
                              {r.route_code}
                            </span>
                          )}
                          <h3 className="text-base font-extrabold text-slate-800">{r.route_name}</h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              r.status === "Active"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {r.status === "Active" ? "সক্রিয়" : "বন্ধ"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 font-medium">
                          {r.start_point || "শুরু"} → {r.end_point || "মাদ্রাসা"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditRoute(r)}
                          className="p-1.5 text-slate-500 hover:text-[#1C7D5A] hover:bg-[#e8f5f0] rounded-lg cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoute(r._id, r.route_name)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-[#f4f8f6] p-3 rounded-xl">
                      <div>
                        <span className="text-slate-400 block font-semibold">গাড়ি</span>
                        <span className="font-bold text-slate-800">{r.vehicle_no || "নির্ধারিত নয়"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-semibold">ড্রাইভার</span>
                        <span className="font-bold text-slate-800">{r.driver_name || "—"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-semibold">ছাত্র / আসন</span>
                        <span className="font-extrabold text-[#1C7D5A]">
                          {toBnNumber(r.assigned_students_count || 0)} / {r.seat_capacity ? toBnNumber(r.seat_capacity) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-semibold">সকাল ছাড়া</span>
                        <span className="font-bold text-slate-700">{r.morning_start_time || "—"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-semibold">বিকাল রিটার্ন</span>
                        <span className="font-bold text-slate-700">{r.afternoon_return_time || "—"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-semibold">বেস ভাড়া</span>
                        <span className="font-extrabold text-[#123628]">{formatCurrency(r.default_fee)}</span>
                      </div>
                    </div>

                    {r.stops?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {r.stops.map((st, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-700 font-semibold"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1C7D5A]" />
                            {st.stop_name}
                            {st.pickup_time && <span className="text-slate-400">({st.pickup_time})</span>}
                            <span className="text-[#1C7D5A] font-extrabold">{formatCurrency(st.monthly_fee)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : vehicles.length === 0 ? (
            <div className="p-14 text-center">
              <Bus className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-600">কোনো গাড়ি পাওয়া যায়নি</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                  <tr>
                    <th className="py-3.5 px-5">গাড়ির নম্বর ও ধরন</th>
                    <th className="py-3.5 px-3">আসন</th>
                    <th className="py-3.5 px-3">ড্রাইভার ও হেল্পার</th>
                    <th className="py-3.5 px-3">রুট</th>
                    <th className="py-3.5 px-3">ডকুমেন্ট মেয়াদ</th>
                    <th className="py-3.5 px-3">অবস্থা</th>
                    <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {vehicles.map((v) => {
                    const badge = VEHICLE_STATUS_BADGE[v.status] || VEHICLE_STATUS_BADGE.Active;
                    return (
                      <tr key={v._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-slate-800">{v.vehicle_no}</div>
                          <div className="text-xs text-slate-500">
                            {v.vehicle_type} {v.vehicle_name ? `• ${v.vehicle_name}` : ""}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-bold text-slate-700">{toBnNumber(v.seat_capacity)} আসন</td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-slate-800">{v.driver_name}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {v.driver_phone}
                          </div>
                          {v.helper_name && (
                            <div className="text-[11px] text-slate-400">
                              হেল্পার: {v.helper_name} ({v.helper_phone || "—"})
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-xs font-bold text-slate-600">
                          {toBnNumber(v.assigned_routes_count || 0)} টি রুট
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600 space-y-0.5">
                          {v.fitness_expiry && <div>ফিটনেস: {v.fitness_expiry}</div>}
                          {v.tax_token_expiry && <div>ট্যাক্স: {v.tax_token_expiry}</div>}
                          {v.insurance_expiry && <div>ইন্স্যুরেন্স: {v.insurance_expiry}</div>}
                          {!v.fitness_expiry && !v.tax_token_expiry && !v.insurance_expiry && (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditVehicle(v)}
                              className="p-1.5 text-slate-500 hover:text-[#1C7D5A] hover:bg-[#e8f5f0] rounded-lg cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVehicle(v._id, v.vehicle_no)}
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
            </div>
          )}
        </div>

        <ServerPagination
          page={activeTab === "routes" ? routePagination.page : vehiclePagination.page}
          limit={activeTab === "routes" ? routePagination.limit : vehiclePagination.limit}
          total={activeTab === "routes" ? routePagination.total : vehiclePagination.total}
          totalPages={activeTab === "routes" ? routePagination.totalPages : vehiclePagination.totalPages}
          itemLabel={activeTab === "routes" ? "টি রুট" : "টি গাড়ি"}
          onPageChange={activeTab === "routes" ? setRoutePage : setVehiclePage}
        />
      </div>

      {/* Vehicle Modal */}
      {isVehicleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between sticky top-0 z-10">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Bus className="w-5 h-5 text-[#F2B83B]" />
                {editingVehicleId ? "গাড়ির তথ্য সম্পাদনা" : "নতুন গাড়ি ও ড্রাইভার"}
              </h3>
              <button
                type="button"
                onClick={() => setIsVehicleModalOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVehicle} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">গাড়ির নম্বর *</label>
                  <input
                    required
                    value={vehicleForm.vehicle_no}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_no: e.target.value })}
                    placeholder="ঢাকা মেট্রো-চ-১১-২২৩৩"
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">নাম / মডেল</label>
                  <input
                    value={vehicleForm.vehicle_name}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_name: e.target.value })}
                    placeholder="হিনো বাস / নোয়া মাইক্রো"
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">গাড়ির ধরন</label>
                  <select
                    value={vehicleForm.vehicle_type}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">আসন সংখ্যা *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={vehicleForm.seat_capacity}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, seat_capacity: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ড্রাইভারের নাম *</label>
                  <input
                    required
                    value={vehicleForm.driver_name}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driver_name: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ড্রাইভারের মোবাইল *</label>
                  <input
                    required
                    value={vehicleForm.driver_phone}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driver_phone: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">লাইসেন্স নম্বর</label>
                  <input
                    value={vehicleForm.driver_license}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driver_license: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">অবস্থা</label>
                  <select
                    value={vehicleForm.status}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="Active">সক্রিয়</option>
                    <option value="Maintenance">মেরামতাধীন</option>
                    <option value="Inactive">বন্ধ</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">হেল্পারের নাম</label>
                  <input
                    value={vehicleForm.helper_name}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, helper_name: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">হেল্পারের মোবাইল</label>
                  <input
                    value={vehicleForm.helper_phone}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, helper_phone: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ফিটনেস মেয়াদ</label>
                  <input
                    type="date"
                    value={vehicleForm.fitness_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, fitness_expiry: e.target.value })}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ট্যাক্স টোকেন মেয়াদ</label>
                  <input
                    type="date"
                    value={vehicleForm.tax_token_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, tax_token_expiry: e.target.value })}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ইন্স্যুরেন্স মেয়াদ</label>
                  <input
                    type="date"
                    value={vehicleForm.insurance_expiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, insurance_expiry: e.target.value })}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsVehicleModalOpen(false)}
                  className="px-4 py-2 rounded-[8px] text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingVehicle}
                  className="px-5 py-2 rounded-[8px] text-sm font-bold bg-[#1C7D5A] text-white hover:bg-[#16674a] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingVehicle ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Route Modal */}
      {isRouteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between sticky top-0 z-10">
              <h3 className="text-base font-bold flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#F2B83B]" />
                {editingRouteId ? "রুট ও স্টপেজ সম্পাদনা" : "নতুন রুট ও স্টপেজ"}
              </h3>
              <button
                type="button"
                onClick={() => setIsRouteModalOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoute} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 mb-1 block">রুটের নাম *</label>
                  <input
                    required
                    value={routeForm.route_name}
                    onChange={(e) => setRouteForm({ ...routeForm, route_name: e.target.value })}
                    placeholder="রুট-১ (মিরপুর - মাদ্রাসা)"
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">রুট কোড</label>
                  <input
                    value={routeForm.route_code}
                    onChange={(e) => setRouteForm({ ...routeForm, route_code: e.target.value })}
                    placeholder="R-01"
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">নির্ধারিত গাড়ি</label>
                  <select
                    value={routeForm.vehicle_id}
                    onChange={(e) => setRouteForm({ ...routeForm, vehicle_id: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="">গাড়ি নির্বাচন করুন</option>
                    {vehicleOptions.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.vehicle_no} ({v.driver_name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">শুরুর স্থান</label>
                  <input
                    value={routeForm.start_point}
                    onChange={(e) => setRouteForm({ ...routeForm, start_point: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">গন্তব্য</label>
                  <input
                    value={routeForm.end_point}
                    onChange={(e) => setRouteForm({ ...routeForm, end_point: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">সকালে ছাড়ার সময়</label>
                  <input
                    type="time"
                    value={routeForm.morning_start_time}
                    onChange={(e) => setRouteForm({ ...routeForm, morning_start_time: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">বিকালে ফেরার সময়</label>
                  <input
                    type="time"
                    value={routeForm.afternoon_return_time}
                    onChange={(e) => setRouteForm({ ...routeForm, afternoon_return_time: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">ডিফল্ট ভাড়া (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={routeForm.default_fee}
                    onChange={(e) => setRouteForm({ ...routeForm, default_fee: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#1C7D5A]" />
                    স্টপেজ ও ভাড়া
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddStopRow}
                    className="px-3 py-1.5 bg-[#e8f5f0] text-[#123628] hover:bg-[#d8ede4] rounded-[8px] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> স্টপেজ যোগ
                  </button>
                </div>

                <div className="space-y-2.5">
                  {routeForm.stops.map((st, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#f4f8f6] p-2.5 rounded-xl"
                    >
                      <input
                        value={st.stop_name}
                        onChange={(e) => handleStopChange(idx, "stop_name", e.target.value)}
                        placeholder="স্টপেজের নাম"
                        className="sm:col-span-4 h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs"
                      />
                      <input
                        type="time"
                        value={st.pickup_time}
                        onChange={(e) => handleStopChange(idx, "pickup_time", e.target.value)}
                        className="sm:col-span-2 h-9 px-2 bg-white border border-slate-200 rounded-[8px] text-xs"
                      />
                      <input
                        type="time"
                        value={st.drop_time}
                        onChange={(e) => handleStopChange(idx, "drop_time", e.target.value)}
                        className="sm:col-span-2 h-9 px-2 bg-white border border-slate-200 rounded-[8px] text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={st.monthly_fee}
                        onChange={(e) => handleStopChange(idx, "monthly_fee", e.target.value)}
                        placeholder="ভাড়া ৳"
                        className="sm:col-span-3 h-9 px-2.5 bg-white border border-slate-200 rounded-[8px] text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveStopRow(idx)}
                        className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg flex justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <select
                  value={routeForm.status}
                  onChange={(e) => setRouteForm({ ...routeForm, status: e.target.value })}
                  className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold"
                >
                  <option value="Active">সক্রিয়</option>
                  <option value="Inactive">বন্ধ</option>
                </select>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsRouteModalOpen(false)}
                    className="px-4 py-2 rounded-[8px] text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={savingRoute}
                    className="px-5 py-2 rounded-[8px] text-sm font-bold bg-[#1C7D5A] text-white hover:bg-[#16674a] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {savingRoute ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    সংরক্ষণ করুন
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default VehiclesRoutesPage;
