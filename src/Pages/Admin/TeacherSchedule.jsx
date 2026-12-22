import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  ChevronDown,
  Clock,
  Filter,
  Printer,
  Coffee,
  BookOpen,
  User,
  Check,
  Loader2,
  ArrowLeft,
  Search,
  X,
  MapPin,
  AlertTriangle,
  ExternalLink,
  School,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import Modal from "../../components/Modal";
import ExportMenu from "../../components/ExportMenu";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { usePortalSettings } from "../../context/PortalSettingsContext";
import {
  exportToCSV,
  buildPrintBrandingHeaderHtml,
  PRINT_BRANDING_CSS,
  printDocumentWithWait,
  escapeHtml,
  setPrintBrandingDefaults,
} from "../../utils/reportExport";

const ALL_DAYS = [
  { key: "Saturday", bn: "শনিবার", shortBn: "শনি" },
  { key: "Sunday", bn: "রবিবার", shortBn: "রবি" },
  { key: "Monday", bn: "সোমবার", shortBn: "সোম" },
  { key: "Tuesday", bn: "মঙ্গলবার", shortBn: "মঙ্গল" },
  { key: "Wednesday", bn: "বুধবার", shortBn: "বুধ" },
  { key: "Thursday", bn: "বৃহস্পতিবার", shortBn: "বৃহঃ" },
  { key: "Friday", bn: "শুক্রবার", shortBn: "শুক্র" },
];

const DEFAULT_PERIOD_SLOTS = [
  { id: "p1", name: "১ম পিরিয়ড", startTime: "08:00", endTime: "08:45", isBreak: false },
  { id: "p2", name: "২য় পিরিয়ড", startTime: "08:45", endTime: "09:30", isBreak: false },
  { id: "p3", name: "৩য় পিরিয়ড", startTime: "09:30", endTime: "10:15", isBreak: false },
  { id: "b1", name: "বিরতি", startTime: "10:15", endTime: "10:30", isBreak: true },
  { id: "p4", name: "৪র্থ পিরিয়ড", startTime: "10:30", endTime: "11:15", isBreak: false },
  { id: "p5", name: "৫ম পিরিয়ড", startTime: "11:15", endTime: "12:00", isBreak: false },
  { id: "p6", name: "৬ষ্ঠ পিরিয়ড", startTime: "12:00", endTime: "12:45", isBreak: false },
];

const BN_ORDINALS = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম", "১১শ", "১২শ"];

const SUBJECT_CARD_PALETTES = [
  {
    bg: "bg-emerald-50/90 hover:bg-emerald-100/80 border-emerald-200/80",
    title: "text-emerald-900",
    sub: "text-emerald-700/90",
  },
  {
    bg: "bg-sky-50/90 hover:bg-sky-100/80 border-sky-200/80",
    title: "text-sky-900",
    sub: "text-sky-700/90",
  },
  {
    bg: "bg-violet-50/90 hover:bg-violet-100/80 border-violet-200/80",
    title: "text-violet-900",
    sub: "text-violet-700/90",
  },
  {
    bg: "bg-amber-50/90 hover:bg-amber-100/80 border-amber-200/80",
    title: "text-amber-900",
    sub: "text-amber-700/90",
  },
  {
    bg: "bg-rose-50/90 hover:bg-rose-100/80 border-rose-200/80",
    title: "text-rose-900",
    sub: "text-rose-700/90",
  },
  {
    bg: "bg-teal-50/90 hover:bg-teal-100/80 border-teal-200/80",
    title: "text-teal-900",
    sub: "text-teal-700/90",
  },
];

const toBengaliDigits = (value) => {
  const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(value ?? "").replace(/\d/g, (d) => bnDigits[Number(d)]);
};

const formatTimeBn = (hhmm) => {
  if (!hhmm) return "";
  const [hStr, mStr] = String(hhmm).split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return toBengaliDigits(hhmm);
  const displayHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${toBengaliDigits(displayHour)}:${toBengaliDigits(mStr || "00")}`;
};

const formatTimeRangeBn = (startTime, endTime) => {
  if (!startTime && !endTime) return "";
  return `${formatTimeBn(startTime)} - ${formatTimeBn(endTime)}`;
};

const addMinutesToTime = (hhmm, minsToAdd) => {
  const [hStr, mStr] = String(hhmm || "08:00").split(":");
  const total = (parseInt(hStr, 10) || 8) * 60 + (parseInt(mStr, 10) || 0) + minsToAdd;
  const wrapped = ((total % 1440) + 1440) % 1440;
  const nh = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const nm = String(wrapped % 60).padStart(2, "0");
  return `${nh}:${nm}`;
};

const normalizeDayKey = (day) => {
  const cleaned = String(day || "").trim();
  if (cleaned.toLowerCase() === "saturdy") return "Saturday";
  const matched = ALL_DAYS.find((d) => d.key.toLowerCase() === cleaned.toLowerCase());
  return matched ? matched.key : cleaned;
};

const getSubjectPalette = (keyStr) => {
  const str = String(keyStr || "default");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_CARD_PALETTES[hash % SUBJECT_CARD_PALETTES.length];
};

const cleanDisplayName = (doc, fallback = "") => {
  if (!doc || !doc.name || doc.name === "N/A") return fallback;
  return doc.name;
};

const TeacherSchedule = () => {
  const navigate = useNavigate();
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();

  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);
  const [includeFriday, setIncludeFriday] = useState(false);

  const [scheduleData, setScheduleData] = useState([]);
  const [configuredSlots, setConfiguredSlots] = useState(DEFAULT_PERIOD_SLOTS);

  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);

  // Filter Dropdown Popover State (matching ClassSchedule)
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterTeacherIds, setFilterTeacherIds] = useState([]);
  const [filterIncludeFriday, setFilterIncludeFriday] = useState(false);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState("");
  const filterRef = useRef(null);

  // Period Detail Modal State
  const [detailModal, setDetailModal] = useState({
    open: false,
    entry: null,
    dayBn: "",
    slot: null,
  });

  useEffect(() => {
    if (!isFilterOpen) return;
    const handleOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFilterOpen]);

  useEffect(() => {
    setPrintBrandingDefaults(settings, currentMadrasa);
  }, [settings, currentMadrasa]);

  const fetchTeacherSchedule = useCallback(async (teacherIds) => {
    if (!teacherIds || teacherIds.length === 0) {
      setScheduleData([]);
      setConfiguredSlots(DEFAULT_PERIOD_SLOTS);
      return;
    }

    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      teacherIds.forEach((id) => queryParams.append("teacher_id", id));
      queryParams.append("view", "teacher");

      const res = await axiosInstance.get(`/v1/class-routines?${queryParams.toString()}`);
      if (res.data?.success) {
        const fetched = res.data.data || [];
        setScheduleData(fetched);

        const hasFriday = fetched.some((item) => normalizeDayKey(item.day) === "Friday");
        if (hasFriday) setIncludeFriday(true);

        // Fetch period configurations for unique (class, section) pairs in this teacher's routine
        const uniquePairs = new Map();
        fetched.forEach((item) => {
          const cId = item.classId?._id ? String(item.classId._id) : "";
          const sId = item.sectionId?._id ? String(item.sectionId._id) : "";
          if (cId) {
            const key = `${cId}|${sId}`;
            if (!uniquePairs.has(key)) {
              uniquePairs.set(key, { classId: cId, sectionId: sId });
            }
          }
        });

        if (uniquePairs.size > 0) {
          const pairList = Array.from(uniquePairs.values()).slice(0, 8);
          const configResponses = await Promise.all(
            pairList.map(({ classId, sectionId }) =>
              axiosInstance
                .get(`/v1/class-routines/periods-config?class_id=${classId}&section_id=${sectionId}`)
                .catch(() => null)
            )
          );

          const mergedMap = new Map();
          configResponses.forEach((resp) => {
            const slots = resp?.data?.data;
            if (resp?.data?.success && Array.isArray(slots)) {
              slots.forEach((slot) => {
                if (slot.startTime && !mergedMap.has(slot.startTime)) {
                  mergedMap.set(slot.startTime, slot);
                }
              });
            }
          });

          if (mergedMap.size > 0) {
            const sorted = Array.from(mergedMap.values()).sort((a, b) =>
              String(a.startTime).localeCompare(String(b.startTime))
            );
            setConfiguredSlots(sorted);
          } else {
            setConfiguredSlots(DEFAULT_PERIOD_SLOTS);
          }
        } else {
          setConfiguredSlots(DEFAULT_PERIOD_SLOTS);
        }
      }
    } catch (err) {
      console.error("Error fetching teacher schedule:", err);
      toast.error("শিক্ষক রুটিন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchInitialData = async () => {
      setInitialLoading(true);
      try {
        const teachersRes = await axiosInstance.get("/v1/staff?role=Teacher");
        const teacherList = teachersRes.data?.success ? teachersRes.data.data || [] : [];
        setTeachers(teacherList);

        if (teacherList.length > 0) {
          let initialIds = [];
          try {
            const storedRaw = sessionStorage.getItem("selected_teacher_routine_ids");
            if (storedRaw) {
              const parsed = JSON.parse(storedRaw);
              if (Array.isArray(parsed)) {
                const validSet = new Set(teacherList.map((t) => String(t._id)));
                initialIds = parsed.filter((id) => validSet.has(String(id)));
              }
            }
          } catch {
            initialIds = [];
          }

          if (initialIds.length === 0) {
            initialIds = [teacherList[0]._id];
          }

          setSelectedTeacherIds(initialIds);
          await fetchTeacherSchedule(initialIds);
        }
      } catch (err) {
        console.error("Error loading initial teacher data:", err);
        toast.error("শিক্ষকদের তথ্য লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
      }
    };

    fetchInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedTeachers = useMemo(() => {
    const selectedSet = new Set(selectedTeacherIds.map(String));
    return teachers.filter((t) => selectedSet.has(String(t._id)));
  }, [teachers, selectedTeacherIds]);

  const filteredTeacherOptions = useMemo(() => {
    const q = teacherSearchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name?.toLowerCase().includes(q) ||
        t.employeeID?.toLowerCase().includes(q) ||
        t.designation?.toLowerCase().includes(q)
    );
  }, [teachers, teacherSearchQuery]);

  const toggleFilterDropdown = () => {
    if (!isFilterOpen) {
      setFilterTeacherIds(selectedTeacherIds);
      setFilterIncludeFriday(includeFriday);
      setTeacherSearchQuery("");
    }
    setIsFilterOpen((prev) => !prev);
  };

  const toggleFilterTeacher = (id) => {
    setFilterTeacherIds((prev) =>
      prev.includes(id) ? prev.filter((tId) => tId !== id) : [...prev, id]
    );
  };

  const handleApplyFilter = () => {
    if (filterTeacherIds.length === 0) {
      toast.error("অনুগ্রহ করে কমপক্ষে একজন শিক্ষক নির্বাচন করুন");
      return;
    }
    setSelectedTeacherIds(filterTeacherIds);
    setIncludeFriday(filterIncludeFriday);
    sessionStorage.setItem("selected_teacher_routine_ids", JSON.stringify(filterTeacherIds));
    setIsFilterOpen(false);
    fetchTeacherSchedule(filterTeacherIds);
  };

  const handleRemoveTeacherChip = (id, e) => {
    e.stopPropagation();
    const next = selectedTeacherIds.filter((tId) => String(tId) !== String(id));
    setSelectedTeacherIds(next);
    sessionStorage.setItem("selected_teacher_routine_ids", JSON.stringify(next));
    fetchTeacherSchedule(next);
  };

  const activeDays = useMemo(() => {
    return includeFriday ? ALL_DAYS : ALL_DAYS.filter((d) => d.key !== "Friday");
  }, [includeFriday]);

  // Merge configuredSlots with any extra startTimes present in scheduleData
  const displaySlots = useMemo(() => {
    const slotMap = new Map();
    configuredSlots.forEach((slot) => {
      if (slot.startTime) slotMap.set(slot.startTime, slot);
    });

    const extraSlots = [];
    scheduleData.forEach((item) => {
      if (item.startTime && !slotMap.has(item.startTime)) {
        slotMap.set(item.startTime, true);
        extraSlots.push({
          id: `extra_${item.startTime}`,
          name: "অতিরিক্ত পিরিয়ড",
          startTime: item.startTime,
          endTime: item.endTime || addMinutesToTime(item.startTime, 45),
          isBreak: false,
          isExtra: true,
        });
      }
    });

    const combined =
      extraSlots.length === 0
        ? [...configuredSlots]
        : [...configuredSlots, ...extraSlots].sort((a, b) =>
            String(a.startTime).localeCompare(String(b.startTime))
          );

    // Ensure ordinal naming for any unnamed extra slots
    let teachingIndex = 0;
    return combined.map((slot) => {
      if (slot.isBreak) return slot;
      const idx = teachingIndex;
      teachingIndex += 1;
      if (slot.isExtra) {
        return {
          ...slot,
          name: `${BN_ORDINALS[idx] || `${toBengaliDigits(idx + 1)}ম`} পিরিয়ড`,
        };
      }
      return slot;
    });
  }, [configuredSlots, scheduleData]);

  // Lookup: routineLookup[dayKey][startTime] = Array<normalizedPeriod>
  const routineLookup = useMemo(() => {
    const map = {};
    ALL_DAYS.forEach((d) => {
      map[d.key] = {};
    });

    scheduleData.forEach((item) => {
      const dayKey = normalizeDayKey(item.day);
      if (!map[dayKey]) map[dayKey] = {};
      if (!item.startTime) return;
      if (!map[dayKey][item.startTime]) map[dayKey][item.startTime] = [];

      const className = cleanDisplayName(item.classId, "শ্রেণি");
      const sectionName = item.sectionId?._id
        ? cleanDisplayName(item.sectionId, "")
        : cleanDisplayName(item.sectionId, "");
      const subjectName = cleanDisplayName(item.subjectId, "বিষয়");
      const teacherName = cleanDisplayName(item.teacherId, "শিক্ষক");

      map[dayKey][item.startTime].push({
        routineId: item._id,
        day: dayKey,
        startTime: item.startTime,
        endTime: item.endTime,
        classId: item.classId?._id ? String(item.classId._id) : "",
        className,
        sectionId: item.sectionId?._id ? String(item.sectionId._id) : "",
        sectionName,
        classLabel: sectionName ? `${className} (${sectionName})` : className,
        subjectId: String(item.subjectId?._id || item.subject_id || ""),
        subjectName,
        subjectCode: item.subjectId?.code || "",
        teacherId: String(item.teacherId?._id || item.teacher_id || ""),
        teacherName,
        teacherPhoto: item.teacherId?.photo || item.teacherId?.image || null,
        teacherDesignation: item.teacherId?.designation || "",
        roomNo: item.roomNo || item.roomNumber || "",
      });
    });

    return map;
  }, [scheduleData]);

  const stats = useMemo(() => {
    const teachingSlots = displaySlots.filter((s) => !s.isBreak);
    const breakSlots = displaySlots.filter((s) => s.isBreak);
    let assignedCount = 0;
    let occupiedSlotCount = 0;

    activeDays.forEach((d) => {
      teachingSlots.forEach((s) => {
        const entries = routineLookup[d.key]?.[s.startTime] || [];
        if (entries.length > 0) {
          occupiedSlotCount += 1;
          assignedCount += entries.length;
        }
      });
    });

    const totalSlots = teachingSlots.length * activeDays.length;
    return {
      periodCount: teachingSlots.length,
      breakCount: breakSlots.length,
      assignedCount,
      occupiedSlotCount,
      totalSlots,
      freeSlots: Math.max(0, totalSlots - occupiedSlotCount),
    };
  }, [displaySlots, activeDays, routineLookup]);

  const headerTitleText = useMemo(() => {
    if (selectedTeachers.length === 0) return "শিক্ষক নির্বাচন করুন";
    if (selectedTeachers.length === 1) return selectedTeachers[0].name;
    return `নির্বাচিত শিক্ষকবৃন্দ (${toBengaliDigits(selectedTeachers.length)} জন)`;
  }, [selectedTeachers]);

  const teacherNamesSummary = useMemo(() => {
    if (selectedTeachers.length === 0) return "শিক্ষক";
    if (selectedTeachers.length === 1) return selectedTeachers[0].name;
    if (selectedTeachers.length <= 3) return selectedTeachers.map((t) => t.name).join(", ");
    return `${selectedTeachers
      .slice(0, 2)
      .map((t) => t.name)
      .join(", ")} এবং আরও ${toBengaliDigits(selectedTeachers.length - 2)} জন`;
  }, [selectedTeachers]);

  // Standardized Print / PDF / Excel / CSV Exports
  const buildMatrixExportData = () => {
    const isMulti = selectedTeachers.length > 1;
    const headers = [
      "দিন / সময়",
      ...displaySlots.map((s) => `${s.name}\n(${formatTimeRangeBn(s.startTime, s.endTime)})`),
    ];

    const rows = activeDays.map((dayObj) => {
      const cells = displaySlots.map((slot) => {
        if (slot.isBreak) {
          return `${slot.name} (${formatTimeRangeBn(slot.startTime, slot.endTime)})`;
        }
        const entries = routineLookup[dayObj.key]?.[slot.startTime] || [];
        if (entries.length === 0) return "ফ্রি";
        return entries
          .map((entry) => {
            const parts = [entry.subjectName, entry.classLabel];
            if (isMulti) parts.push(`শিক্ষক: ${entry.teacherName}`);
            if (entry.roomNo) parts.push(`রুম: ${entry.roomNo}`);
            return parts.join("\n");
          })
          .join("\n---\n");
      });
      return [dayObj.bn, ...cells];
    });

    return { headers, rows };
  };

  const handlePrintOrExportPDF = () => {
    if (selectedTeacherIds.length === 0) {
      toast.error("অনুগ্রহ করে কমপক্ষে একজন শিক্ষক নির্বাচন করুন");
      return;
    }

    const isMulti = selectedTeachers.length > 1;
    const subtitleParts = [
      `শিক্ষক: ${teacherNamesSummary}`,
      `${toBengaliDigits(stats.assignedCount)}টি ক্লাস`,
      `${toBengaliDigits(stats.periodCount)} পিরিয়ড`,
    ];

    const headerColsHtml = [
      `<th style="width:110px;text-align:center;">দিন / সময়</th>`,
      ...displaySlots.map(
        (s) =>
          `<th style="text-align:center;${s.isBreak ? "background:#123628;" : ""}">
            <div>${escapeHtml(s.name)}</div>
            <div style="font-size:10px;font-weight:500;opacity:0.9;margin-top:2px;">${escapeHtml(
              formatTimeRangeBn(s.startTime, s.endTime)
            )}</div>
          </th>`
      ),
    ].join("");

    const bodyRowsHtml = activeDays
      .map((dayObj) => {
        const tds = displaySlots
          .map((slot) => {
            if (slot.isBreak) {
              return `<td style="text-align:center;background:#f8fafc;color:#475569;font-size:11px;">
                <div style="font-weight:700;">টিফিন / বিরতি</div>
                <div style="font-size:10px;color:#64748b;">${escapeHtml(
                  formatTimeRangeBn(slot.startTime, slot.endTime)
                )}</div>
              </td>`;
            }
            const entries = routineLookup[dayObj.key]?.[slot.startTime] || [];
            if (entries.length === 0) {
              return `<td style="text-align:center;color:#94a3b8;">—</td>`;
            }

            const cardsHtml = entries
              .map(
                (entry, idx) => `
                <div style="${idx > 0 ? "margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;" : ""}">
                  <div style="font-weight:700;color:#0f172a;font-size:12px;">${escapeHtml(entry.subjectName)}</div>
                  <div style="font-size:10px;color:#475569;margin-top:2px;">${escapeHtml(entry.classLabel)}</div>
                  ${
                    isMulti
                      ? `<div style="font-size:9px;color:#123628;font-weight:600;margin-top:1px;">${escapeHtml(entry.teacherName)}</div>`
                      : ""
                  }
                  ${
                    entry.roomNo
                      ? `<div style="font-size:9px;color:#1C7D5A;margin-top:1px;">রুম: ${escapeHtml(entry.roomNo)}</div>`
                      : ""
                  }
                </div>`
              )
              .join("");

            return `<td style="text-align:center;vertical-align:middle;">${cardsHtml}</td>`;
          })
          .join("");

        return `<tr>
          <td style="font-weight:700;text-align:center;background:#f1f5f9;color:#123628;">${escapeHtml(
            dayObj.bn
          )}</td>
          ${tds}
        </tr>`;
      })
      .join("");

    const brandingHeaderHtml = buildPrintBrandingHeaderHtml({
      title: `সাপ্তাহিক শিক্ষক রুটিন — ${teacherNamesSummary}`,
      madrasaName: currentMadrasa?.name,
      madrasaAddress: currentMadrasa?.address,
      madrasaPhone: currentMadrasa?.phone,
      logo: currentMadrasa?.logo,
    });

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>সাপ্তাহিক শিক্ষক রুটিন - ${escapeHtml(teacherNamesSummary)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Hind Siliguri", "SolaimanLipi", "Segoe UI", Tahoma, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    ${PRINT_BRANDING_CSS}
    .subtitle { text-align: center; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #1C7D5A; color: #fff; padding: 8px 6px; border: 1px solid #cbd5e1; font-weight: 700; }
    td { padding: 8px 6px; border: 1px solid #cbd5e1; }
    .footer-sign { margin-top: 28px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; color: #475569; }
    .sign-box { border-top: 1px solid #475569; padding-top: 4px; min-width: 170px; text-align: center; font-weight: 700; color: #0f172a; }
  </style>
</head>
<body>
  ${brandingHeaderHtml}
  <div class="subtitle">${escapeHtml(subtitleParts.join("  •  "))}</div>
  <table>
    <thead><tr>${headerColsHtml}</tr></thead>
    <tbody>${bodyRowsHtml}</tbody>
  </table>
  <div class="footer-sign">
    <div>প্রস্তুতের তারিখ: ${escapeHtml(new Date().toLocaleDateString("bn-BD"))}</div>
    <div class="sign-box">স্বাক্ষর (তালিমাত / মুহতামিম)</div>
  </div>
</body>
</html>`;

    printDocumentWithWait(html);
  };

  const handleExportExcel = () => {
    if (selectedTeacherIds.length === 0 || stats.assignedCount === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো শিক্ষক রুটিন পাওয়া যায়নি");
      return;
    }

    const { headers, rows } = buildMatrixExportData();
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

    const subtitleText = [
      `শিক্ষক: ${teacherNamesSummary}`,
      `${toBengaliDigits(stats.assignedCount)}টি ক্লাস`,
      `${toBengaliDigits(stats.periodCount)} পিরিয়ড`,
      `তারিখ: ${new Date().toLocaleDateString("bn-BD")}`,
    ].join("  •  ");

    const aoa = [
      [{ v: `${currentMadrasa?.name || "মাদ্রাসা সেবা"} — শিক্ষক রুটিন (${teacherNamesSummary})`, s: titleStyle }],
      [{ v: subtitleText, s: subtitleStyle }],
      [],
      headers.map((h) => ({ v: h, s: headerStyle })),
      ...rows.map((row, rIdx) => {
        const bg = rIdx % 2 === 1 ? "F8FAFC" : "FFFFFF";
        return row.map((val, cIdx) => ({
          v: val,
          s: {
            font: {
              sz: 10,
              bold: cIdx === 0,
              color: { rgb: cIdx === 0 ? "123628" : "1E293B" },
            },
            fill: { fgColor: { rgb: cIdx === 0 ? "ECFDF5" : bg } },
            alignment: { horizontal: "center", vertical: "center", wrapText: true },
            border: borderThin,
          },
        }));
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
      { hpt: 32 },
      ...rows.map(() => ({ hpt: 40 })),
    ];

    ws["!cols"] = headers.map((_, colIdx) => {
      if (colIdx === 0) return { wch: 16 };
      const maxLen = rows.reduce(
        (max, r) => Math.max(max, ...String(r[colIdx] || "").split("\n").map((l) => l.length)),
        18
      );
      return { wch: Math.min(32, Math.max(18, maxLen + 4)) };
    });

    const lastColLetter = XLSX.utils.encode_col(totalCols - 1);
    ws["!autofilter"] = { ref: `A4:${lastColLetter}${4 + rows.length}` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "শিক্ষক রুটিন");
    const dateStr = new Date().toISOString().split("T")[0];
    const safeName =
      selectedTeachers.length === 1
        ? selectedTeachers[0].name.replace(/[^\w\u0980-\u09FF-]+/g, "_")
        : `${selectedTeachers.length}_Teachers`;
    XLSX.writeFile(wb, `Teacher_Routine_${safeName}_${dateStr}.xlsx`);
    toast.success("এক্সেল ফাইল ডাউনলোড হয়েছে");
  };

  const handleExportCSV = () => {
    if (selectedTeacherIds.length === 0 || stats.assignedCount === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো শিক্ষক রুটিন পাওয়া যায়নি");
      return;
    }

    const { headers, rows } = buildMatrixExportData();
    const safeName =
      selectedTeachers.length === 1
        ? selectedTeachers[0].name.replace(/[^\w\u0980-\u09FF-]+/g, "_")
        : `${selectedTeachers.length}_Teachers`;

    exportToCSV({
      filename: `Teacher_Routine_${safeName}`,
      headers: headers.map((h) => h.replace(/\n/g, " ")),
      rows: rows.map((r) => r.map((cell) => String(cell).replace(/\n/g, " - "))),
    });
    toast.success("সিএসভি ফাইল ডাউনলোড হয়েছে");
  };

  const handleGoToClassRoutine = (entry) => {
    if (!entry?.classId) return;
    sessionStorage.setItem("selected_routine_class_id", entry.classId);
    sessionStorage.setItem("selected_routine_section_id", entry.sectionId || "");
    setDetailModal((prev) => ({ ...prev, open: false }));
    navigate("/admin/academic/schedule/class");
  };

  if (initialLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#1C7D5A]/20 border-t-[#1C7D5A] rounded-full animate-spin mb-4" />
        <p className="text-slate-500 font-bold text-sm">শিক্ষক রুটিন লোড হচ্ছে...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-5 pb-12 animate-in fade-in duration-300">
      {/* Top Bar: Left Back Arrow + Title + Selected Pill | Right Export & Filter Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex items-center gap-2.5 text-[20px] font-black text-slate-800 hover:text-[#1C7D5A] transition-colors cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl bg-[#1C7D5A]/10 text-[#1C7D5A] group-hover:bg-[#1C7D5A] group-hover:text-white flex items-center justify-center transition-all">
              <ArrowLeft className="w-5 h-5" />
            </span>
            <span>শিক্ষক রুটিন</span>
          </button>

          {selectedTeachers.length > 0 && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#1C7D5A]" />
              {selectedTeachers.length === 1
                ? `${selectedTeachers[0].name}${selectedTeachers[0].designation ? ` • ${selectedTeachers[0].designation}` : ""}`
                : `${toBengaliDigits(selectedTeachers.length)} জন শিক্ষক নির্বাচিত`}
            </span>
          )}
        </div>

        {/* Right Action Buttons: 1. Export 2. ফিল্টার */}
        <div className="flex flex-wrap items-center gap-2.5">
          <ExportMenu
            disabled={selectedTeacherIds.length === 0 || loading}
            onExportPDF={handlePrintOrExportPDF}
            onExportExcel={handleExportExcel}
            onExportCSV={handleExportCSV}
            label="এক্সপোর্ট"
            pdfLabel="পিডিএফ এক্সপোর্ট"
            preparingLabel="প্রস্তুত হচ্ছে..."
            excelLabel="এক্সেল এক্সপোর্ট"
            csvLabel="সিএসভি এক্সপোর্ট"
          />

          {/* Filter Dropdown Button */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={toggleFilterDropdown}
              aria-haspopup="dialog"
              aria-expanded={isFilterOpen}
              className={`px-4 py-2 rounded-[8px] border font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xs ${
                isFilterOpen
                  ? "bg-[#1C7D5A]/10 border-[#1C7D5A] text-[#1C7D5A]"
                  : "bg-white border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
              }`}
            >
              <Filter className="w-4 h-4 text-[#1C7D5A]" />
              <span>ফিল্টার</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  isFilterOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 mt-2 w-[310px] sm:w-[350px] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center">
                      <Filter className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-sm font-black text-slate-800">শিক্ষক রুটিন ফিল্টার</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-600">
                        শিক্ষক নির্বাচন করুন ({toBengaliDigits(filterTeacherIds.length)} জন)
                      </label>
                      {filterTeacherIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setFilterTeacherIds([])}
                          className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          সব মুছুন
                        </button>
                      )}
                    </div>

                    <div className="relative mb-2">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={teacherSearchQuery}
                        onChange={(e) => setTeacherSearchQuery(e.target.value)}
                        placeholder="নাম বা আইডি দিয়ে খুঁজুন..."
                        className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
                      />
                    </div>

                    <div className="max-h-[210px] overflow-y-auto pr-1 space-y-1">
                      {filteredTeacherOptions.length === 0 ? (
                        <p className="text-center text-xs font-semibold text-slate-400 py-5">
                          কোনো শিক্ষক পাওয়া যায়নি
                        </p>
                      ) : (
                        filteredTeacherOptions.map((t) => {
                          const isSelected = filterTeacherIds.includes(t._id);
                          return (
                            <button
                              key={t._id}
                              type="button"
                              onClick={() => toggleFilterTeacher(t._id)}
                              className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-[#1C7D5A]/10 border-[#1C7D5A]/30"
                                  : "bg-white border-transparent hover:bg-slate-50"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 ${
                                    isSelected
                                      ? "bg-[#1C7D5A] text-white"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {t.photo ? (
                                    <img src={t.photo} alt={t.name} className="w-full h-full object-cover" />
                                  ) : (
                                    t.name?.charAt(0)
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p
                                    className={`text-xs font-bold truncate ${
                                      isSelected ? "text-[#123628]" : "text-slate-700"
                                    }`}
                                  >
                                    {t.name}
                                  </p>
                                  {(t.designation || t.employeeID) && (
                                    <p className="text-[10px] font-medium text-slate-400 truncate">
                                      {[t.designation, t.employeeID].filter(Boolean).join(" • ")}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-[#1C7D5A] shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer select-none">
                    <span className="text-xs font-bold text-slate-700">শুক্রবার রুটিনে দেখান</span>
                    <input
                      type="checkbox"
                      checked={filterIncludeFriday}
                      onChange={(e) => setFilterIncludeFriday(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#1C7D5A] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyFilter}
                    className="px-4 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    ফিল্টার করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Weekly Matrix Grid Card */}
      <div className="bg-white rounded-[4px] border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#123628]/[0.03] via-[#1C7D5A]/[0.05] to-transparent flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base md:text-lg font-black text-slate-800">{headerTitleText}</h2>

            {selectedTeacherIds.length > 0 && (
              <>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#1C7D5A]/10 text-[#1C7D5A] border border-[#1C7D5A]/20">
                  {toBengaliDigits(stats.assignedCount)}টি ক্লাস নির্ধারিত
                </span>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white text-slate-600 border border-slate-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  {toBengaliDigits(stats.periodCount)} পিরিয়ড
                  {stats.breakCount > 0 ? ` • ${toBengaliDigits(stats.breakCount)} বিরতি` : ""}
                </span>
                {selectedTeachers.length === 1 && (
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-50 text-slate-500 border border-slate-200">
                    {toBengaliDigits(stats.freeSlots)} ফ্রি পিরিয়ড
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Selected Teacher Chips */}
            {selectedTeachers.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedTeachers.slice(0, 3).map((teacher) => (
                  <div
                    key={teacher._id}
                    className="flex items-center gap-1.5 bg-white border border-[#1C7D5A]/25 text-[#123628] pl-1.5 pr-1 py-1 rounded-lg text-xs font-bold shadow-2xs"
                  >
                    <div className="w-5 h-5 rounded overflow-hidden bg-[#1C7D5A]/10 flex items-center justify-center shrink-0 text-[#1C7D5A]">
                      {teacher.photo ? (
                        <img
                          src={teacher.photo}
                          alt={teacher.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-black">{teacher.name?.charAt(0)}</span>
                      )}
                    </div>
                    <span className="max-w-[95px] truncate">{teacher.name}</span>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveTeacherChip(teacher._id, e)}
                      title="সরান"
                      className="w-4 h-4 rounded hover:bg-rose-50 hover:text-rose-600 text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {selectedTeachers.length > 3 && (
                  <span className="px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                    +{toBengaliDigits(selectedTeachers.length - 3)} জন
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handlePrintOrExportPDF}
              disabled={selectedTeacherIds.length === 0 || loading}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              প্রিন্ট
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-10 h-10 text-[#1C7D5A] animate-spin mb-3" />
            <p className="text-sm font-bold text-slate-500">রুটিন লোড হচ্ছে...</p>
          </div>
        ) : selectedTeacherIds.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
              <User className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-700">কোনো শিক্ষক নির্বাচন করা হয়নি</h3>
            <p className="text-xs text-slate-500 mt-1">
              উপরের ফিল্টার বাটন থেকে এক বা একাধিক শিক্ষক নির্বাচন করুন
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200">
                  <th className="sticky left-0 z-20 bg-slate-50 px-4 py-3.5 text-left text-xs font-black text-slate-600 border-r border-slate-200 w-32">
                    দিন / সময়
                  </th>
                  {displaySlots.map((slot) => (
                    <th
                      key={slot.id}
                      className={`px-3 py-3 text-center border-r last:border-r-0 border-slate-100 min-w-[140px] ${
                        slot.isBreak ? "bg-amber-50/40 min-w-[110px]" : ""
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 text-xs font-black text-slate-800">
                        {slot.isBreak && <Coffee className="w-3.5 h-3.5 text-amber-600" />}
                        <span>{slot.name}</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
                        {formatTimeRangeBn(slot.startTime, slot.endTime)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {activeDays.map((dayObj) => (
                  <tr key={dayObj.key} className="hover:bg-slate-50/40 transition-colors">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3.5 font-black text-sm text-slate-700 border-r border-slate-200">
                      {dayObj.bn}
                    </td>

                    {displaySlots.map((slot) => {
                      if (slot.isBreak) {
                        return (
                          <td
                            key={`${dayObj.key}-${slot.id}`}
                            className="px-2.5 py-2.5 text-center bg-slate-50/50 border-r last:border-r-0 border-slate-100"
                          >
                            <div className="py-2 px-2 rounded-xl text-slate-400 select-none">
                              <div className="text-[11px] font-bold text-slate-500">টিফিন / বিরতি</div>
                              <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                                {formatTimeRangeBn(slot.startTime, slot.endTime)}
                              </div>
                            </div>
                          </td>
                        );
                      }

                      const entries = routineLookup[dayObj.key]?.[slot.startTime] || [];
                      if (entries.length > 0) {
                        return (
                          <td
                            key={`${dayObj.key}-${slot.id}`}
                            className="p-2 border-r last:border-r-0 border-slate-100 align-top"
                          >
                            <div className="space-y-1.5">
                              {entries.map((cell, idx) => {
                                const palette = getSubjectPalette(cell.subjectId || cell.subjectName);
                                const hasSelfConflict =
                                  entries.filter((e) => e.teacherId === cell.teacherId).length > 1;

                                return (
                                  <div
                                    key={`${cell.routineId || idx}-${cell.classId}-${cell.sectionId}-${cell.teacherId}`}
                                    onClick={() =>
                                      setDetailModal({
                                        open: true,
                                        entry: cell,
                                        dayBn: dayObj.bn,
                                        slot,
                                      })
                                    }
                                    className={`group relative rounded-xl border p-2.5 min-h-[70px] flex flex-col justify-center cursor-pointer transition-all shadow-2xs hover:shadow-sm ${palette.bg}`}
                                  >
                                    <div
                                      className={`text-xs font-black leading-snug line-clamp-2 ${palette.title}`}
                                    >
                                      {cell.subjectName}
                                    </div>
                                    <div
                                      className={`text-[11px] font-semibold mt-1 truncate ${palette.sub}`}
                                    >
                                      {cell.classLabel}
                                    </div>
                                    {cell.roomNo && (
                                      <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                                        রুম: {cell.roomNo}
                                      </div>
                                    )}

                                    {selectedTeachers.length > 1 && (
                                      <div className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/70 border border-white/80 text-[10px] font-bold text-slate-700 w-fit max-w-full">
                                        <User className="w-2.5 h-2.5 text-[#1C7D5A] shrink-0" />
                                        <span className="truncate">{cell.teacherName}</span>
                                      </div>
                                    )}

                                    {hasSelfConflict && (
                                      <span
                                        title="একই সময়ে একাধিক ক্লাসে নির্ধারিত"
                                        className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center"
                                      >
                                        <AlertTriangle className="w-2.5 h-2.5" />
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={`${dayObj.key}-${slot.id}`}
                          className="p-2 border-r last:border-r-0 border-slate-100 align-top"
                        >
                          <div className="w-full min-h-[70px] rounded-xl border border-dashed border-slate-200/80 bg-slate-50/30 text-slate-300 flex items-center justify-center text-[11px] font-bold select-none">
                            ফ্রি
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Period Detail Modal */}
      <Modal
        isOpen={detailModal.open}
        onClose={() => setDetailModal((prev) => ({ ...prev, open: false }))}
        width="w-full max-w-md"
        centered
      >
        {detailModal.entry && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold text-[#1C7D5A] bg-[#1C7D5A]/10 px-2.5 py-0.5 rounded-full">
                  {detailModal.entry.classLabel}
                </span>
                <h3 className="text-lg font-black text-slate-800 mt-1.5">
                  {detailModal.dayBn} — {detailModal.slot?.name}
                </h3>
                <p className="text-xs font-semibold text-slate-400 flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5" />
                  {formatTimeRangeBn(detailModal.entry.startTime, detailModal.entry.endTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-9 h-9 rounded-lg bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">বিষয়</p>
                  <p className="font-black text-slate-800">
                    {detailModal.entry.subjectName}
                    {detailModal.entry.subjectCode ? ` (${detailModal.entry.subjectCode})` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <span className="w-9 h-9 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                  <School className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">শ্রেণি ও শাখা</p>
                  <p className="font-black text-slate-800">{detailModal.entry.classLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="w-9 h-9 rounded-lg overflow-hidden bg-emerald-100 text-[#123628] flex items-center justify-center font-black shrink-0">
                  {detailModal.entry.teacherPhoto ? (
                    <img
                      src={detailModal.entry.teacherPhoto}
                      alt={detailModal.entry.teacherName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    detailModal.entry.teacherName?.charAt(0)
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">শিক্ষক</p>
                  <p className="font-black text-slate-800">{detailModal.entry.teacherName}</p>
                  {detailModal.entry.teacherDesignation && (
                    <p className="text-[11px] font-semibold text-slate-500">
                      {detailModal.entry.teacherDesignation}
                    </p>
                  )}
                </div>
              </div>

              {detailModal.entry.roomNo && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">কক্ষ নম্বর</p>
                    <p className="font-black text-slate-800">{detailModal.entry.roomNo}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold transition-colors cursor-pointer"
              >
                বন্ধ করুন
              </button>
              {detailModal.entry.classId && (
                <button
                  type="button"
                  onClick={() => handleGoToClassRoutine(detailModal.entry)}
                  className="px-4 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-sm font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  ক্লাস রুটিনে দেখুন
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default TeacherSchedule;
