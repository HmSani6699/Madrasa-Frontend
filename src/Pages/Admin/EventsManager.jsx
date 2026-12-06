import { useState, useEffect, useCallback, useMemo } from "react";
import {
  CalendarDays,
  Megaphone,
  Search,
  Plus,
  MapPin,
  Clock,
  Users,
  Eye,
  SquarePen,
  Trash2,
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import { toast } from "react-hot-toast";
import eventService from "../../services/eventService";

const PANEL_OPTIONS = [
  { id: "all", label: "সকল প্যানেল" },
  { id: "teacher", label: "শিক্ষক" },
  { id: "student", label: "শিক্ষার্থী" },
  { id: "guardian", label: "অভিভাবক" },
  { id: "talimat", label: "তালিমাত" },
  { id: "accountant", label: "হিসাবরক্ষক" },
  { id: "staff", label: "স্টাফ" },
];

const PANEL_LABEL_MAP = Object.fromEntries(PANEL_OPTIONS.map((p) => [p.id, p.label]));

const ENGLISH_PANEL_LABEL_MAP = {
  all: "All Panels",
  teacher: "Teachers",
  student: "Students",
  guardian: "Guardians",
  talimat: "Talimat",
  accountant: "Accountant",
  staff: "Staff",
};

const STATUS_LABELS = {
  active: "সক্রিয়",
  planned: "পরিকল্পিত",
  completed: "সম্পন্ন",
};

const PRIORITY_LABELS = {
  high: "জরুরি",
  medium: "মাঝারি",
  low: "সাধারণ",
};

const KIND_LABELS = {
  event: "ইভেন্ট",
  notice: "নোটিশ",
};

const toBnDigits = (val) =>
  String(val ?? "").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);

const isAutoAttendeesValue = (attendees, targetPanels) => {
  if (!attendees || !attendees.trim()) return true;
  const panels =
    Array.isArray(targetPanels) && targetPanels.length > 0 ? targetPanels : ["all"];
  const mappedEn = panels.includes("all")
    ? "All Panels"
    : panels.map((p) => ENGLISH_PANEL_LABEL_MAP[p] || p).join(", ");
  return attendees === "All Panels" || attendees === mappedEn;
};

const formatTargetPanelsDisplay = (event) => {
  const panels =
    Array.isArray(event.target_panels) && event.target_panels.length > 0
      ? event.target_panels
      : ["all"];
  if (isAutoAttendeesValue(event.attendees, panels)) {
    return panels.map((p) => PANEL_LABEL_MAP[p] || p).join(", ");
  }
  return event.attendees;
};

const getTodayDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const createEmptyForm = (kind = "event") => ({
  kind,
  title: "",
  description: "",
  date: getTodayDate(),
  time: "",
  location: "",
  attendees: "",
  target_panels: ["all"],
  status: kind === "notice" ? "active" : "planned",
  priority: "medium",
});

const STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  planned: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-slate-100 text-slate-600 border-slate-200",
};

const PRIORITY_BADGES = {
  high: "bg-rose-50 text-rose-700 border-rose-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

const KIND_BADGES = {
  event: "bg-[#1C7D5A]/10 text-[#1C7D5A] border-[#1C7D5A]/20",
  notice: "bg-amber-50 text-amber-700 border-amber-200",
};

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return toBnDigits(dateStr);
  return parsed.toLocaleDateString("bn-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getBnTimePeriod = (hours24) => {
  if (hours24 >= 5 && hours24 < 12) return "সকাল";
  if (hours24 >= 12 && hours24 < 16) return "দুপুর";
  if (hours24 >= 16 && hours24 < 18) return "বিকাল";
  if (hours24 >= 18 && hours24 < 20) return "সন্ধ্যা";
  return "রাত";
};

const formatDisplayTime = (timeStr) => {
  if (!timeStr) return "—";
  const amPmMatch = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const minutes = Number(amPmMatch[2]);
    const mer = amPmMatch[3].toLowerCase();
    if (mer === "pm" && hours < 12) hours += 12;
    if (mer === "am" && hours === 12) hours = 0;
    const displayHour = hours % 12 || 12;
    return `${getBnTimePeriod(hours)} ${toBnDigits(String(displayHour).padStart(2, "0"))}:${toBnDigits(String(minutes).padStart(2, "0"))}`;
  }
  const [hoursStr, minutesStr] = String(timeStr).split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return toBnDigits(timeStr);
  const displayHour = hours % 12 || 12;
  return `${getBnTimePeriod(hours)} ${toBnDigits(String(displayHour).padStart(2, "0"))}:${toBnDigits(String(minutes).padStart(2, "0"))}`;
};

const EventsManager = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("add"); // "add" | "edit"
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [formData, setFormData] = useState(() => createEmptyForm("event"));

  const [viewEvent, setViewEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchEvents = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await eventService.getEvents();
      if (res?.success) {
        setEvents(res.data || []);
      } else {
        setErrorMsg(res?.message || "ইভেন্ট ও নোটিশ লোড করতে ব্যর্থ হয়েছে");
      }
    } catch (err) {
      console.error("Failed to fetch events:", err);
      setErrorMsg(err?.response?.data?.message || "ইভেন্ট ও নোটিশ লোড করতে ব্যর্থ হয়েছে");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const notifyPanelsUpdated = () => {
    window.dispatchEvent(new CustomEvent("madrasa:events-updated"));
  };

  const filteredEvents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesSearch =
        !query ||
        (ev.title || "").toLowerCase().includes(query) ||
        (ev.description || "").toLowerCase().includes(query) ||
        (ev.location || "").toLowerCase().includes(query) ||
        (ev.attendees || "").toLowerCase().includes(query) ||
        formatTargetPanelsDisplay(ev).toLowerCase().includes(query);
      const matchesKind = kindFilter === "all" || ev.kind === kindFilter;
      const matchesStatus = statusFilter === "all" || ev.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || ev.priority === priorityFilter;
      return matchesSearch && matchesKind && matchesStatus && matchesPriority;
    });
  }, [events, searchTerm, kindFilter, statusFilter, priorityFilter]);

  const openAddModal = (defaultKind = "event") => {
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
    setSelectedEvent(ev);
    setFormData({
      kind: ev.kind || "event",
      title: ev.title || "",
      description: ev.description || "",
      date: ev.date || getTodayDate(),
      time: ev.time || "",
      location: ev.location || "",
      attendees: isAutoAttendeesValue(ev.attendees, panels) ? "" : ev.attendees,
      target_panels: panels,
      status: ev.status || "planned",
      priority: ev.priority || "medium",
    });
    setModalMode("edit");
    setIsFormModalOpen(true);
  };

  const toggleTargetPanel = (panelId) => {
    setFormData((prev) => {
      if (panelId === "all") {
        return { ...prev, target_panels: ["all"] };
      }
      const withoutAll = (prev.target_panels || []).filter((p) => p !== "all");
      const exists = withoutAll.includes(panelId);
      const next = exists
        ? withoutAll.filter((p) => p !== panelId)
        : [...withoutAll, panelId];
      return {
        ...prev,
        target_panels: next.length > 0 ? next : ["all"],
      };
    });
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
      return toast.error("অনুগ্রহ করে ইভেন্টের স্থান লিখুন");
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
        formData.target_panels && formData.target_panels.length > 0
          ? formData.target_panels
          : ["all"],
      status: formData.status,
      priority: formData.priority,
    };

    try {
      setSaving(true);
      if (modalMode === "add") {
        const res = await eventService.createEvent(payload);
        if (res?.success && res.data) {
          setEvents((prev) => [res.data, ...prev]);
          toast.success(
            formData.kind === "notice"
              ? "নির্বাচিত প্যানেলগুলোতে নোটিশ প্রকাশিত হয়েছে"
              : "ইভেন্ট সফলভাবে তৈরি হয়েছে"
          );
          notifyPanelsUpdated();
        }
      } else if (selectedEvent) {
        const targetId = selectedEvent._id || selectedEvent.id;
        const res = await eventService.updateEvent(targetId, payload);
        if (res?.success && res.data) {
          setEvents((prev) =>
            prev.map((ev) => ((ev._id || ev.id) === targetId ? res.data : ev))
          );
          toast.success(
            formData.kind === "notice"
              ? "নোটিশ সফলভাবে হালনাগাদ হয়েছে"
              : "ইভেন্ট সফলভাবে হালনাগাদ হয়েছে"
          );
          notifyPanelsUpdated();
        }
      }

      setIsFormModalOpen(false);
      setSelectedEvent(null);
    } catch (err) {
      console.error("Save event/notice error:", err);
      toast.error(err?.response?.data?.message || "তথ্য সংরক্ষণ করতে ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id || deleteTarget.id;
    try {
      setDeleting(true);
      const res = await eventService.deleteEvent(targetId);
      if (res?.success) {
        setEvents((prev) => prev.filter((ev) => (ev._id || ev.id) !== targetId));
        toast.success("সফলভাবে মুছে ফেলা হয়েছে");
        setDeleteTarget(null);
        notifyPanelsUpdated();
      }
    } catch (err) {
      console.error("Delete event/notice error:", err);
      toast.error(err?.response?.data?.message || "তথ্য মুছে ফেলতে ব্যর্থ হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            <ArrowLeft className="w-7 h-7 text-[#1C7D5A]" />
            ইভেন্ট ও নোটিশ ব্যবস্থাপনা
          </h1>

        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAddModal("notice")}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-[8px] font-bold text-sm cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm whitespace-nowrap"
          >
            <Megaphone className="w-4 h-4" />
            নোটিশ প্রকাশ করুন
          </button>
          <button
            type="button"
            onClick={() => openAddModal("event")}
            className="px-4 py-2.5 bg-[#1C7D5A] text-white rounded-[8px] font-bold text-sm cursor-pointer flex items-center justify-center gap-2 transition-all hover:bg-[#156347] active:scale-95 shadow-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            নতুন ইভেন্ট তৈরি করুন
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-rose-700 font-semibold">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={fetchEvents}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            পুনরায় চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-white rounded-[8px] border border-gray-200 shadow-sm overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <h2 className="text-[18px] font-semibold text-slate-800">
              ইভেন্ট ও নোটিশ তালিকা
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#1C7D5A18] text-[#1C7D5A] text-xs font-bold">
              {toBnDigits(filteredEvents.length)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="শিরোনাম, স্থান বা দর্শক খুঁজুন..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full sm:w-60 pl-9 pr-4 py-2 bg-white border border-slate-200 text-slate-900 text-sm rounded-[8px] outline-none focus:border-[#1C7D5A] transition-all"
              />
            </div>

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-medium text-slate-700 outline-none focus:border-[#1C7D5A]"
            >
              <option value="all">সকল ধরন</option>
              <option value="event">শুধুমাত্র ইভেন্ট</option>
              <option value="notice">শুধুমাত্র নোটিশ</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-medium text-slate-700 outline-none focus:border-[#1C7D5A]"
            >
              <option value="all">সকল অগ্রাধিকার</option>
              <option value="high">উচ্চ (জরুরি)</option>
              <option value="medium">মাঝারি</option>
              <option value="low">সাধারণ</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-medium text-slate-700 outline-none focus:border-[#1C7D5A]"
            >
              <option value="all">সকল অবস্থা</option>
              <option value="active">সক্রিয়</option>
              <option value="planned">পরিকল্পিত</option>
              <option value="completed">সম্পন্ন</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto whitespace-nowrap">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#1C7D5A18]">
              <tr>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700 w-12">
                  ক্রমিক
                </th>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700">
                  ধরন
                </th>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700">
                  শিরোনাম ও বিবরণ
                </th>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700">
                  তারিখ ও সময়
                </th>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700">
                  স্থান
                </th>
                <th className="px-5 py-3.5 text-[12px] font-black text-slate-700">
                  সংশ্লিষ্ট প্যানেল
                </th>
                <th className="px-5 py-3.5 text-center text-[12px] font-black text-slate-700">
                  অগ্রাধিকার
                </th>
                <th className="px-5 py-3.5 text-center text-[12px] font-black text-slate-700">
                  অবস্থা
                </th>
                <th className="px-5 py-3.5 text-center text-[12px] font-black text-slate-700">
                  কার্যক্রম
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="9" className="px-6 py-14 text-center text-slate-500 font-semibold">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
                      <span>ইভেন্ট ও নোটিশ লোড হচ্ছে...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredEvents.length > 0 ? (
                filteredEvents.map((event, index) => (
                  <tr
                    key={event._id || event.id}
                    className="group hover:bg-[#1C7D5A]/5 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-bold text-slate-500">
                      {toBnDigits(index + 1)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${KIND_BADGES[event.kind] || KIND_BADGES.event
                          }`}
                      >
                        {event.kind === "notice" ? (
                          <Megaphone className="w-3 h-3" />
                        ) : (
                          <CalendarDays className="w-3 h-3" />
                        )}
                        {KIND_LABELS[event.kind] || KIND_LABELS.event}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 max-w-xs">
                      <button
                        type="button"
                        onClick={() => setViewEvent(event)}
                        className="text-left font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors cursor-pointer line-clamp-1"
                      >
                        {event.title}
                      </button>
                      {event.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {event.description}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {formatDisplayDate(event.date)}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatDisplayTime(event.time)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 font-medium">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                        <span>{event.location || "—"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 font-medium">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{formatTargetPanelsDisplay(event)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${PRIORITY_BADGES[event.priority] || PRIORITY_BADGES.low
                          }`}
                      >
                        {event.priority === "high" && <AlertCircle className="w-3 h-3" />}
                        {PRIORITY_LABELS[event.priority] || event.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${STATUS_BADGES[event.status] || STATUS_BADGES.planned
                          }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${event.status === "active"
                            ? "bg-emerald-500"
                            : event.status === "planned"
                              ? "bg-blue-500"
                              : "bg-slate-400"
                            }`}
                        />
                        {STATUS_LABELS[event.status] || event.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          title="বিস্তারিত দেখুন"
                          onClick={() => setViewEvent(event)}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="সম্পাদনা / সময় পরিবর্তন"
                          onClick={() => openEditModal(event)}
                          className="p-1.5 text-[#1C7D5A] hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <SquarePen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="মুছে ফেলুন"
                          onClick={() => setDeleteTarget(event)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="px-6 py-12 text-center text-slate-400 font-bold">
                    কোনো ইভেন্ট বা নোটিশ পাওয়া যায়নি। মাদ্রাসার সকল প্যানেলে জানাতে নতুন একটি তৈরি করুন।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Event or Notice Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-xl shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-[#1C7D5A18] text-[#1C7D5A] rounded-lg flex items-center justify-center">
                  {formData.kind === "notice" ? (
                    <Megaphone className="w-5 h-5" />
                  ) : (
                    <CalendarDays className="w-5 h-5" />
                  )}
                </div>
                <h2 className="text-lg font-bold text-slate-800">
                  {modalMode === "add"
                    ? formData.kind === "notice"
                      ? "নতুন নোটিশ প্রকাশ করুন"
                      : "নতুন ইভেন্ট তৈরি করুন"
                    : formData.kind === "notice"
                      ? "নোটিশ সম্পাদনা করুন"
                      : "ইভেন্ট সম্পাদনা / সময় পরিবর্তন"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4 overflow-y-auto">
              {/* Kind Switcher */}
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  ধরন *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "event", label: "ইভেন্ট / অনুষ্ঠান", icon: CalendarDays },
                    { id: "notice", label: "দাপ্তরিক নোটিশ", icon: Megaphone },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = formData.kind === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            kind: item.id,
                            status:
                              modalMode === "add"
                                ? item.id === "notice"
                                  ? "active"
                                  : "planned"
                                : prev.status,
                          }))
                        }
                        className={`px-3.5 py-2.5 rounded-[8px] border text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${active
                          ? "border-[#1C7D5A] bg-[#1C7D5A14] text-[#1C7D5A]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  {formData.kind === "notice" ? "নোটিশের শিরোনাম *" : "ইভেন্টের শিরোনাম *"}
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={
                    formData.kind === "notice"
                      ? "যেমন: ঈদুল ফিতরের ছুটির নোটিশ"
                      : "যেমন: বার্ষিক ক্রীড়া ও সাংস্কৃতিক অনুষ্ঠান"
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  বিস্তারিত বিবরণ
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="সকল প্যানেলে প্রদর্শনের জন্য নোটিশ বা ইভেন্টের বিস্তারিত নির্দেশনা লিখুন..."
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    তারিখ *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    সময়
                  </label>
                  <input
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    স্থান {formData.kind === "event" ? "*" : "(ঐচ্ছিক)"}
                  </label>
                  <input
                    type="text"
                    required={formData.kind === "event"}
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder={
                      formData.kind === "notice"
                        ? "যেমন: মাদ্রাসা নোটিশ বোর্ড"
                        : "যেমন: মাদ্রাসা মিলনায়তন"
                    }
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    দর্শক / অংশগ্রহণকারী (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={formData.attendees}
                    onChange={(e) => setFormData({ ...formData, attendees: e.target.value })}
                    placeholder="নির্বাচিত প্যানেল থেকে স্বয়ংক্রিয়ভাবে পূরণ হবে"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              {/* Target Panels */}
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  কোন প্যানেলে প্রদর্শিত হবে
                </label>
                <div className="flex flex-wrap gap-2">
                  {PANEL_OPTIONS.map((panel) => {
                    const selected = (formData.target_panels || []).includes(panel.id);
                    return (
                      <button
                        key={panel.id}
                        type="button"
                        onClick={() => toggleTargetPanel(panel.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${selected
                          ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#1C7D5A]/40"
                          }`}
                      >
                        {panel.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    অগ্রাধিকার
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="high">উচ্চ (জরুরি)</option>
                    <option value="medium">মাঝারি</option>
                    <option value="low">সাধারণ</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    অবস্থা
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="active">সক্রিয়</option>
                    <option value="planned">পরিকল্পিত</option>
                    <option value="completed">সম্পন্ন</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#1C7D5A] hover:bg-[#156347] text-white text-sm font-bold rounded-[8px] transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {modalMode === "add"
                    ? formData.kind === "notice"
                      ? "নোটিশ প্রকাশ করুন"
                      : "ইভেন্ট তৈরি করুন"
                    : "পরিবর্তন সংরক্ষণ করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event / Notice Details Modal */}
      {viewEvent && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${KIND_BADGES[viewEvent.kind] || KIND_BADGES.event
                    }`}
                >
                  {KIND_LABELS[viewEvent.kind] || KIND_LABELS.event}
                </span>
                <h3 className="text-lg font-bold text-slate-800">বিস্তারিত তথ্য</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewEvent(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <p className="text-xs font-bold text-slate-400">শিরোনাম</p>
                <p className="text-base font-bold text-slate-800 mt-0.5">{viewEvent.title}</p>
              </div>
              {viewEvent.description && (
                <div>
                  <p className="text-xs font-bold text-slate-400">বিবরণ</p>
                  <p className="text-slate-700 mt-0.5 whitespace-pre-line leading-relaxed">
                    {viewEvent.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-400">তারিখ</p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {formatDisplayDate(viewEvent.date)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">সময়</p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {formatDisplayTime(viewEvent.time)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-400">স্থান</p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {viewEvent.location || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">সংশ্লিষ্ট প্যানেল</p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {(viewEvent.target_panels || ["all"])
                      .map((p) => PANEL_LABEL_MAP[p] || p)
                      .join(", ")}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-400">অগ্রাধিকার</p>
                  <span
                    className={`mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${PRIORITY_BADGES[viewEvent.priority] || PRIORITY_BADGES.low
                      }`}
                  >
                    {PRIORITY_LABELS[viewEvent.priority] || viewEvent.priority}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400">অবস্থা</p>
                  <span
                    className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGES[viewEvent.status] || STATUS_BADGES.planned
                      }`}
                  >
                    {STATUS_LABELS[viewEvent.status] || viewEvent.status}
                  </span>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewEvent;
                    setViewEvent(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#156347] text-white font-bold rounded-[8px] cursor-pointer"
                >
                  সম্পাদনা
                </button>
                <button
                  type="button"
                  onClick={() => setViewEvent(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 font-bold rounded-[8px] hover:bg-slate-50 cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm shadow-2xl border border-slate-200 p-6 animate-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-slate-800">
              {deleteTarget.kind === "notice" ? "নোটিশ মুছে ফেলবেন?" : "ইভেন্ট মুছে ফেলবেন?"}
            </h3>
            <p className="text-sm text-slate-600 mt-2">
              আপনি কি নিশ্চিতভাবে{" "}
              <span className="font-bold text-slate-800">{deleteTarget.title}</span>{" "}
              মুছে ফেলতে চান?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-[8px] cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-[8px] cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventsManager;
