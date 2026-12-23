import { useState, useEffect, useCallback, useRef } from "react";
import {
  Search,
  Calendar,
  CheckCircle2,
  UserPlus,
  Trash2,
  CheckCheck,
  Loader2,
  Download,
  ChevronDown,
  FileSpreadsheet,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import StudentAvatar from "../../../components/StudentAvatar";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { RESIDENTIAL_BADGE } from "./boardingConstants";
import {
  MEAL_COLUMNS,
  computeRosterMetrics,
  buildRosterCsv,
  exportStyledExcel,
} from "./rosterExportUtils";

const MealSwitch = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
      checked ? "bg-[#1C7D5A]" : "bg-slate-300"
    } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    aria-pressed={checked}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-6" : "translate-x-1"
      }`}
    />
  </button>
);

const DailyRosterTab = ({
  selectedDate,
  onDateChange,
  onRefreshDashboard,
  isGuestModalOpen = false,
  onCloseGuestModal,
}) => {
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [rosterData, setRosterData] = useState({
    roster: [],
    guestMeals: [],
    classes: [],
    summary: {
      students: 0,
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      breakfastDelivered: 0,
      lunchDelivered: 0,
      dinnerDelivered: 0,
      totalMeals: 0,
    },
    weekday: "",
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [classFilter, setClassFilter] = useState("all");
  const [mealTypeFilter, setMealTypeFilter] = useState("all");

  const [togglingKey, setTogglingKey] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);

  const [guestForm, setGuestForm] = useState({
    guest_name: "",
    guest_type: "Guest",
    breakfast: 0,
    lunch: 1,
    dinner: 0,
    count: 1,
    note: "",
  });
  const [addingGuest, setAddingGuest] = useState(false);

  const activeFilterCount = (classFilter !== "all" ? 1 : 0) + (mealTypeFilter !== "all" ? 1 : 0);

  const fetchRoster = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await boardingService.getDailyRoster(
          {
            date: selectedDate,
            search: debouncedSearch || undefined,
            class_name: classFilter !== "all" ? classFilter : undefined,
            meal_type: mealTypeFilter !== "all" ? mealTypeFilter : undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success && res.data) {
          setRosterData({
            roster: res.data.roster || [],
            guestMeals: res.data.guestMeals || res.data.guests || [],
            classes: res.data.classes || [],
            summary: res.data.summary || {},
            weekday: res.data.weekday || "",
          });
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("ডেইলি মিল রোস্টার লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [selectedDate, debouncedSearch, classFilter, mealTypeFilter, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchRoster(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchRoster]);

  useEffect(() => {
    if (!isGuestModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCloseGuestModal?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isGuestModalOpen, onCloseGuestModal]);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setIsExportMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, [isExportMenuOpen]);

  const activeMeal = mealTypeFilter.startsWith("meal:") ? mealTypeFilter.slice(5) : null;
  const visibleMeals = activeMeal ? MEAL_COLUMNS.filter((m) => m.key === activeMeal) : MEAL_COLUMNS;
  const rows = rosterData.roster;
  const serverSummary = rosterData.summary || {};

  const handleToggle = async (studentId, meal, currentVal) => {
    const nextVal = currentVal ? 0 : 1;
    const key = `${studentId}-${meal}`;
    setTogglingKey(key);

    setRosterData((prev) => ({
      ...prev,
      roster: prev.roster.map((row) =>
        row.student_id === studentId
          ? {
              ...row,
              [meal]: nextVal,
              ...(nextVal === 0 ? { [`${meal}_delivered`]: false } : {}),
            }
          : row
      ),
    }));

    try {
      await boardingService.toggleMeal({
        date: selectedDate,
        student_id: studentId,
        meal,
        value: nextVal,
      });
      fetchRoster();
      onRefreshDashboard?.();
    } catch {
      toast.error("মিল স্ট্যাটাস পরিবর্তন করা যায়নি");
      fetchRoster();
    } finally {
      setTogglingKey(null);
    }
  };

  const handleDeliverSingle = async (studentId, meal, currentDelivered) => {
    try {
      await boardingService.deliverMeals({
        date: selectedDate,
        meal,
        student_id: studentId,
        delivered: !currentDelivered,
        mark_all: false,
      });
      fetchRoster();
      onRefreshDashboard?.();
    } catch {
      toast.error("ডেলিভারি মার্ক করতে সমস্যা হয়েছে");
    }
  };

  const handleDeliverPageAll = async (meal, delivered = true) => {
    const targetIds = rows.map((r) => r.student_id);
    if (targetIds.length === 0) return;

    try {
      await boardingService.deliverMeals({
        date: selectedDate,
        meal,
        delivered,
        mark_all: false,
        student_ids: targetIds,
      });
      toast.success(
        delivered
          ? "এই পেজের চালু মিলগুলো উপস্থিত হিসেবে চিহ্নিত হয়েছে"
          : "এই পেজের মিলের উপস্থিতি বাতিল হয়েছে"
      );
      fetchRoster();
      onRefreshDashboard?.();
    } catch {
      toast.error("বাল্ক আপডেট ব্যর্থ হয়েছে");
    }
  };

  const getExportBaseFilename = () => {
    const safeClass =
      classFilter === "all" ? "" : `-${classFilter.replace(/[^\w\u0980-\u09FF-]+/g, "_")}`;
    return `meal-attendance-${selectedDate}${safeClass}`;
  };

  const runExport = async (type) => {
    setIsExportMenuOpen(false);
    try {
      setExporting(true);
      const res = await boardingService.exportDailyRoster({
        date: selectedDate,
        search: debouncedSearch || undefined,
        class_name: classFilter !== "all" ? classFilter : undefined,
        meal_type: mealTypeFilter !== "all" ? mealTypeFilter : undefined,
      });
      const exportRows = res?.data?.roster || [];
      const exportGuests = res?.data?.guestMeals || [];
      const exportWeekday = res?.data?.weekday || rosterData.weekday;

      if (exportRows.length === 0 && exportGuests.length === 0) {
        return toast.error("এক্সপোর্ট করার মতো কোনো তথ্য পাওয়া যায়নি");
      }

      const metrics = computeRosterMetrics(exportRows, visibleMeals);

      if (type === "excel") {
        exportStyledExcel({
          selectedDate,
          weekday: exportWeekday,
          classFilter,
          mealTypeFilter,
          searchTerm: debouncedSearch,
          rows: exportRows,
          guestMeals: exportGuests,
          visibleMeals,
          metrics,
          filename: `${getExportBaseFilename()}.xlsx`,
        });
        toast.success("Excel রিপোর্ট ডাউনলোড হয়েছে");
      } else {
        const csvContent = buildRosterCsv({
          selectedDate,
          weekday: exportWeekday,
          classFilter,
          mealTypeFilter,
          searchTerm: debouncedSearch,
          rows: exportRows,
          guestMeals: exportGuests,
          visibleMeals,
          metrics,
        });
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `${getExportBaseFilename()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success("CSV রিপোর্ট ডাউনলোড হয়েছে");
      }
    } catch {
      toast.error("রিপোর্ট এক্সপোর্ট করতে সমস্যা হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleAddGuestMeal = async (e) => {
    e.preventDefault();
    if (!guestForm.guest_name.trim()) return toast.error("মেহমান বা শিক্ষকের নাম লিখুন");
    if (!guestForm.breakfast && !guestForm.lunch && !guestForm.dinner) {
      return toast.error("কমপক্ষে এক বেলার মিল নির্বাচন করুন");
    }
    try {
      setAddingGuest(true);
      await boardingService.addGuestMeal({
        ...guestForm,
        date: selectedDate,
        count: Number(guestForm.count) || 1,
      });
      toast.success("অতিথি মিল যুক্ত করা হয়েছে");
      setGuestForm({
        guest_name: "",
        guest_type: "Guest",
        breakfast: 0,
        lunch: 1,
        dinner: 0,
        count: 1,
        note: "",
      });
      fetchRoster();
      onRefreshDashboard?.();
      onCloseGuestModal?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "অতিথি মিল যোগ করতে সমস্যা হয়েছে");
    } finally {
      setAddingGuest(false);
    }
  };

  const handleDeleteGuest = async (id) => {
    try {
      await boardingService.deleteGuestMeal(id);
      toast.success("অতিথি মিল মুছে ফেলা হয়েছে");
      fetchRoster();
      onRefreshDashboard?.();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  return (
    <div className="space-y-5">
      {/* Main Clean Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Sharp Minimal Toolbar: Search + Date + Filter Dropdown + Export */}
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
              placeholder="নাম, আইডি বা রোল খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="h-10 flex items-center gap-2 px-3 bg-slate-50 border border-slate-200 rounded-[8px]">
              <Calendar className="w-4 h-4 text-[#1C7D5A] shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  onDateChange(e.target.value);
                  setPage(1);
                }}
                className="text-sm font-bold text-[#123628] bg-transparent focus:outline-none cursor-pointer"
                aria-label="তারিখ নির্বাচন করুন"
              />
            </div>

            <FilterDropdown
              activeCount={activeFilterCount}
              onReset={() => {
                setClassFilter("all");
                setMealTypeFilter("all");
                setPage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">ক্লাস / জামাত</label>
                <select
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল ক্লাস</option>
                  {rosterData.classes.map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">মিল / ধরন</label>
                <select
                  value={mealTypeFilter}
                  onChange={(e) => {
                    setMealTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল মিল ও ধরন</option>
                  <optgroup label="মিল বেলা অনুযায়ী">
                    <option value="meal:breakfast">সকাল (Breakfast)</option>
                    <option value="meal:lunch">দুপুর (Lunch)</option>
                    <option value="meal:dinner">রাত (Dinner)</option>
                  </optgroup>
                  <optgroup label="ছাত্রের ধরন অনুযায়ী">
                    <option value="res:Residential">আবাসিক (Residential)</option>
                    <option value="res:Non-Residential">অনাবাসিক (Non-Residential)</option>
                    <option value="res:Lillah">লিল্লাহ / ফ্রি (Lillah)</option>
                  </optgroup>
                </select>
              </div>
            </FilterDropdown>

            <div className="relative" ref={exportMenuRef}>
              <div className="inline-flex rounded-[8px] overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => runExport("excel")}
                  disabled={exporting || pagination.total === 0}
                  className="h-10 px-3.5 text-xs font-bold bg-[#1C7D5A] hover:bg-[#16674a] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {exporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  )}
                  এক্সপোর্ট
                </button>
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  disabled={exporting || pagination.total === 0}
                  aria-label="এক্সপোর্ট ফরম্যাট"
                  className="h-10 px-2 bg-[#16674a] hover:bg-[#123628] text-white border-l border-white/20 cursor-pointer disabled:opacity-50"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {isExportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1">
                  <button
                    type="button"
                    onClick={() => runExport("excel")}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-[#e8f5f0] hover:text-[#123628] flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1C7D5A]" />
                    Excel (.xlsx) রিপোর্ট
                  </button>
                  <button
                    type="button"
                    onClick={() => runExport("csv")}
                    className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-[#e8f5f0] hover:text-[#123628] flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-slate-500" />
                    CSV (.csv) ফরম্যাট
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Subtle non-jumping progress bar */}
        {fetching && !initialLoading && (
          <div className="h-0.5 w-full bg-[#e8f5f0] overflow-hidden">
            <div className="h-full w-1/3 bg-[#1C7D5A] animate-pulse rounded-full" />
          </div>
        )}

        {/* Table */}
        <div className={`overflow-x-auto transition-opacity ${fetching && !initialLoading ? "opacity-65" : ""}`}>
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f4f8f6] text-slate-600 text-xs font-extrabold border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-5">ছাত্রের তথ্য</th>
                <th className="py-3.5 px-3">ধরন / প্যাকেজ</th>
                {visibleMeals.map((meal) => {
                  const totalOn = Number(serverSummary[meal.key] || 0);
                  const totalDelivered = Number(serverSummary[`${meal.key}Delivered`] || 0);
                  const allOnPageDelivered =
                    rows.filter((r) => Number(r[meal.key]) === 1).length > 0 &&
                    rows
                      .filter((r) => Number(r[meal.key]) === 1)
                      .every((r) => Boolean(r[`${meal.key}_delivered`]));

                  return (
                    <th key={meal.key} className="py-3.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <span>
                          {meal.label} ({toBnNumber(totalOn)})
                        </span>
                        {rows.some((r) => Number(r[meal.key]) === 1) && (
                          <button
                            type="button"
                            onClick={() => handleDeliverPageAll(meal.key, !allOnPageDelivered)}
                            title={
                              allOnPageDelivered
                                ? `এই পেজের ${meal.label} উপস্থিতি বাতিল`
                                : `এই পেজের ${meal.label} সবার উপস্থিতি মার্ক`
                            }
                            className={`p-1 rounded-md border transition-colors cursor-pointer ${
                              allOnPageDelivered
                                ? "bg-emerald-100 border-emerald-300 text-emerald-800"
                                : "bg-white border-slate-200 text-slate-400 hover:text-[#1C7D5A]"
                            }`}
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700 mt-0.5">
                        উপস্থিত: {toBnNumber(totalDelivered)}
                      </div>
                    </th>
                  );
                })}
                <th className="py-3.5 px-4 text-center">মোট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {initialLoading ? (
                <tr>
                  <td colSpan={3 + visibleMeals.length} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A] mb-2" />
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={3 + visibleMeals.length} className="py-12 text-center text-slate-500 text-sm font-medium">
                    কোনো বোর্ডিং ছাত্র পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const badge = RESIDENTIAL_BADGE[row.residential_type] || RESIDENTIAL_BADGE.Residential;
                  const totalForRow = visibleMeals.reduce(
                    (sum, m) => sum + (Number(row[m.key] || 0) === 1 ? 1 : 0),
                    0
                  );

                  return (
                    <tr key={row.student_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar
                            photo={row.photo}
                            name={row.student_name}
                            seed={row.student_id}
                            sizeClass="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">{row.student_name}</div>
                            <div className="text-xs text-slate-500 font-medium">
                              {row.class_name}
                              {row.roll_number ? ` • রোল: ${row.roll_number}` : ""}
                              {row.student_code ? ` • ${row.student_code}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                          {row.meal_plan_name}
                        </div>
                      </td>

                      {visibleMeals.map(({ key }) => {
                        const isOn = Number(row[key]) === 1;
                        const isDelivered = Boolean(row[`${key}_delivered`]);
                        return (
                          <td key={key} className="py-3.5 px-3 text-center">
                            <div className="inline-flex items-center gap-2">
                              <MealSwitch
                                checked={isOn}
                                disabled={togglingKey === `${row.student_id}-${key}`}
                                onChange={() => handleToggle(row.student_id, key, isOn)}
                              />
                              {isOn && (
                                <button
                                  type="button"
                                  onClick={() => handleDeliverSingle(row.student_id, key, isDelivered)}
                                  title={isDelivered ? "উপস্থিতি সম্পন্ন" : "উপস্থিতি মার্ক করুন"}
                                  className={`p-1 rounded-md border transition-colors cursor-pointer ${
                                    isDelivered
                                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                                      : "bg-white border-slate-200 text-slate-400 hover:text-[#1C7D5A]"
                                  }`}
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-extrabold text-[#123628] bg-[#e8f5f0] px-2.5 py-1 rounded-full text-xs">
                          {toBnNumber(totalForRow)} বেলা
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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

      {/* Guest / Teacher Meal Table */}
      {rosterData.guestMeals?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <h3 className="font-extrabold text-slate-800 text-sm">
              অতিথি, শিক্ষক ও অভিভাবক মিল ({toBnNumber(rosterData.guestMeals.length)})
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f8faf9] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                <tr>
                  <th className="py-3 px-5">নাম</th>
                  <th className="py-3 px-3">ধরন</th>
                  <th className="py-3 px-3 text-center">জন</th>
                  <th className="py-3 px-3 text-center">বেলা সমূহ</th>
                  <th className="py-3 px-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rosterData.guestMeals.map((g) => (
                  <tr key={g._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-bold text-slate-800">{g.guest_name}</td>
                    <td className="py-3 px-3 text-xs font-semibold text-slate-600">
                      {g.guest_type === "Teacher"
                        ? "শিক্ষক"
                        : g.guest_type === "Guardian"
                        ? "অভিভাবক"
                        : "মেহমান"}
                    </td>
                    <td className="py-3 px-3 text-center font-bold">{toBnNumber(g.count || 1)}</td>
                    <td className="py-3 px-3 text-center text-xs font-semibold text-[#123628]">
                      {[g.breakfast ? "সকাল" : null, g.lunch ? "দুপুর" : null, g.dinner ? "রাত" : null]
                        .filter(Boolean)
                        .join(" + ")}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteGuest(g._id)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guest Modal */}
      {isGuestModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => onCloseGuestModal?.()}
        >
          <form
            onSubmit={handleAddGuestMeal}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-5 h-5 text-[#F2B83B]" />
                <div>
                  <h3 className="font-bold text-base">অতিথি, শিক্ষক ও অভিভাবক মিল</h3>
                  <p className="text-xs text-white/75">তারিখ: {selectedDate}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCloseGuestModal?.()}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">নাম / বিবরণ *</label>
                <input
                  type="text"
                  required
                  value={guestForm.guest_name}
                  onChange={(e) => setGuestForm({ ...guestForm, guest_name: e.target.value })}
                  placeholder="যেমন: মাওলানা করিম / মেহমান"
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">ধরন</label>
                  <select
                    value={guestForm.guest_type}
                    onChange={(e) => setGuestForm({ ...guestForm, guest_type: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="Teacher">শিক্ষক / স্টাফ</option>
                    <option value="Guest">মেহমান</option>
                    <option value="Guardian">অভিভাবক</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">জনসংখ্যা</label>
                  <input
                    type="number"
                    min={1}
                    value={guestForm.count}
                    onChange={(e) => setGuestForm({ ...guestForm, count: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-2 block">বেলা নির্বাচন করুন *</label>
                <div className="flex items-center gap-5 p-3 bg-[#f4f8f6] rounded-[8px] border border-slate-200">
                  {[
                    { key: "breakfast", label: "সকাল" },
                    { key: "lunch", label: "দুপুর" },
                    { key: "dinner", label: "রাত" },
                  ].map((m) => (
                    <label key={m.key} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guestForm[m.key] === 1}
                        onChange={(e) =>
                          setGuestForm({ ...guestForm, [m.key]: e.target.checked ? 1 : 0 })
                        }
                        className="accent-[#1C7D5A] w-4 h-4"
                      />
                      {m.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => onCloseGuestModal?.()}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={addingGuest}
                className="py-2 px-5 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-bold rounded-[8px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {addingGuest ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                যোগ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DailyRosterTab;
