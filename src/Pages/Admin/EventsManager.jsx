import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  CalendarDays,
  Megaphone,
  Palmtree,
  Search,
  Plus,
  MapPin,
  Clock,
  Users,
  Eye,
  EyeOff,
  SquarePen,
  Trash2,
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  CalendarClock,
  FileText,
} from "lucide-react";
import { toast } from "react-hot-toast";
import eventService from "../../services/eventService";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import FilterDropdown from "../../components/FilterDropdown";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";
import {
  PANEL_OPTIONS,
  PANEL_LABEL_MAP,
  KIND_LABELS,
  KIND_BADGES,
  PRIORITY_OPTIONS,
  PRIORITY_LABELS,
  PRIORITY_BADGES,
  STATUS_OPTIONS,
  STATUS_LABELS,
  STATUS_BADGES,
  STATUS_DOT,
  SORT_OPTIONS,
  getTodayDate,
  createEmptyForm,
  isAutoAttendeesValue,
  formatTargetPanelsList,
  formatDisplayDate,
  formatDisplayTime,
} from "./Events/eventConstants";
import EventFormModal from "./Events/EventFormModal";
import EventDetailModal from "./Events/EventDetailModal";
import EventDeleteModal from "./Events/EventDeleteModal";

const KIND_ICONS = {
  notice: Megaphone,
  event: CalendarDays,
  holiday: Palmtree,
};

const EMPTY_STATS = {
  total: 0,
  events: 0,
  notices: 0,
  holidays: 0,
  highPriority: 0,
  activeCount: 0,
  plannedCount: 0,
  completedCount: 0,
  upcomingCount: 0,
};

const EventsManager = () => {
  // Server data states
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  // Loading & error states
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Filters & pagination (100% server-side)
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [kindFilter, setKindFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [panelFilter, setPanelFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("date_desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("add");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [formData, setFormData] = useState(() => createEmptyForm("notice"));
  const [viewEvent, setViewEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const hasLoadedOnceRef = useRef(false);

  // Reset to page 1 when search or filters change
  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    kindFilter,
    statusFilter,
    priorityFilter,
    panelFilter,
    visibilityFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const fetchEvents = useCallback(
    async ({ signal, silent = false } = {}) => {
      try {
        if (!hasLoadedOnceRef.current) setLoading(true);
        else if (silent) setRefreshing(true);
        else setFetching(true);

        setErrorMsg("");

        const params = {
          page,
          limit,
          sort: sortBy,
          includeStats: "true",
        };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (kindFilter !== "all") params.kind = kindFilter;
        if (statusFilter !== "all") params.status = statusFilter;
        if (priorityFilter !== "all") params.priority = priorityFilter;
        if (panelFilter !== "all") params.panel = panelFilter;
        if (visibilityFilter === "active") params.is_active = "true";
        if (visibilityFilter === "hidden") params.is_active = "false";
        if (dateFrom) params.date_from = dateFrom;
        if (dateTo) params.date_to = dateTo;

        const res = await eventService.getEvents(params, signal ? { signal } : {});
        if (res?.success) {
          setEvents(Array.isArray(res.data) ? res.data : []);
          if (res.pagination) setPagination(res.pagination);
          if (res.stats) setStats(res.stats);
          hasLoadedOnceRef.current = true;
        } else {
          setErrorMsg(res?.message || "নোটিশ ও অনুষ্ঠান লোড করতে ব্যর্থ হয়েছে");
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        console.error("Failed to fetch events:", err);
        setErrorMsg(
          err?.response?.data?.message || "নোটিশ ও অনুষ্ঠান লোড করতে ব্যর্থ হয়েছে"
        );
      } finally {
        setLoading(false);
        setFetching(false);
        setRefreshing(false);
      }
    },
    [
      page,
      limit,
      sortBy,
      debouncedSearch,
      kindFilter,
      statusFilter,
      priorityFilter,
      panelFilter,
      visibilityFilter,
      dateFrom,
      dateTo,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchEvents({ signal: controller.signal });
    return () => controller.abort();
  }, [fetchEvents]);

  const notifyPanelsUpdated = () => {
    window.dispatchEvent(new CustomEvent("madrasa:events-updated"));
  };

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (panelFilter !== "all" ? 1 : 0) +
    (visibilityFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (sortBy !== "date_desc" ? 1 : 0);

  const hasAnyFilter =
    Boolean(searchTerm.trim()) || kindFilter !== "all" || activeFilterCount > 0;

  const resetAllFilters = () => {
    setSearchTerm("");
    setKindFilter("all");
    setStatusFilter("all");
    setPriorityFilter("all");
    setPanelFilter("all");
    setVisibilityFilter("all");
    setDateFrom("");
    setDateTo("");
    setSortBy("date_desc");
    setPage(1);
  };

  const openAddModal = (defaultKind = "notice") => {
    setFormData(createEmptyForm(defaultKind));
    setSelectedEvent(null);
    setModalMode("add");
    setIsFormModalOpen(true);
  };

  const openEditModal = (ev) => {
    const panels =
      Array.isArray(ev.target_panels) && ev.target_panels.length > 0
        ? ev.target_panels
        : ["all"];
    const customAttendees =
      ev.raw_attendees !== undefined
        ? ev.raw_attendees
        : isAutoAttendeesValue(ev.attendees, panels)
          ? ""
          : ev.attendees;

    setSelectedEvent(ev);
    setFormData({
      kind: ev.kind || "notice",
      title: ev.title || "",
      description: ev.description || "",
      date: ev.date || getTodayDate(),
      time: ev.time || "",
      location: ev.location || "",
      attendees: customAttendees || "",
      target_panels: panels,
      status: ev.status || "active",
      priority: ev.priority || "medium",
      is_active: ev.is_active !== false,
    });
    setModalMode("edit");
    setIsFormModalOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      return toast.error("অনুগ্রহ করে একটি শিরোনাম লিখুন");
    }
    if (!formData.date) {
      return toast.error("অনুগ্রহ করে একটি তারিখ নির্বাচন করুন");
    }
    if (formData.kind === "event" && !formData.location.trim()) {
      return toast.error("অনুগ্রহ করে অনুষ্ঠানের স্থান লিখুন");
    }

    const payload = {
      kind: formData.kind,
      title: formData.title.trim(),
      description: formData.description.trim(),
      date: formData.date,
      time: formData.time || "",
      location: formData.location.trim(),
      attendees: formData.attendees.trim(),
      target_panels:
        Array.isArray(formData.target_panels) && formData.target_panels.length > 0
          ? formData.target_panels
          : ["all"],
      status: formData.status,
      priority: formData.priority,
      is_active: Boolean(formData.is_active),
    };

    try {
      setSaving(true);
      if (modalMode === "add") {
        const res = await eventService.createEvent(payload);
        if (res?.success) {
          toast.success(
            formData.kind === "notice"
              ? "নোটিশ সফলভাবে প্রকাশিত হয়েছে"
              : formData.kind === "holiday"
                ? "ছুটির ঘোষণা প্রকাশিত হয়েছে"
                : "অনুষ্ঠান সফলভাবে যুক্ত হয়েছে"
          );
          setIsFormModalOpen(false);
          setSelectedEvent(null);
          notifyPanelsUpdated();
          if (page !== 1) setPage(1);
          else fetchEvents({ silent: true });
        }
      } else if (selectedEvent) {
        const targetId = selectedEvent._id || selectedEvent.id;
        const res = await eventService.updateEvent(targetId, payload);
        if (res?.success) {
          toast.success("পরিবর্তন সফলভাবে সংরক্ষিত হয়েছে");
          setIsFormModalOpen(false);
          setSelectedEvent(null);
          notifyPanelsUpdated();
          fetchEvents({ silent: true });
        }
      }
    } catch (err) {
      console.error("Save event/notice error:", err);
      toast.error(err?.response?.data?.message || "তথ্য সংরক্ষণ করতে ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (ev, nextStatus) => {
    const targetId = ev._id || ev.id;
    if (!targetId || ev.status === nextStatus) return;
    try {
      setStatusUpdatingId(targetId);
      const res = await eventService.updateStatus(targetId, { status: nextStatus });
      if (res?.success && res.data) {
        setEvents((prev) =>
          prev.map((row) => ((row._id || row.id) === targetId ? res.data : row))
        );
        toast.success(`অবস্থা “${STATUS_LABELS[nextStatus]}” করা হয়েছে`);
        notifyPanelsUpdated();
        fetchEvents({ silent: true });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "অবস্থা পরিবর্তন করতে ব্যর্থ হয়েছে");
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleToggleVisibility = async (ev) => {
    const targetId = ev._id || ev.id;
    const nextActive = !ev.is_active;
    try {
      setStatusUpdatingId(targetId);
      const res = await eventService.updateStatus(targetId, { is_active: nextActive });
      if (res?.success && res.data) {
        setEvents((prev) =>
          prev.map((row) => ((row._id || row.id) === targetId ? res.data : row))
        );
        toast.success(
          nextActive ? "প্যানেলগুলোতে দৃশ্যমান করা হয়েছে" : "প্যানেলগুলো থেকে লুকানো হয়েছে"
        );
        notifyPanelsUpdated();
        fetchEvents({ silent: true });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "দৃশ্যমানতা পরিবর্তন ব্যর্থ হয়েছে");
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id || deleteTarget.id;
    try {
      setDeleting(true);
      const res = await eventService.deleteEvent(targetId);
      if (res?.success) {
        toast.success("সফলভাবে মুছে ফেলা হয়েছে");
        setDeleteTarget(null);
        setViewEvent(null);
        notifyPanelsUpdated();
        if (events.length === 1 && page > 1) {
          setPage((p) => p - 1);
        } else {
          fetchEvents({ silent: true });
        }
      }
    } catch (err) {
      console.error("Delete event/notice error:", err);
      toast.error(err?.response?.data?.message || "তথ্য মুছে ফেলতে ব্যর্থ হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  const kpiCards = useMemo(
    () => [
      {
        label: "মোট প্রকাশনা",
        value: stats.total,
        sub: `${toBnNumber(stats.notices)} নোটিশ • ${toBnNumber(stats.events)} অনুষ্ঠান • ${toBnNumber(stats.holidays)} ছুটি`,
        icon: Sparkles,
        iconBg: "bg-[#e8f5f0]",
        iconColor: "text-[#1C7D5A]",
      },
      {
        label: "সক্রিয় ও দৃশ্যমান",
        value: stats.activeCount,
        sub: `পরিকল্পিত: ${toBnNumber(stats.plannedCount)} টি`,
        icon: CheckCircle2,
        iconBg: "bg-[#e7f8ef]",
        iconColor: "text-[#16a34a]",
      },
      {
        label: "জরুরি বিজ্ঞপ্তি",
        value: stats.highPriority,
        sub: "চলমান উচ্চ অগ্রাধিকার",
        icon: AlertCircle,
        iconBg: "bg-[#feecec]",
        iconColor: "text-[#e11d48]",
      },
      {
        label: "আসন্ন কার্যক্রম",
        value: stats.upcomingCount,
        sub: `সম্পন্ন: ${toBnNumber(stats.completedCount)} টি`,
        icon: CalendarClock,
        iconBg: "bg-[#fef6e4]",
        iconColor: "text-[#d97706]",
      },
    ],
    [stats]
  );

  const kindTabs = useMemo(
    () => [
      { id: "all", label: "সকল", count: stats.total },
      { id: "notice", label: "নোটিশ", count: stats.notices },
      { id: "event", label: "অনুষ্ঠান", count: stats.events },
      { id: "holiday", label: "ছুটি", count: stats.holidays },
    ],
    [stats]
  );

  const isSearching = searchTerm !== debouncedSearch || fetching;

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Emerald & Gold Hero Banner */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-12 -right-10 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 left-1/3 w-64 h-44 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Megaphone className="w-3.5 h-3.5 text-[#F2B83B]" />
              মাদ্রাসা ঘোষণা কেন্দ্র
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              নোটিশ ও অনুষ্ঠান
            </h1>
            <p className="text-sm text-white/80 font-medium leading-relaxed">
              শিক্ষক, শিক্ষার্থী, অভিভাবক ও স্টাফ প্যানেলে এক ক্লিকে নোটিশ, অনুষ্ঠান ও ছুটির ঘোষণা প্রকাশ ও পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openAddModal("notice")}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] rounded-[8px] font-extrabold text-sm cursor-pointer inline-flex items-center gap-2 transition-all active:scale-95 shadow-sm whitespace-nowrap"
            >
              <Megaphone className="w-4 h-4" />
              নতুন নোটিশ
            </button>
            <button
              type="button"
              onClick={() => openAddModal("event")}
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-[8px] font-bold text-sm cursor-pointer inline-flex items-center gap-2 transition-all backdrop-blur-xs whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              নতুন অনুষ্ঠান
            </button>
            <button
              type="button"
              onClick={() => fetchEvents({ silent: true })}
              disabled={refreshing || loading}
              title="তথ্য রিফ্রেশ করুন"
              className="h-10 w-10 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-[8px] inline-flex items-center justify-center transition-all backdrop-blur-xs cursor-pointer disabled:opacity-60"
              aria-label="রিফ্রেশ করুন"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards (100% Backend-Driven) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/30 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500">{card.label}</span>
                <div
                  className={`w-9 h-9 rounded-xl ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <div className="mt-3">
                {loading ? (
                  <div className="h-8 w-16 rounded-lg bg-slate-100 animate-pulse" />
                ) : (
                  <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                    {toBnNumber(card.value)}
                  </p>
                )}
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5 truncate">
                  {card.sub}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-rose-700 font-semibold">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => fetchEvents()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            পুনরায় চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Top Segmented Tabs + Search + Filter Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
            {/* Segmented Kind Tabs */}
            <div className="inline-flex items-center gap-1 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 overflow-x-auto max-w-full">
              {kindTabs.map((tab) => {
                const active = kindFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setKindFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${active
                      ? "bg-white text-[#123628] shadow-xs"
                      : "text-slate-600 hover:text-[#123628]"
                      }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${active
                        ? "bg-[#e8f5f0] text-[#1C7D5A]"
                        : "bg-slate-200/70 text-slate-500"
                        }`}
                    >
                      {toBnNumber(tab.count)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search + Collapsible FilterDropdown */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-72 sm:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="শিরোনাম, বিবরণ বা স্থান খুঁজুন..."
                  className="w-full h-10 pl-9 pr-9 bg-slate-50 border border-slate-200 text-slate-900 text-sm font-medium rounded-[8px] outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
                />
                {isSearching ? (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#1C7D5A] animate-spin" />
                ) : (
                  searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                      aria-label="সার্চ মুছুন"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>

              <FilterDropdown
                label="ফিল্টার"
                activeCount={activeFilterCount}
                onReset={() => {
                  setStatusFilter("all");
                  setPriorityFilter("all");
                  setPanelFilter("all");
                  setVisibilityFilter("all");
                  setDateFrom("");
                  setDateTo("");
                  setSortBy("date_desc");
                }}
                widthClass="w-80 sm:w-96"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      অবস্থা
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    >
                      <option value="all">সকল অবস্থা</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      অগ্রাধিকার
                    </label>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    >
                      <option value="all">সকল অগ্রাধিকার</option>
                      {PRIORITY_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      প্যানেল
                    </label>
                    <select
                      value={panelFilter}
                      onChange={(e) => setPanelFilter(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    >
                      {PANEL_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      দৃশ্যমানতা
                    </label>
                    <select
                      value={visibilityFilter}
                      onChange={(e) => setVisibilityFilter(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    >
                      <option value="all">সকল</option>
                      <option value="active">দৃশ্যমান</option>
                      <option value="hidden">লুকানো</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      তারিখ থেকে
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                      তারিখ পর্যন্ত
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 mb-1 block">
                    সাজানোর ক্রম
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </FilterDropdown>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {statusFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  অবস্থা: {STATUS_LABELS[statusFilter]}
                  <X className="w-3 h-3" />
                </button>
              )}
              {priorityFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setPriorityFilter("all")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  অগ্রাধিকার: {PRIORITY_LABELS[priorityFilter]}
                  <X className="w-3 h-3" />
                </button>
              )}
              {panelFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setPanelFilter("all")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  প্যানেল: {PANEL_LABEL_MAP[panelFilter] || panelFilter}
                  <X className="w-3 h-3" />
                </button>
              )}
              {visibilityFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setVisibilityFilter("all")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  {visibilityFilter === "active" ? "শুধু দৃশ্যমান" : "শুধু লুকানো"}
                  <X className="w-3 h-3" />
                </button>
              )}
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  তারিখ: {dateFrom ? formatDisplayDate(dateFrom) : "শুরু"} —{" "}
                  {dateTo ? formatDisplayDate(dateTo) : "বর্তমান"}
                  <X className="w-3 h-3" />
                </button>
              )}
              {sortBy !== "date_desc" && (
                <button
                  type="button"
                  onClick={() => setSortBy("date_desc")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold cursor-pointer hover:bg-[#d8ede4]"
                >
                  ক্রম: {SORT_OPTIONS.find((s) => s.id === sortBy)?.label}
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Subtle Progress Bar during background fetch */}
        <div className="relative h-0.5 w-full bg-transparent overflow-hidden">
          {(fetching || refreshing) && (
            <div className="absolute inset-0 bg-[#1C7D5A]/20">
              <div className="h-full w-1/3 bg-[#1C7D5A] animate-[pulse_0.9s_ease-in-out_infinite] rounded-full" />
            </div>
          )}
        </div>

        {/* Table */}
        <div
          className={`overflow-x-auto transition-opacity duration-200 ${fetching && !loading ? "opacity-65" : "opacity-100"
            }`}
        >
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead className="bg-[#f4f8f6] border-b border-slate-100">
              <tr className="whitespace-nowrap">
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 w-12 text-center">
                  ক্রম
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 w-28">
                  ধরন
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600">
                  শিরোনাম ও বিবরণ
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 w-40">
                  তারিখ ও সময়
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 w-40">
                  স্থান
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 w-44">
                  প্যানেল
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 text-center w-24">
                  অগ্রাধিকার
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 text-center w-32">
                  অবস্থা
                </th>
                <th className="px-4 py-3.5 text-xs font-extrabold text-slate-600 text-center w-36">
                  কার্যক্রম
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="whitespace-nowrap">
                    <td className="px-4 py-4">
                      <div className="h-4 w-6 mx-auto bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-16 bg-slate-100 rounded-full animate-pulse" />
                    </td>
                    <td className="px-4 py-4 space-y-1.5">
                      <div className="h-4 w-48 bg-slate-100 rounded animate-pulse" />
                      <div className="h-3 w-64 bg-slate-100/70 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-4 space-y-1.5">
                      <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
                      <div className="h-3 w-16 bg-slate-100/70 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-5 w-24 bg-slate-100 rounded-full animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-6 w-14 mx-auto bg-slate-100 rounded-full animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-7 w-20 mx-auto bg-slate-100 rounded-full animate-pulse" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-7 w-24 mx-auto bg-slate-100 rounded-lg animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : events.length > 0 ? (
                events.map((ev, index) => {
                  const rowId = ev._id || ev.id;
                  const serial = (pagination.page - 1) * pagination.limit + index + 1;
                  const KindIcon = KIND_ICONS[ev.kind] || Megaphone;
                  const panelLabels = formatTargetPanelsList(ev);
                  const visiblePanels = panelLabels.slice(0, 2);
                  const extraPanelsCount = panelLabels.length - visiblePanels.length;
                  const isRowUpdating = statusUpdatingId === rowId;

                  return (
                    <tr
                      key={rowId}
                      className={`group hover:bg-slate-50/80 transition-colors ${!ev.is_active ? "bg-slate-50/40" : ""
                        }`}
                    >
                      <td className="px-4 py-3.5 text-center font-bold text-slate-400 text-xs">
                        {toBnNumber(serial)}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${KIND_BADGES[ev.kind] || KIND_BADGES.event
                            }`}
                        >
                          <KindIcon className="w-3 h-3" />
                          {KIND_LABELS[ev.kind] || "অনুষ্ঠান"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewEvent(ev)}
                              className={`text-left font-bold hover:text-[#1C7D5A] transition-colors cursor-pointer line-clamp-1 ${ev.is_active ? "text-slate-900" : "text-slate-500"
                                }`}
                            >
                              {ev.title}
                            </button>
                            {ev.description && (
                              <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                {ev.description}
                              </p>
                            )}
                          </div>
                          {!ev.is_active && (
                            <span
                              title="প্যানেলগুলোতে লুকানো আছে"
                              className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-500 text-[10px] font-bold"
                            >
                              লুকানো
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-bold text-slate-800 text-[13px]">
                          {formatDisplayDate(ev.date)}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {formatDisplayTime(ev.time)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                        <div className="flex items-center gap-1.5 max-w-[160px]">
                          <MapPin className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0" />
                          <span className="truncate">{ev.location || "—"}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {visiblePanels.map((label, pIdx) => (
                            <span
                              key={`${rowId}-p-${pIdx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-bold whitespace-nowrap"
                            >
                              {pIdx === 0 && <Users className="w-2.5 h-2.5 text-[#1C7D5A]" />}
                              {label}
                            </span>
                          ))}
                          {extraPanelsCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                              +{toBnNumber(extraPanelsCount)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${PRIORITY_BADGES[ev.priority] || PRIORITY_BADGES.medium
                            }`}
                        >
                          {ev.priority === "high" && <AlertCircle className="w-3 h-3" />}
                          {PRIORITY_LABELS[ev.priority] || ev.priority}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <div className="inline-flex items-center justify-center">
                          <span
                            className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-[11px] font-bold border ${STATUS_BADGES[ev.status] || STATUS_BADGES.active
                              }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[ev.status] || STATUS_DOT.active
                                }`}
                            />
                            <select
                              value={ev.status}
                              disabled={isRowUpdating}
                              aria-label="অবস্থা পরিবর্তন করুন"
                              onChange={(e) => handleQuickStatusChange(ev, e.target.value)}
                              className="bg-transparent outline-none cursor-pointer font-bold pr-1 disabled:opacity-50"
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id} className="text-slate-800">
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            disabled={isRowUpdating}
                            title={
                              ev.is_active
                                ? "প্যানেল থেকে লুকান"
                                : "প্যানেলে দৃশ্যমান করুন"
                            }
                            onClick={() => handleToggleVisibility(ev)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${ev.is_active
                              ? "text-emerald-600 hover:bg-emerald-50"
                              : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              }`}
                          >
                            {ev.is_active ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="বিস্তারিত দেখুন"
                            onClick={() => setViewEvent(ev)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="সম্পাদনা"
                            onClick={() => openEditModal(ev)}
                            className="p-1.5 text-[#1C7D5A] hover:bg-[#e8f5f0] rounded-lg transition-colors cursor-pointer"
                          >
                            <SquarePen className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="মুছে ফেলুন"
                            onClick={() => setDeleteTarget(ev)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="px-6 py-16 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                        <Megaphone className="w-7 h-7" />
                      </div>
                      <div>
                        <p className="text-base font-extrabold text-slate-800">
                          {hasAnyFilter
                            ? "ফিল্টার অনুযায়ী কোনো তথ্য পাওয়া যায়নি"
                            : "এখনো কোনো নোটিশ বা অনুষ্ঠান নেই"}
                        </p>
                        <p className="text-xs font-medium text-slate-500 mt-1">
                          {hasAnyFilter
                            ? "অন্য কোনো শব্দ বা ফিল্টার দিয়ে আবার চেষ্টা করুন।"
                            : "সকল প্যানেলে ঘোষণা পাঠাতে নতুন নোটিশ বা অনুষ্ঠান যুক্ত করুন।"}
                        </p>
                      </div>
                      <div className="pt-1 flex items-center justify-center gap-2">
                        {hasAnyFilter ? (
                          <button
                            type="button"
                            onClick={resetAllFilters}
                            className="h-9 px-4 bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] rounded-[8px] text-xs font-extrabold cursor-pointer"
                          >
                            সকল ফিল্টার রিসেট করুন
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openAddModal("notice")}
                            className="h-9 px-4 bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            প্রথম নোটিশ প্রকাশ করুন
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Reusable Backend Pagination */}
        {!loading && pagination.total > 0 && (
          <ServerPagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => setPage(nextPage)}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
            itemLabel="টি নোটিশ ও অনুষ্ঠান"
          />
        )}
      </div>

      {/* Modals */}
      <EventFormModal
        open={isFormModalOpen}
        mode={modalMode}
        formData={formData}
        setFormData={setFormData}
        saving={saving}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={handleSaveEvent}
      />

      <EventDetailModal
        item={viewEvent}
        onClose={() => setViewEvent(null)}
        onEdit={(target) => {
          setViewEvent(null);
          openEditModal(target);
        }}
        onDelete={(target) => {
          setViewEvent(null);
          setDeleteTarget(target);
        }}
      />

      <EventDeleteModal
        target={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

export default EventsManager;
