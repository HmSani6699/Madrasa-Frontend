import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Ban,
  Plus,
  Building2,
  MapPin,
  Phone,
  Mail,
  Users,
  GraduationCap,
  UserCheck,
  RefreshCw,
  X,
  Calendar,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import AddMadrasaModal from "../../components/AddMadrasaModal";
import ViewMadrasaModal from "../../components/ViewMadrasaModal";
import EditMadrasaModal from "../../components/EditMadrasaModal";
import ChangeStatusModal from "../../components/ChangeStatusModal";
import DeleteConfirmationModal from "../../components/DeleteConfirmationModal";
import CopyableMadrasaId from "../../components/CopyableMadrasaId";
import adminService from "../../services/adminService";
import toast from "react-hot-toast";
import { formatLimitLabel, isUnlimitedLimit } from "../../utils/planUtils";

const STATUS_META = {
  Active: {
    label: "Active",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
    Icon: ShieldCheck,
  },
  Suspended: {
    label: "Suspended",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80",
    dot: "bg-amber-500",
    Icon: ShieldAlert,
  },
  Blocked: {
    label: "Blocked",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
    Icon: Ban,
  },
  Pending: {
    label: "Pending",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
    Icon: ShieldAlert,
  },
};

const getPlanBadgeClass = (planName) => {
  const norm = String(planName || "").toLowerCase();
  if (norm.includes("premium") || norm.includes("প্রিমি")) {
    return "bg-amber-50 text-amber-800 border-amber-200/90";
  }
  if (norm.includes("standard") || norm.includes("স্ট্যান্ড")) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200/80";
  }
  if (norm.includes("enterprise")) {
    return "bg-purple-50 text-purple-700 border-purple-200/80";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const MadrasaList = () => {
  const [allMadrasas, setAllMadrasas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // CRUD States
  const [selectedMadrasa, setSelectedMadrasa] = useState(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isChangeStatusOpen, setIsChangeStatusOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Portal Dropdown State
  const [dropdownMenu, setDropdownMenu] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    fetchMadrasas();
  }, []);

  // Close portal dropdown on outside click, escape, resize, or scroll
  useEffect(() => {
    if (!dropdownMenu) return;

    const handlePointerDown = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      if (e.target.closest?.('[data-action-trigger="true"]')) return;
      setDropdownMenu(null);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setDropdownMenu(null);
    };

    const handleScroll = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setDropdownMenu(null);
    };

    const handleResize = () => setDropdownMenu(null);

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [dropdownMenu]);

  const fetchMadrasas = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const data = await adminService.getMadrasas();
      setAllMadrasas(data.data || []);
    } catch (err) {
      console.error("Failed to fetch madrasas", err);
      toast.error("Failed to load madrasa list.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleToggleDropdown = (e, item) => {
    e.stopPropagation();
    const rowId = item._id || item.id;

    if (dropdownMenu?.id === rowId) {
      setDropdownMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 224;
    const estimatedMenuHeight = 250;
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceBelow = viewportHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;

    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, viewportWidth - menuWidth - 12)
    );

    setDropdownMenu({
      id: rowId,
      item,
      left,
      openUpward,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? viewportHeight - rect.top + 6 : undefined,
    });
  };

  // Summary counts
  const counts = useMemo(() => {
    const summary = { All: allMadrasas.length, Active: 0, Suspended: 0, Blocked: 0 };
    allMadrasas.forEach((m) => {
      if (m.status === "Active") summary.Active += 1;
      else if (m.status === "Suspended") summary.Suspended += 1;
      else if (m.status === "Blocked") summary.Blocked += 1;
    });
    return summary;
  }, [allMadrasas]);

  // Unique plans for filter dropdown
  const availablePlans = useMemo(() => {
    const set = new Set();
    allMadrasas.forEach((m) => {
      const p = m.subscription?.plan || m.plan;
      if (p) set.add(p);
    });
    return Array.from(set);
  }, [allMadrasas]);

  // Filter Logic
  const filteredMadrasas = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return allMadrasas.filter((madrasa) => {
      const matchesSearch =
        !query ||
        madrasa.name?.toLowerCase().includes(query) ||
        madrasa.madrasa_code?.toLowerCase().includes(query) ||
        madrasa.admin?.toLowerCase().includes(query) ||
        madrasa.phone?.toLowerCase().includes(query) ||
        madrasa.email?.toLowerCase().includes(query) ||
        madrasa.location?.toLowerCase().includes(query);

      const matchesStatus = statusFilter === "All" || madrasa.status === statusFilter;
      const itemPlan = madrasa.subscription?.plan || madrasa.plan || "Basic";
      const matchesPlan = planFilter === "All" || itemPlan === planFilter;

      return matchesSearch && matchesStatus && matchesPlan;
    });
  }, [allMadrasas, searchTerm, statusFilter, planFilter]);

  const hasActiveFilters = searchTerm.trim() !== "" || statusFilter !== "All" || planFilter !== "All";

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
    setPlanFilter("All");
  };

  return (
    <div className="space-y-6 animate-fade-in pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                Madrasa Management
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/15">
                {counts.All} Total
              </span>
            </div>

          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchMadrasas(true)}
            disabled={refreshing || loading}
            title="Refresh list"
            className="p-2.5 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-[8px] font-semibold shadow-lg shadow-primary/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer text-sm"
          >
            <Plus className="w-4 h-4" />
            Add New Madrasa
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            key: "All",
            label: "Total Tenants",
            value: counts.All,
            icon: Building2,
            cardCls: "bg-white border-gray-200/80",
            iconCls: "bg-primary/10 text-primary",
            valCls: "text-gray-900",
          },
          {
            key: "Active",
            label: "Active",
            value: counts.Active,
            icon: ShieldCheck,
            cardCls: "bg-white border-emerald-200/70",
            iconCls: "bg-emerald-50 text-emerald-600",
            valCls: "text-emerald-700",
          },
          {
            key: "Suspended",
            label: "Suspended",
            value: counts.Suspended,
            icon: ShieldAlert,
            cardCls: "bg-white border-amber-200/70",
            iconCls: "bg-amber-50 text-amber-600",
            valCls: "text-amber-700",
          },
          {
            key: "Blocked",
            label: "Blocked",
            value: counts.Blocked,
            icon: Ban,
            cardCls: "bg-white border-rose-200/70",
            iconCls: "bg-rose-50 text-rose-600",
            valCls: "text-rose-700",
          },
        ].map((stat) => {
          const StatIcon = stat.icon;
          return (
            <div
              key={stat.key}
              className={`p-4 rounded-[8px] border shadow-xs flex items-center justify-between gap-3 ${stat.cardCls}`}
            >
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  {stat.label}
                </p>
                <p className={`text-2xl font-extrabold mt-1 ${stat.valCls}`}>
                  {stat.value}
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.iconCls}`}>
                <StatIcon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Table Card */}
      <div className="">
        {/* Toolbar inside card */}
        <div className="mb-[20px] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white border border-primary/15 shadow-xs w-fit">
            {[
              { key: "All", label: "All", count: counts.All },
              { key: "Active", label: "Active", count: counts.Active },
              { key: "Suspended", label: "Suspended", count: counts.Suspended },
              { key: "Blocked", label: "Blocked", count: counts.Blocked },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${active
                    ? "bg-primary text-white shadow-sm shadow-primary/25"
                    : "text-primary-dark/75 hover:text-primary hover:bg-primary-light/70"
                    }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none ${active
                      ? "bg-white/20 text-white"
                      : "bg-primary-light text-primary"
                      }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Plan Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search name, code, admin, phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-[8px] border border-gray-200 bg-white text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 w-full sm:w-64 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3.5 py-2 rounded-[8px] border border-gray-200 bg-white text-sm font-medium text-gray-700 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 cursor-pointer"
            >
              <option value="All">All Plans</option>
              {availablePlans.map((plan) => (
                <option key={plan} value={plan}>
                  {plan}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto bg-white rounded-[8px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-100">
                <th className="whitespace-nowrap py-3.5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Madrasa & Code
                </th>
                <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Admin & Contact
                </th>
                <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Capacity Usage
                </th>
                <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Subscription Plan
                </th>
                <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-center">
                  Status
                </th>
                <th className="whitespace-nowrap py-3.5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={6} className="py-4 px-6">
                      <div className="h-12 bg-gray-100 rounded-xl animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredMadrasas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 px-6 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center">
                        <Building2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          No madrasas found
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {hasActiveFilters
                            ? "No tenants match your current search or filter criteria."
                            : "Get started by adding your first madrasa tenant."}
                        </p>
                      </div>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="px-4 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMadrasas.map((item) => {
                  const rowId = item._id || item.id;
                  const sub = item.subscription || {};
                  const planName = sub.plan || item.plan || "Basic";
                  const billingCycle = sub.billingCycle || "monthly";
                  const studentLimit = sub.studentLimit !== undefined ? sub.studentLimit : 150;
                  const teacherLimit = sub.teacherLimit !== undefined ? sub.teacherLimit : 15;
                  const staffLimit = sub.staffLimit !== undefined ? sub.staffLimit : 10;
                  const studentCount = Number(item.students || 0);
                  const unlimitedStudents = isUnlimitedLimit(studentLimit);
                  const studentPercent = unlimitedStudents
                    ? 0
                    : Math.min(100, Math.round((studentCount / Math.max(1, Number(studentLimit))) * 100));

                  const addons = sub.addons || {};
                  const hasAddons =
                    Number(addons.students || 0) > 0 ||
                    Number(addons.teachers || 0) > 0 ||
                    Number(addons.staff || 0) > 0;

                  const statusMeta = STATUS_META[item.status] || STATUS_META.Active;
                  const StatusIcon = statusMeta.Icon;
                  const isMenuOpen = dropdownMenu?.id === rowId;

                  return (
                    <tr
                      key={rowId}
                      className={`transition-colors group ${isMenuOpen ? "bg-primary/5" : "hover:bg-gray-50/80"
                        }`}
                    >
                      {/* Madrasa & Code */}
                      <td className="py-4 px-6">
                        <div className="flex items-start gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#123628] to-[#1C7D5A] text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0 mt-0.5">
                            {String(item.name || "M").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-gray-900 group-hover:text-primary transition-colors">
                                {item.name}
                              </p>
                              <CopyableMadrasaId code={item.madrasa_code} />
                              {hasAddons && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                  <Sparkles className="w-2.5 h-2.5" /> Add-on
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500 flex items-center gap-1 truncate max-w-[260px]">
                              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span className="truncate">{item.location || item.address || "N/A"}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Admin & Contact */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-gray-800">
                            {item.admin || "N/A"}
                          </p>
                          <div className="flex flex-col gap-0.5 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-gray-400" />
                              {item.phone || "N/A"}
                            </span>
                            {item.email && (
                              <span className="inline-flex items-center gap-1.5 text-gray-400">
                                <Mail className="w-3 h-3" />
                                <span className="truncate max-w-[170px]">{item.email}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Capacity Usage */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="w-44 space-y-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500 font-medium inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-primary" />
                                Students
                              </span>
                              <span className="font-bold text-gray-800">
                                {studentCount}
                                <span className="text-gray-400 font-medium">
                                  /{formatLimitLabel(studentLimit)}
                                </span>
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${unlimitedStudents
                                  ? "bg-emerald-500/40 w-full"
                                  : studentPercent > 90
                                    ? "bg-rose-500"
                                    : studentPercent > 75
                                      ? "bg-amber-500"
                                      : "bg-primary"
                                  }`}
                                style={unlimitedStudents ? undefined : { width: `${studentPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-gray-500">
                            <span className="inline-flex items-center gap-1" title="Teachers">
                              <GraduationCap className="w-3 h-3 text-gray-400" />
                              <strong className="text-gray-700">{item.teachers || 0}</strong>/{formatLimitLabel(teacherLimit)}
                            </span>
                            <span className="text-gray-300">•</span>
                            <span className="inline-flex items-center gap-1" title="Staff">
                              <UserCheck className="w-3 h-3 text-gray-400" />
                              <strong className="text-gray-700">{item.staff || 0}</strong>/{formatLimitLabel(staffLimit)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Subscription Plan */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold border ${getPlanBadgeClass(
                              planName
                            )}`}
                          >
                            {planName}
                          </span>
                          <div className="text-xs text-gray-500">
                            {sub.price !== undefined ? (
                              <span>
                                <strong className="text-gray-700">৳{sub.price}</strong>
                                <span className="capitalize">/{billingCycle}</span>
                              </span>
                            ) : (
                              <span className="capitalize">{billingCycle}</span>
                            )}
                          </div>
                          {sub.nextBillingDate && (
                            <p className="text-[11px] text-gray-400 inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              Due: {new Date(sub.nextBillingDate).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusMeta.badge}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          {statusMeta.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMadrasa(item);
                              setIsViewOpen(true);
                              setDropdownMenu(null);
                            }}
                            title="Quick View"
                            className="p-2 text-gray-500 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            data-action-trigger="true"
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={(e) => handleToggleDropdown(e, item)}
                            className={`p-2 rounded-lg transition-all cursor-pointer ${isMenuOpen
                              ? "bg-primary text-white shadow-sm ring-2 ring-primary/20"
                              : "text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                              }`}
                            title="More Options"
                          >
                            <MoreVertical className="w-4 h-4" />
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


      </div>

      {/* Portal Action Dropdown Menu (never clipped by table overflow) */}
      {dropdownMenu &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              left: `${dropdownMenu.left}px`,
              ...(dropdownMenu.top !== undefined ? { top: `${dropdownMenu.top}px` } : {}),
              ...(dropdownMenu.bottom !== undefined ? { bottom: `${dropdownMenu.bottom}px` } : {}),
              maxHeight: "calc(100vh - 24px)",
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-56 bg-white rounded-2xl shadow-2xl border border-gray-200/90 z-[9990] py-1.5 overflow-y-auto animate-fade-in-down text-left"
          >
            <div className="px-3.5 py-2 border-b border-gray-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Actions
              </p>
              <p className="text-xs font-semibold text-gray-800 truncate mt-0.5">
                {dropdownMenu.item.name}
              </p>
            </div>

            <div className="py-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSelectedMadrasa(dropdownMenu.item);
                  setIsViewOpen(true);
                  setDropdownMenu(null);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm text-gray-700 hover:bg-blue-50/80 hover:text-blue-700 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-semibold leading-tight">View Details</p>
                  <p className="text-[11px] text-gray-400">Profile & subscription</p>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSelectedMadrasa(dropdownMenu.item);
                  setIsEditOpen(true);
                  setDropdownMenu(null);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm text-gray-700 hover:bg-amber-50/80 hover:text-amber-700 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Edit className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-semibold leading-tight">Edit Info</p>
                  <p className="text-[11px] text-gray-400">Update details & plan</p>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSelectedMadrasa(dropdownMenu.item);
                  setIsChangeStatusOpen(true);
                  setDropdownMenu(null);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm text-gray-700 hover:bg-emerald-50/80 hover:text-emerald-700 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-semibold leading-tight">Change Status</p>
                  <p className="text-[11px] text-gray-400">Active, suspend or block</p>
                </div>
              </button>
            </div>

            <div className="border-t border-gray-100 my-1" />

            <div className="py-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSelectedMadrasa(dropdownMenu.item);
                  setIsDeleteOpen(true);
                  setDropdownMenu(null);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-semibold leading-tight">Delete Madrasa</p>
                  <p className="text-[11px] text-rose-400">Permanently remove</p>
                </div>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Modals */}
      <AddMadrasaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          fetchMadrasas(true);
        }}
      />

      <ViewMadrasaModal
        isOpen={isViewOpen}
        onClose={() => setIsViewOpen(false)}
        madrasa={selectedMadrasa}
      />

      <EditMadrasaModal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          fetchMadrasas(true);
        }}
        madrasa={selectedMadrasa}
      />

      <ChangeStatusModal
        isOpen={isChangeStatusOpen}
        onClose={() => {
          setIsChangeStatusOpen(false);
          fetchMadrasas(true);
        }}
        madrasa={selectedMadrasa}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onDelete={async () => {
          if (!selectedMadrasa) return;
          try {
            await adminService.deleteMadrasa(selectedMadrasa._id || selectedMadrasa.id);
            toast.success("Madrasa deleted successfully!");
            fetchMadrasas(true);
          } catch (err) {
            toast.error(err.response?.data?.message || "Failed to delete madrasa.");
          }
        }}
        itemName={selectedMadrasa?.name}
      />
    </div>
  );
};

export default MadrasaList;
