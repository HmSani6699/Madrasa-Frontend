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
  UtensilsCrossed,
  ShoppingBag,
  Wallet,
  Download,
} from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import StudentAvatar from "../../../components/StudentAvatar";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { MEAL_PLANS, RESIDENTIAL_BADGE, formatCurrency, getTodayDateStr } from "./boardingConstants";
import BoardingPageHeader from "./BoardingPageHeader";
import BoardingKpiCards from "./BoardingKpiCards";

const BoardingStudentsPage = ({
  embedded = false,
  onRefreshDashboard,
  openAddTrigger = 0,
}) => {
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [classFilter, setClassFilter] = useState("all");
  const [residentialFilter, setResidentialFilter] = useState("all");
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
    residential_type: "Residential",
    meal_plan_id: "full_3_meals",
    monthly_fee: 3500,
    waiver_percent: 0,
    billing_mode: "Fixed",
  });
  const [submittingEnroll, setSubmittingEnroll] = useState(false);

  // Edit Modal
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const activeFilterCount =
    (classFilter !== "all" ? 1 : 0) +
    (residentialFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  const fetchBoardingStudents = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await boardingService.getBoardingStudents(
          {
            residential_type: residentialFilter !== "all" ? residentialFilter : undefined,
            status: statusFilter !== "all" ? statusFilter : undefined,
            class_name: classFilter !== "all" ? classFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setStudents(res.data || []);
          if (Array.isArray(res.classes)) setClasses(res.classes);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("বোর্ডিং ছাত্র তালিকা লোড ব্যর্থ হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [residentialFilter, statusFilter, classFilter, debouncedSearch, page, limit]
  );

  const fetchDashboard = useCallback(async () => {
    if (embedded) return;
    try {
      const res = await boardingService.getDashboard(getTodayDateStr());
      if (res.success) setDashboard(res.data);
    } catch {
      // Non-blocking KPI refresh
    }
  }, [embedded]);

  const notifyDashboard = () => {
    fetchDashboard();
    onRefreshDashboard?.();
  };

  useEffect(() => {
    if (openAddTrigger > 0) {
      setSelectedIds([]);
      setAdmPage(1);
      setIsAddModalOpen(true);
    }
  }, [openAddTrigger]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchBoardingStudents(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchBoardingStudents]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const fetchAdmissionStudents = useCallback(
    async (signal) => {
      if (!isAddModalOpen) return;
      try {
        setLoadingAdmission(true);
        const res = await boardingService.getAdmissionStudents(
          {
            residential_filter: admissionFilter,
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
        toast.error("অ্যাডমিশন ছাত্র তালিকা আনতে সমস্যা হয়েছে");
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

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      const blob = await boardingService.exportBoardingStudentsCsv({
        residential_type: residentialFilter !== "all" ? residentialFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        class_name: classFilter !== "all" ? classFilter : undefined,
        search: debouncedSearch || undefined,
      });
      const url = URL.createObjectURL(new Blob([blob], { type: "text/csv;charset=utf-8;" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `boarding-students-${getTodayDateStr()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("CSV রেকর্ড ডাউনলোড হয়েছে");
    } catch {
      toast.error("CSV ডাউনলোড করতে সমস্যা হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handlePlanChange = (planId, isEdit = false) => {
    const plan = MEAL_PLANS.find((p) => p.id === planId) || MEAL_PLANS[0];
    if (isEdit) {
      setEditForm((prev) => ({
        ...prev,
        meal_plan_id: planId,
        meal_plan_name: plan.name,
        allowed_meals: { ...plan.allowed_meals },
        monthly_fee: planId === "lillah_free" ? 0 : prev.monthly_fee || plan.default_fee,
        waiver_percent: planId === "lillah_free" ? 100 : prev.waiver_percent,
        residential_type: planId === "lillah_free" ? "Lillah" : prev.residential_type,
      }));
    } else {
      setEnrollForm((prev) => ({
        ...prev,
        meal_plan_id: planId,
        monthly_fee: plan.default_fee,
        waiver_percent: planId === "lillah_free" ? 100 : 0,
        residential_type: planId === "lillah_free" ? "Lillah" : prev.residential_type,
      }));
    }
  };

  const handleResidentialChange = (type, isEdit = false) => {
    if (isEdit) {
      setEditForm((prev) => ({
        ...prev,
        residential_type: type,
        ...(type === "Lillah"
          ? { meal_plan_id: "lillah_free", monthly_fee: 0, waiver_percent: 100 }
          : {}),
      }));
    } else {
      setEnrollForm((prev) => ({
        ...prev,
        residential_type: type,
        ...(type === "Lillah"
          ? { meal_plan_id: "lillah_free", monthly_fee: 0, waiver_percent: 100 }
          : type === "Non-Residential"
          ? { meal_plan_id: "daycare_lunch", monthly_fee: 1500, waiver_percent: 0 }
          : { meal_plan_id: "full_3_meals", monthly_fee: 3500, waiver_percent: 0 }),
      }));
    }
  };

  const toggleSelectStudent = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkEnroll = async () => {
    if (selectedIds.length === 0) return toast.error("কমপক্ষে একজন ছাত্র নির্বাচন করুন");
    try {
      setSubmittingEnroll(true);
      await boardingService.bulkEnrollStudents({
        student_ids: selectedIds,
        residential_type: enrollForm.residential_type,
        meal_plan_id: enrollForm.meal_plan_id,
        monthly_fee: Number(enrollForm.monthly_fee) || 0,
        waiver_percent: Number(enrollForm.waiver_percent) || 0,
        billing_mode: enrollForm.billing_mode,
      });
      toast.success(`${toBnNumber(selectedIds.length)} জন ছাত্র বোর্ডিংয়ে যুক্ত হয়েছে`);
      setSelectedIds([]);
      setIsAddModalOpen(false);
      fetchBoardingStudents();
      notifyDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || "ছাত্র যুক্ত করতে সমস্যা হয়েছে");
    } finally {
      setSubmittingEnroll(false);
    }
  };

  const openEditModal = (st) => {
    setEditingStudent(st);
    setEditForm({
      residential_type: st.residential_type,
      meal_plan_id: st.meal_plan_id,
      meal_plan_name: st.meal_plan_name,
      allowed_meals: { ...(st.allowed_meals || { breakfast: true, lunch: true, dinner: true }) },
      monthly_fee: st.monthly_fee ?? 0,
      waiver_percent: st.waiver_percent ?? 0,
      billing_mode: st.billing_mode || "Fixed",
      status: st.status || "Active",
      note: st.note || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingStudent || !editForm) return;
    try {
      setSavingEdit(true);
      await boardingService.updateBoardingStudent(editingStudent._id, editForm);
      toast.success("ছাত্রের বোর্ডিং প্যাকেজ আপডেট হয়েছে");
      setEditingStudent(null);
      fetchBoardingStudents();
      notifyDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || "আপডেট করতে সমস্যা হয়েছে");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteStudent = async (st) => {
    if (!window.confirm(`আপনি কি "${st.student_name}" কে বোর্ডিং তালিকা থেকে সরাতে চান?`)) return;
    try {
      await boardingService.deleteBoardingStudent(st._id);
      toast.success("বোর্ডিং তালিকা থেকে সরানো হয়েছে");
      fetchBoardingStudents();
      notifyDashboard();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const previewNetFee =
    enrollForm.residential_type === "Lillah" || enrollForm.meal_plan_id === "lillah_free"
      ? 0
      : Math.max(
          0,
          Math.round(
            (Number(enrollForm.monthly_fee) || 0) *
              (1 - (Number(enrollForm.waiver_percent) || 0) / 100)
          )
        );

  const mealsToday = dashboard?.mealsToday || { breakfast: 0, lunch: 0, dinner: 0, total: 0 };
  const studentsSummary = dashboard?.studentsSummary || {
    total: 0,
    residential: 0,
    nonResidential: 0,
    lillah: 0,
  };
  const monthlyFinance = dashboard?.monthlyFinance || {
    collected: 0,
    bazarExpense: 0,
    balance: 0,
    mealRate: 0,
  };

  const kpiCards = [
    {
      title: "আজকের মোট মিল",
      value: `${toBnNumber(mealsToday.total)} বেলা`,
      subtitle: `সকাল: ${toBnNumber(mealsToday.breakfast)} | দুপুর: ${toBnNumber(mealsToday.lunch)} | রাত: ${toBnNumber(mealsToday.dinner)}`,
      icon: UtensilsCrossed,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "মোট বোর্ডিং ছাত্র",
      value: `${toBnNumber(studentsSummary.total)} জন`,
      subtitle: `আবাসিক: ${toBnNumber(studentsSummary.residential)} | অনাবাসিক: ${toBnNumber(studentsSummary.nonResidential)}`,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "আজকের বাজার খরচ",
      value: formatCurrency(dashboard?.todayBazarCost || 0),
      subtitle: `মিল রেট: ${formatCurrency(monthlyFinance.mealRate)}`,
      icon: ShoppingBag,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
    {
      title: "চলতি মাসের ব্যালেন্স",
      value: formatCurrency(monthlyFinance.balance),
      subtitle: `আদায়: ${formatCurrency(monthlyFinance.collected)} | খরচ: ${formatCurrency(monthlyFinance.bazarExpense)}`,
      icon: Wallet,
      color: monthlyFinance.balance >= 0 ? "text-[#16a34a]" : "text-rose-600",
      bg: monthlyFinance.balance >= 0 ? "bg-[#e7f8ef]" : "bg-[#feecec]",
    },
  ];

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <>
          <BoardingPageHeader
            title="বোর্ডিং ছাত্র ও মিল প্যাকেজ"
            subtitle="অ্যাডমিশন ডাটাবেস থেকে আবাসিক/অনাবাসিক ফিল্টার, মিল প্যাকেজ এবং ছাড় সেটআপ"
            icon={Users}
            lowStockCount={dashboard?.lowStockCount || 0}
            rightActions={
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setAdmPage(1);
                  setIsAddModalOpen(true);
                }}
                className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" /> নতুন ছাত্র যুক্ত
              </button>
            }
          />

          <BoardingKpiCards cards={kpiCards} />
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
              placeholder="নাম, রোল বা আইডি খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <FilterDropdown
              activeCount={activeFilterCount}
              onReset={() => {
                setClassFilter("all");
                setResidentialFilter("all");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">শ্রেণি</label>
                <select
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">আবাসিক ধরন</label>
                <select
                  value={residentialFilter}
                  onChange={(e) => {
                    setResidentialFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল ধরন</option>
                  <option value="Residential">আবাসিক (Residential)</option>
                  <option value="Non-Residential">অনাবাসিক (Non-Residential)</option>
                  <option value="Lillah">লিল্লাহ / ফ্রি (Lillah)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">স্ট্যাটাস</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="Active">সক্রিয় (Active)</option>
                  <option value="Inactive">নিষ্ক্রিয় (Inactive)</option>
                </select>
              </div>
            </FilterDropdown>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={exporting || pagination.total === 0}
              className="h-10 px-3.5 text-xs font-bold bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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

        {/* Table */}
        <div className={`overflow-x-auto transition-opacity ${fetching && !initialLoading ? "opacity-65" : ""}`}>
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
              <tr>
                <th className="py-3.5 px-5">ছাত্রের নাম</th>
                <th className="py-3.5 px-3">আবাসিক ধরন</th>
                <th className="py-3.5 px-3">মিল প্যাকেজ</th>
                <th className="py-3.5 px-3 text-right">মাসিক ফি</th>
                <th className="py-3.5 px-3 text-center">ছাড়</th>
                <th className="py-3.5 px-3 text-right">নিট প্রদেয়</th>
                <th className="py-3.5 px-3 text-center">স্ট্যাটাস</th>
                <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {initialLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A] mb-2" />
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 font-medium">
                    কোনো বোর্ডিং ছাত্র পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                students.map((st) => {
                  const badge = RESIDENTIAL_BADGE[st.residential_type] || RESIDENTIAL_BADGE.Residential;
                  return (
                    <tr key={st._id} className="hover:bg-slate-50/70 transition-colors">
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
                            <div className="text-xs text-slate-500 font-medium">
                              {st.class_name}
                              {st.roll_number ? ` • রোল: ${st.roll_number}` : ""}
                              {st.student_code ? ` • ${st.student_code}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-slate-800 text-xs">{st.meal_plan_name}</div>
                        <div className="text-[11px] text-slate-400">
                          {[
                            st.allowed_meals?.breakfast ? "সকাল" : null,
                            st.allowed_meals?.lunch ? "দুপুর" : null,
                            st.allowed_meals?.dinner ? "রাত" : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}{" "}
                          ({st.billing_mode === "MealRate" ? "মিল-রেট" : "ফিক্সড"})
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-slate-700">
                        {formatCurrency(st.monthly_fee)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        {st.waiver_percent > 0 ? (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            {toBnNumber(st.waiver_percent)}%
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">০%</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-extrabold text-[#1C7D5A]">
                        {formatCurrency(st.net_monthly_fee)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            st.status === "Active"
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
                            title="এডিট"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(st)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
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

      {/* Add Student Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">অ্যাডমিশন থেকে বোর্ডিংয়ে ছাত্র যুক্ত করুন</h3>
                <p className="text-xs text-white/75">প্যাকেজ নির্বাচন করে একাধিক ছাত্র একসাথে যুক্ত করুন</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-4 rounded-xl bg-[#f4f8f6] border border-slate-200/80 grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">বোর্ডিং ধরন</label>
                  <select
                    value={enrollForm.residential_type}
                    onChange={(e) => handleResidentialChange(e.target.value, false)}
                    className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-200 rounded-[8px] bg-white"
                  >
                    <option value="Residential">আবাসিক</option>
                    <option value="Non-Residential">অনাবাসিক</option>
                    <option value="Lillah">লিল্লাহ / ফ্রি</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-600 mb-1 block">মিল প্যাকেজ</label>
                  <select
                    value={enrollForm.meal_plan_id}
                    onChange={(e) => handlePlanChange(e.target.value, false)}
                    className="w-full h-9 px-2.5 text-xs font-semibold border border-slate-200 rounded-[8px] bg-white"
                  >
                    {MEAL_PLANS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">মাসিক ফি (৳)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={enrollForm.residential_type === "Lillah"}
                    value={enrollForm.monthly_fee}
                    onChange={(e) => setEnrollForm({ ...enrollForm, monthly_fee: e.target.value })}
                    className="w-full h-9 px-2.5 text-xs font-bold border border-slate-200 rounded-[8px] bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">
                    ছাড় (%) • নিট: {formatCurrency(previewNetFee)}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={enrollForm.residential_type === "Lillah"}
                    value={enrollForm.waiver_percent}
                    onChange={(e) => setEnrollForm({ ...enrollForm, waiver_percent: e.target.value })}
                    className="w-full h-9 px-2.5 text-xs font-bold border border-slate-200 rounded-[8px] bg-white disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-between items-stretch sm:items-center">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={admissionSearch}
                    onChange={(e) => {
                      setAdmissionSearch(e.target.value);
                      setAdmPage(1);
                    }}
                    placeholder="নাম বা আইডি খুঁজুন..."
                    className="w-full h-9 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>

                <FilterDropdown
                  label="ফিল্টার"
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
                      className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                    >
                      <option value="not-enrolled">বোর্ডিংয়ে যুক্ত নয়</option>
                      <option value="residential">অ্যাডমিশনে আবাসিক</option>
                      <option value="non-residential">অ্যাডমিশনে অনাবাসিক</option>
                      <option value="all">সকল ছাত্র</option>
                    </select>
                  </div>
                </FilterDropdown>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f4f8f6] border-b border-slate-200 text-xs font-extrabold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 w-10"></th>
                      <th className="py-2.5 px-3">নাম ও শ্রেণি</th>
                      <th className="py-2.5 px-3">অ্যাডমিশন ধরন</th>
                      <th className="py-2.5 px-3">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingAdmission ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500">
                          <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#1C7D5A]" />
                        </td>
                      </tr>
                    ) : admissionStudents.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-500 text-sm">
                          কোনো ছাত্র পাওয়া যায়নি
                        </td>
                      </tr>
                    ) : (
                      admissionStudents.map((st) => {
                        const checked = selectedIds.includes(st._id);
                        return (
                          <tr
                            key={st._id}
                            onClick={() => toggleSelectStudent(st._id)}
                            className={`cursor-pointer transition-colors ${
                              checked ? "bg-[#e8f5f0]" : "hover:bg-slate-50"
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {}}
                                className="accent-[#1C7D5A] w-4 h-4"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                <StudentAvatar
                                  photo={st.photo}
                                  name={st.name}
                                  seed={st.id}
                                  sizeClass="w-8 h-8"
                                  textClass="text-[11px]"
                                />
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-800 truncate">{st.name}</div>
                                  <div className="text-xs text-slate-500">
                                    {st.class_name}
                                    {st.roll_number ? ` • রোল: ${st.roll_number}` : ""}
                                    {st.student_code ? ` • ${st.student_code}` : ""}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                  st.hostel_required
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                {st.hostel_required ? "আবাসিক" : "অনাবাসিক"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-xs font-bold">
                              {st.is_enrolled ? (
                                <span className="text-emerald-700">যুক্ত আছে</span>
                              ) : (
                                <span className="text-slate-400">যুক্ত নয়</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                <ServerPagination
                  page={admPagination.page}
                  limit={admPagination.limit}
                  total={admPagination.total}
                  totalPages={admPagination.totalPages}
                  onPageChange={setAdmPage}
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-[#123628]">
                নির্বাচিত ছাত্র: {toBnNumber(selectedIds.length)} জন
              </span>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleBulkEnroll}
                  disabled={submittingEnroll || selectedIds.length === 0}
                  className="px-5 py-2 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-bold rounded-[8px] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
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
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">বোর্ডিং প্যাকেজ এডিট</h3>
                <p className="text-xs text-white/75">{editingStudent.student_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">আবাসিক ধরন</label>
                  <select
                    value={editForm.residential_type}
                    onChange={(e) => handleResidentialChange(e.target.value, true)}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  >
                    <option value="Residential">আবাসিক</option>
                    <option value="Non-Residential">অনাবাসিক</option>
                    <option value="Lillah">লিল্লাহ / ফ্রি</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">স্ট্যাটাস</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  >
                    <option value="Active">সক্রিয়</option>
                    <option value="Inactive">নিষ্ক্রিয়</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">মিল প্যাকেজ</label>
                <select
                  value={editForm.meal_plan_id}
                  onChange={(e) => handlePlanChange(e.target.value, true)}
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                >
                  {MEAL_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-4 p-3 bg-[#f4f8f6] rounded-[8px] border border-slate-200">
                <span className="text-xs font-bold text-slate-600">বরাদ্দকৃত বেলা:</span>
                {["breakfast", "lunch", "dinner"].map((meal) => (
                  <label key={meal} className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editForm.allowed_meals?.[meal])}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          allowed_meals: { ...editForm.allowed_meals, [meal]: e.target.checked },
                        })
                      }
                      className="accent-[#1C7D5A] w-4 h-4"
                    />
                    {meal === "breakfast" ? "সকাল" : meal === "lunch" ? "দুপুর" : "রাত"}
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">মাসিক ফি (৳)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={editForm.residential_type === "Lillah"}
                    value={editForm.monthly_fee}
                    onChange={(e) => setEditForm({ ...editForm, monthly_fee: Number(e.target.value) })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">ছাড় (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={editForm.residential_type === "Lillah"}
                    value={editForm.waiver_percent}
                    onChange={(e) => setEditForm({ ...editForm, waiver_percent: Number(e.target.value) })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">বিলিং মোড</label>
                  <select
                    value={editForm.billing_mode}
                    onChange={(e) => setEditForm({ ...editForm, billing_mode: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  >
                    <option value="Fixed">ফিক্সড</option>
                    <option value="MealRate">মিল-রেট</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-bold rounded-[8px] inline-flex items-center gap-2 cursor-pointer"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                আপডেট করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default BoardingStudentsPage;
