import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Clock,
  Calendar,
  Users,
  BookOpen,
  Plus,
  Trash2,
  Save,
  X,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Coffee,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Search,
  MapPin,
  Check,
  ExternalLink,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import { toast } from "react-hot-toast";
import axiosInstance from "../../../api/axiosInstance";
import { useAuth } from "../../../context/AuthContext";
import { usePortalSettings } from "../../../context/PortalSettingsContext";
import ExportMenu from "../../../components/ExportMenu";
import { toBnNumber } from "../../../utils/admissionHelpers";
import {
  exportToCSV,
  buildPrintBrandingHeaderHtml,
  PRINT_BRANDING_CSS,
  printDocumentWithWait,
  escapeHtml,
  setPrintBrandingDefaults,
} from "../../../utils/reportExport";

const ALL_DAYS = [
  { key: "Saturday", bn: "শনিবার", shortBn: "শনি" },
  { key: "Sunday", bn: "রবিবার", shortBn: "রবি" },
  { key: "Monday", bn: "সোমবার", shortBn: "সোম" },
  { key: "Tuesday", bn: "মঙ্গলবার", shortBn: "মঙ্গল" },
  { key: "Wednesday", bn: "বুধবার", shortBn: "বুধ" },
  { key: "Thursday", bn: "বৃহস্পতিবার", shortBn: "বৃহঃ" },
  { key: "Friday", bn: "শুক্রবার", shortBn: "শুক্র" },
];

const BN_ORDINALS = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম", "১১শ", "১২শ"];

const DEFAULT_SLOTS = [
  { id: "p1", name: "১ম পিরিয়ড", startTime: "08:00", endTime: "08:45", isBreak: false },
  { id: "p2", name: "২য় পিরিয়ড", startTime: "08:45", endTime: "09:30", isBreak: false },
  { id: "p3", name: "৩য় পিরিয়ড", startTime: "09:30", endTime: "10:15", isBreak: false },
  { id: "b1", name: "বিরতি", startTime: "10:15", endTime: "10:30", isBreak: true },
  { id: "p4", name: "৪র্থ পিরিয়ড", startTime: "10:30", endTime: "11:15", isBreak: false },
  { id: "p5", name: "৫ম পিরিয়ড", startTime: "11:15", endTime: "12:00", isBreak: false },
  { id: "p6", name: "৬ষ্ঠ পিরিয়ড", startTime: "12:00", endTime: "12:45", isBreak: false },
];

const SUBJECT_PALETTES = [
  "bg-emerald-50/90 hover:bg-emerald-100/80 border-emerald-200/80 text-emerald-900",
  "bg-sky-50/90 hover:bg-sky-100/80 border-sky-200/80 text-sky-900",
  "bg-amber-50/90 hover:bg-amber-100/80 border-amber-200/80 text-amber-900",
  "bg-teal-50/90 hover:bg-teal-100/80 border-teal-200/80 text-teal-900",
  "bg-violet-50/90 hover:bg-violet-100/80 border-violet-200/80 text-violet-900",
  "bg-rose-50/90 hover:bg-rose-100/80 border-rose-200/80 text-rose-900",
];

const getPalette = (seed) => {
  const s = String(seed || "");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return SUBJECT_PALETTES[h % SUBJECT_PALETTES.length];
};

const formatTimeBn = (hhmm) => {
  if (!hhmm) return "";
  const [hStr, mStr] = String(hhmm).split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return toBnNumber(hhmm);
  const displayHour = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${toBnNumber(displayHour)}:${toBnNumber(mStr || "00")}`;
};

const addMinutes = (hhmm, mins) => {
  const [h, m] = String(hhmm || "08:00").split(":").map(Number);
  const total = ((h || 8) * 60 + (m || 0) + mins + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const timesOverlap = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

const RoutinePage = ({ defaultView }) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolvedView =
    searchParams.get("view") === "teacher" || defaultView === "teacher" ? "teacher" : "class";

  const [view, setView] = useState(resolvedView);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Single MySQL bootstrap state
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjectsByClass, setSubjectsByClass] = useState({});
  const [allSubjects, setAllSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [allRoutines, setAllRoutines] = useState([]);
  const [periodConfigs, setPeriodConfigs] = useState({});
  const [defaultSlots, setDefaultSlots] = useState(DEFAULT_SLOTS);

  // Class Routine filters
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [includeFriday, setIncludeFriday] = useState(false);

  // Teacher Routine filters
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);
  const [teacherSearch, setTeacherSearch] = useState("");
  const [teacherDropdownOpen, setTeacherDropdownOpen] = useState(false);

  // Modals
  const [cellModal, setCellModal] = useState(null);
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [draftSlots, setDraftSlots] = useState([]);
  const [autoGenModalOpen, setAutoGenModalOpen] = useState(false);
  const [autoGenMode, setAutoGenMode] = useState("empty_only");
  const [autoGenRoom, setAutoGenRoom] = useState("");
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [detailModal, setDetailModal] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPrintBrandingDefaults(settings, currentMadrasa);
  }, [settings, currentMadrasa]);

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/academic/routine/bootstrap");
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        const clsList = d.classes || [];
        const secList = d.sections || [];
        const tList = d.teachers || [];

        setClasses(clsList);
        setSections(secList);
        setSubjectsByClass(d.subjects_by_class || {});
        setAllSubjects(d.all_subjects || []);
        setTeachers(tList);
        setAllRoutines(d.routines || []);
        setPeriodConfigs(d.period_configs || {});
        if (Array.isArray(d.default_slots) && d.default_slots.length) {
          setDefaultSlots(d.default_slots);
        }

        // Initialize selections only when empty or removed
        setSelectedClassId((prev) => {
          if (prev && clsList.some((c) => String(c.id) === String(prev))) return prev;
          return clsList[0] ? String(clsList[0].id) : "";
        });

        setSelectedTeacherIds((prev) => {
          const valid = prev.filter((id) => tList.some((t) => String(t.id) === String(id)));
          if (valid.length > 0) return valid;
          return tList[0] ? [String(tList[0].id)] : [];
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "রুটিন তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap(false);
  }, [fetchBootstrap]);

  // Keep section valid when class changes
  const classSections = useMemo(
    () => sections.filter((s) => String(s.class_id) === String(selectedClassId)),
    [sections, selectedClassId]
  );

  useEffect(() => {
    if (!selectedClassId) {
      setSelectedSectionId("");
      return;
    }
    const stillValid = classSections.some((s) => String(s.id) === String(selectedSectionId));
    if (!stillValid) {
      setSelectedSectionId(classSections[0] ? String(classSections[0].id) : "");
    }
  }, [selectedClassId, classSections, selectedSectionId]);

  const handleViewChange = (nextView) => {
    setView(nextView);
    const next = new URLSearchParams(searchParams);
    next.set("view", nextView);
    setSearchParams(next, { replace: true });
  };

  const activeDays = useMemo(
    () => (includeFriday ? ALL_DAYS : ALL_DAYS.filter((d) => d.key !== "Friday")),
    [includeFriday]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => String(c.id) === String(selectedClassId)) || null,
    [classes, selectedClassId]
  );

  const selectedSection = useMemo(
    () => classSections.find((s) => String(s.id) === String(selectedSectionId)) || null,
    [classSections, selectedSectionId]
  );

  // Class-specific subjects (falls back to all subjects if class has none assigned yet)
  const classSubjects = useMemo(() => {
    const list = subjectsByClass[String(selectedClassId)] || [];
    return list.length > 0 ? list : allSubjects;
  }, [subjectsByClass, selectedClassId, allSubjects]);

  const hasAssignedClassSubjects = (subjectsByClass[String(selectedClassId)] || []).length > 0;

  const currentPeriodSlots = useMemo(() => {
    const secKey = selectedSectionId ? Number(selectedSectionId) : 0;
    const key = `${selectedClassId}|${secKey}`;
    return periodConfigs[key] || periodConfigs[`${selectedClassId}|0`] || defaultSlots;
  }, [periodConfigs, selectedClassId, selectedSectionId, defaultSlots]);

  // Routines for current class/section
  const currentClassRoutines = useMemo(() => {
    const secKey = selectedSectionId ? Number(selectedSectionId) : 0;
    return allRoutines.filter(
      (r) => String(r.class_id) === String(selectedClassId) && Number(r.section_key || 0) === secKey
    );
  }, [allRoutines, selectedClassId, selectedSectionId]);

  // Fast cell lookup: `${day}|${startTime}` -> { period, routineId }
  const classCellMap = useMemo(() => {
    const map = new Map();
    for (const r of currentClassRoutines) {
      for (const p of r.periods || []) {
        map.set(`${r.day}|${p.startTime}`, { period: p, routineId: r.id });
      }
    }
    return map;
  }, [currentClassRoutines]);

  // All entries for selected teacher(s)
  const teacherEntries = useMemo(() => {
    const tSet = new Set(selectedTeacherIds.map(String));
    const list = [];
    for (const r of allRoutines) {
      for (const p of r.periods || []) {
        if (tSet.has(String(p.teacher_id))) {
          list.push({
            ...p,
            day: r.day,
            class_id: r.class_id,
            className: r.className,
            section_id: r.section_id,
            sectionName: r.sectionName,
          });
        }
      }
    }
    return list;
  }, [allRoutines, selectedTeacherIds]);

  const teacherSlots = useMemo(() => {
    const map = new Map();
    defaultSlots.forEach((s) => map.set(s.startTime, s));
    Object.values(periodConfigs).forEach((slots) => {
      slots.forEach((s) => {
        if (!map.has(s.startTime)) map.set(s.startTime, s);
      });
    });
    teacherEntries.forEach((e) => {
      if (e.startTime && !map.has(e.startTime)) {
        map.set(e.startTime, {
          id: `extra_${e.startTime}`,
          name: "অতিরিক্ত পিরিয়ড",
          startTime: e.startTime,
          endTime: e.endTime || addMinutes(e.startTime, 45),
          isBreak: false,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      String(a.startTime).localeCompare(String(b.startTime))
    );
  }, [defaultSlots, periodConfigs, teacherEntries]);

  const teacherCellMap = useMemo(() => {
    const map = new Map();
    for (const e of teacherEntries) {
      const k = `${e.day}|${e.startTime}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    }
    return map;
  }, [teacherEntries]);

  const teacherStats = useMemo(() => {
    const uniqueClasses = new Set(teacherEntries.map((e) => `${e.class_id}-${e.section_id || 0}`));
    const teachingSlotsCount = teacherSlots.filter((s) => !s.isBreak).length;
    const totalPossible = teachingSlotsCount * activeDays.length * Math.max(1, selectedTeacherIds.length);
    const busyCount = teacherEntries.filter((e) => activeDays.some((d) => d.key === e.day)).length;
    return {
      weeklyPeriods: teacherEntries.length,
      uniqueClasses: uniqueClasses.size,
      freeSlots: Math.max(0, totalPossible - busyCount),
    };
  }, [teacherEntries, teacherSlots, activeDays, selectedTeacherIds]);

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(q) ||
        (t.employee_code || "").toLowerCase().includes(q) ||
        (t.designation_name || "").toLowerCase().includes(q)
    );
  }, [teachers, teacherSearch]);

  /* -------------------- Cell Assign / Edit -------------------- */
  const openCellModal = (dayKey, slot) => {
    if (slot.isBreak || !selectedClassId) return;
    const existing = classCellMap.get(`${dayKey}|${slot.startTime}`);
    setCellModal({
      day: dayKey,
      slot,
      existingPeriod: existing?.period || null,
      routineId: existing?.routineId || null,
      subject_id: existing?.period?.subject_id ? String(existing.period.subject_id) : (classSubjects[0] ? String(classSubjects[0].id) : ""),
      teacher_id: existing?.period?.teacher_id ? String(existing.period.teacher_id) : (teachers[0] ? String(teachers[0].id) : ""),
      roomNumber: existing?.period?.roomNumber || selectedSection?.room_number || "",
      targetDays: [dayKey],
    });
  };

  // Detect local conflict hint before saving (backend also enforces strictly inside trx!)
  const cellConflictWarning = useMemo(() => {
    if (!cellModal?.teacher_id || !cellModal?.slot) return null;
    for (const dayKey of cellModal.targetDays) {
      for (const r of allRoutines) {
        if (r.day !== dayKey) continue;
        const isSameTarget =
          String(r.class_id) === String(selectedClassId) &&
          Number(r.section_key || 0) === (selectedSectionId ? Number(selectedSectionId) : 0);
        if (isSameTarget) continue;
        for (const p of r.periods || []) {
          if (
            String(p.teacher_id) === String(cellModal.teacher_id) &&
            timesOverlap(cellModal.slot.startTime, cellModal.slot.endTime, p.startTime, p.endTime)
          ) {
            return `${p.teacherName} ইতিমধ্যে ${ALL_DAYS.find((d) => d.key === dayKey)?.bn || dayKey}-এ ${r.className}${r.sectionName ? ` (${r.sectionName})` : ""} ক্লাসে ব্যস্ত (${formatTimeBn(p.startTime)}-${formatTimeBn(p.endTime)})।`;
          }
        }
      }
    }
    return null;
  }, [cellModal, allRoutines, selectedClassId, selectedSectionId]);

  const handleSaveCell = async (e) => {
    e?.preventDefault();
    if (!cellModal?.subject_id || !cellModal?.teacher_id) {
      toast.error("বিষয় ও শিক্ষক উভয়ই নির্বাচন করুন");
      return;
    }
    if (!cellModal.targetDays?.length) {
      toast.error("অন্তত একটি দিন নির্বাচন করুন");
      return;
    }

    setSaving(true);
    try {
      const daysPayload = cellModal.targetDays.map((dayKey) => {
        const existingRoutine = currentClassRoutines.find((r) => r.day === dayKey);
        const keptPeriods = (existingRoutine?.periods || [])
          .filter((p) => p.startTime !== cellModal.slot.startTime)
          .map((p) => ({
            startTime: p.startTime,
            endTime: p.endTime,
            subject_id: p.subject_id,
            teacher_id: p.teacher_id,
            roomNumber: p.roomNumber || "",
          }));

        keptPeriods.push({
          startTime: cellModal.slot.startTime,
          endTime: cellModal.slot.endTime,
          subject_id: cellModal.subject_id,
          teacher_id: cellModal.teacher_id,
          roomNumber: cellModal.roomNumber || "",
        });
        keptPeriods.sort((a, b) => a.startTime.localeCompare(b.startTime));

        return { day: dayKey, periods: keptPeriods };
      });

      // Use single-day endpoint when only 1 day (gets strict server-side teacher conflict check!)
      if (daysPayload.length === 1) {
        await axiosInstance.post("/v1/class-routines", {
          class_id: selectedClassId,
          section_id: selectedSectionId || null,
          day: daysPayload[0].day,
          periods: daysPayload[0].periods,
        });
      } else {
        await axiosInstance.post("/v1/class-routines/bulk-save", {
          class_id: selectedClassId,
          section_id: selectedSectionId || null,
          overwrite: true,
          days: daysPayload,
        });
      }

      toast.success("রুটিন সফলভাবে সংরক্ষিত হয়েছে!");
      setCellModal(null);
      await fetchBootstrap(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "রুটিন সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCell = async () => {
    if (!cellModal?.existingPeriod?.id) return;
    setSaving(true);
    try {
      await axiosInstance.delete(`/v1/class-routines/period?entry_id=${cellModal.existingPeriod.id}`);
      toast.success("পিরিয়ড মুছে ফেলা হয়েছে!");
      setCellModal(null);
      await fetchBootstrap(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "পিরিয়ড মুছে ফেলা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- Period Setup Modal -------------------- */
  const openPeriodModal = () => {
    setDraftSlots(currentPeriodSlots.map((s) => ({ ...s })));
    setPeriodModalOpen(true);
  };

  const handleAddDraftSlot = (isBreak = false) => {
    const last = draftSlots[draftSlots.length - 1];
    const startTime = last ? last.endTime : "08:00";
    const endTime = addMinutes(startTime, isBreak ? 20 : 45);
    const teachCount = draftSlots.filter((s) => !s.isBreak).length;
    setDraftSlots((prev) => [
      ...prev,
      {
        id: `${isBreak ? "b" : "p"}_${Date.now()}_${prev.length}`,
        name: isBreak ? "বিরতি" : `${BN_ORDINALS[teachCount] || `${teachCount + 1}ম`} পিরিয়ড`,
        startTime,
        endTime,
        isBreak,
      },
    ]);
  };

  const handleSavePeriods = async () => {
    if (!selectedClassId || draftSlots.length === 0) return;
    setSaving(true);
    try {
      await axiosInstance.put("/v1/class-routines/periods-config", {
        class_id: selectedClassId,
        section_id: selectedSectionId || null,
        slots: draftSlots.map((s) => ({
          id: String(s.id),
          name: String(s.name || "পিরিয়ড").trim(),
          startTime: s.startTime,
          endTime: s.endTime,
          isBreak: Boolean(s.isBreak),
        })),
      });
      toast.success("পিরিয়ড সময়সূচী সংরক্ষিত হয়েছে!");
      setPeriodModalOpen(false);
      await fetchBootstrap(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "পিরিয়ড সেটআপ সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- Auto-Generate Routine -------------------- */
  const handleAutoGenerate = async () => {
    if (!selectedClassId) return;
    if (classSubjects.length === 0) {
      toast.error("এই ক্লাসে আগে সাবজেক্ট যোগ করুন");
      return;
    }
    if (teachers.length === 0) {
      toast.error("কমপক্ষে একজন সক্রিয় শিক্ষক প্রয়োজন");
      return;
    }

    const teachingSlots = currentPeriodSlots.filter((s) => !s.isBreak);
    if (teachingSlots.length === 0) {
      toast.error("কমপক্ষে একটি ক্লাস পিরিয়ড প্রয়োজন");
      return;
    }

    // Track busy teacher slots across all OTHER classes
    const secKey = selectedSectionId ? Number(selectedSectionId) : 0;
    const isTeacherBusy = (teacherId, day, start, end) => {
      return allRoutines.some((r) => {
        if (r.day !== day) return false;
        const same =
          String(r.class_id) === String(selectedClassId) && Number(r.section_key || 0) === secKey;
        if (same) return false;
        return (r.periods || []).some(
          (p) => String(p.teacher_id) === String(teacherId) && timesOverlap(start, end, p.startTime, p.endTime)
        );
      });
    };

    let subIdx = 0;
    let teachIdx = 0;
    const daysPayload = activeDays.map((dayObj) => {
      const existingRoutine = currentClassRoutines.find((r) => r.day === dayObj.key);
      const existingByStart = new Map((existingRoutine?.periods || []).map((p) => [p.startTime, p]));
      const periods = [];

      for (const slot of teachingSlots) {
        if (autoGenMode === "empty_only" && existingByStart.has(slot.startTime)) {
          const ex = existingByStart.get(slot.startTime);
          periods.push({
            startTime: ex.startTime,
            endTime: ex.endTime,
            subject_id: ex.subject_id,
            teacher_id: ex.teacher_id,
            roomNumber: ex.roomNumber || "",
          });
          continue;
        }

        const subject = classSubjects[subIdx % classSubjects.length];
        subIdx++;

        let chosenTeacher = teachers[teachIdx % teachers.length];
        for (let tries = 0; tries < teachers.length; tries++) {
          const cand = teachers[(teachIdx + tries) % teachers.length];
          if (!isTeacherBusy(cand.id, dayObj.key, slot.startTime, slot.endTime)) {
            chosenTeacher = cand;
            teachIdx = (teachIdx + tries + 1) % teachers.length;
            break;
          }
        }

        periods.push({
          startTime: slot.startTime,
          endTime: slot.endTime,
          subject_id: subject.id,
          teacher_id: chosenTeacher.id,
          roomNumber: autoGenRoom.trim() || selectedSection?.room_number || "",
        });
      }

      return { day: dayObj.key, periods };
    });

    setSaving(true);
    try {
      await axiosInstance.post("/v1/class-routines/bulk-save", {
        class_id: selectedClassId,
        section_id: selectedSectionId || null,
        overwrite: true,
        days: daysPayload,
      });
      toast.success("সাপ্তাহিক রুটিন অটো তৈরি ও সংরক্ষিত হয়েছে!");
      setAutoGenModalOpen(false);
      await fetchBootstrap(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "অটো রুটিন তৈরি ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- Clear Routine -------------------- */
  const handleClearRoutine = async () => {
    if (!selectedClassId) return;
    setSaving(true);
    try {
      await axiosInstance.delete(
        `/v1/class-routines/clear?class_id=${selectedClassId}&section_id=${selectedSectionId || ""}`
      );
      toast.success("এই ক্লাসের রুটিন মুছে ফেলা হয়েছে!");
      setClearModalOpen(false);
      await fetchBootstrap(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "রুটিন মুছে ফেলা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  /* -------------------- Print & Export -------------------- */
  const handlePrint = () => {
    const slots = view === "class" ? currentPeriodSlots : teacherSlots;
    const title =
      view === "class"
        ? `ক্লাস রুটিন — ${selectedClass?.name || ""}${selectedSection ? ` (${selectedSection.name})` : ""}`
        : `শিক্ষক রুটিন — ${teachers
            .filter((t) => selectedTeacherIds.includes(String(t.id)))
            .map((t) => t.name)
            .join(", ")}`;

    const headCols = slots
      .map(
        (s) =>
          `<th>${escapeHtml(s.name)}<br><small>${escapeHtml(formatTimeBn(s.startTime))} - ${escapeHtml(formatTimeBn(s.endTime))}</small></th>`
      )
      .join("");

    const bodyRows = activeDays
      .map((dayObj) => {
        const tds = slots
          .map((slot) => {
            if (slot.isBreak) {
              return `<td class="break-cell">${escapeHtml(slot.name)}</td>`;
            }
            if (view === "class") {
              const cell = classCellMap.get(`${dayObj.key}|${slot.startTime}`);
              if (!cell) return `<td class="empty">—</td>`;
              const p = cell.period;
              return `<td><strong>${escapeHtml(p.subjectName)}</strong><br><small>${escapeHtml(p.teacherName)}${p.roomNumber ? ` • কক্ষ ${escapeHtml(p.roomNumber)}` : ""}</small></td>`;
            }
            const entries = teacherCellMap.get(`${dayObj.key}|${slot.startTime}`) || [];
            if (!entries.length) return `<td class="empty">—</td>`;
            return `<td>${entries
              .map(
                (e) =>
                  `<div><strong>${escapeHtml(e.className)}${e.sectionName ? ` (${escapeHtml(e.sectionName)})` : ""}</strong><br><small>${escapeHtml(e.subjectName)}${e.roomNumber ? ` • কক্ষ ${escapeHtml(e.roomNumber)}` : ""}</small></div>`
              )
              .join("")}</td>`;
          })
          .join("");
        return `<tr><td class="day-cell">${escapeHtml(dayObj.bn)}</td>${tds}</tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: 'Baloo Da 2', 'Hind Siliguri', sans-serif; color: #0f172a; margin: 0; }
    ${PRINT_BRANDING_CSS}
    table.routine { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
    table.routine th, table.routine td { border: 1px solid #cbd5e1; padding: 8px; text-align: center; vertical-align: middle; }
    table.routine th { background: #1C7D5A; color: #fff; font-weight: 700; }
    table.routine th small { font-weight: 400; opacity: 0.9; font-size: 10px; }
    .day-cell { background: #f4f8f6; font-weight: 800; color: #123628; width: 96px; }
    .break-cell { background: #fef6e4; color: #92400e; font-weight: 700; }
    .empty { color: #94a3b8; }
  </style>
</head>
<body>
  ${buildPrintBrandingHeaderHtml({ title })}
  <table class="routine">
    <thead><tr><th>বার</th>${headCols}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা আছে, অনুগ্রহ করে Allow করুন");
      return;
    }
    printDocumentWithWait(win, html);
  };

  const buildExportMatrix = () => {
    const slots = view === "class" ? currentPeriodSlots : teacherSlots;
    const headers = [
      "বার",
      ...slots.map((s) => `${s.name} (${formatTimeBn(s.startTime)}-${formatTimeBn(s.endTime)})`),
    ];
    const rows = activeDays.map((dayObj) => [
      dayObj.bn,
      ...slots.map((slot) => {
        if (slot.isBreak) return slot.name;
        if (view === "class") {
          const c = classCellMap.get(`${dayObj.key}|${slot.startTime}`);
          return c ? `${c.period.subjectName} — ${c.period.teacherName}` : "";
        }
        const entries = teacherCellMap.get(`${dayObj.key}|${slot.startTime}`) || [];
        return entries
          .map((e) => `${e.className}${e.sectionName ? ` (${e.sectionName})` : ""}: ${e.subjectName}`)
          .join(" | ");
      }),
    ]);
    return { headers, rows };
  };

  const handleExportExcel = () => {
    const { headers, rows } = buildExportMatrix();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws["!cols"] = headers.map((_, i) => ({ wch: i === 0 ? 14 : 24 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, view === "class" ? "ClassRoutine" : "TeacherRoutine");
    XLSX.writeFile(wb, `${view}-routine-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportCSV = () => {
    const { headers, rows } = buildExportMatrix();
    const objs = rows.map((r) => {
      const o = {};
      headers.forEach((h, i) => {
        o[h] = r[i];
      });
      return o;
    });
    exportToCSV(objs, `${view}-routine-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const toggleTeacherSelect = (idStr) => {
    setSelectedTeacherIds((prev) =>
      prev.includes(idStr) ? prev.filter((x) => x !== idStr) : [...prev, idStr]
    );
  };

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <section className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-10 h-60 w-60 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Clock className="w-3.5 h-3.5 text-emerald-200" />
              সাপ্তাহিক সময়সূচী
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              ক্লাস ও শিক্ষক রুটিন
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              এক পেজ থেকেই ক্লাস রুটিন তৈরি এবং শিক্ষকদের রুটিন পর্যবেক্ষণ করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* View Switcher inside Hero */}
            <div className="inline-flex bg-white/12 p-1 rounded-[8px] border border-white/20 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => handleViewChange("class")}
                className={`px-3.5 py-1.5 rounded-[6px] text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  view === "class" ? "bg-[#F2B83B] text-[#123628] shadow-xs" : "text-white hover:bg-white/10"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                ক্লাস রুটিন
              </button>
              <button
                type="button"
                onClick={() => handleViewChange("teacher")}
                className={`px-3.5 py-1.5 rounded-[6px] text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  view === "teacher" ? "bg-[#F2B83B] text-[#123628] shadow-xs" : "text-white hover:bg-white/10"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                শিক্ষক রুটিন
              </button>
            </div>

            <button
              type="button"
              onClick={() => fetchBootstrap(true)}
              disabled={refreshing}
              title="রিফ্রেশ"
              className="px-3.5 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <ExportMenu
              onExportPDF={handlePrint}
              onExportExcel={handleExportExcel}
              onExportCSV={handleExportCSV}
              buttonClassName="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* ================= CONTROLS & FILTER BAR ================= */}
      <section className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
        {view === "class" ? (
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white min-w-[160px]"
              >
                <option value="">ক্লাস নির্বাচন</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {classSections.length > 0 && (
                <select
                  value={selectedSectionId}
                  onChange={(e) => setSelectedSectionId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white min-w-[130px]"
                >
                  {classSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      সেকশন: {s.name}
                    </option>
                  ))}
                </select>
              )}

              <label className="inline-flex items-center gap-2 px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeFriday}
                  onChange={(e) => setIncludeFriday(e.target.checked)}
                  className="accent-[#1C7D5A]"
                />
                শুক্রবারসহ
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openPeriodModal}
                disabled={!selectedClassId}
                className="px-3.5 py-2.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#1C7D5A]" />
                পিরিয়ড সেটআপ
              </button>
              <button
                type="button"
                onClick={() => setAutoGenModalOpen(true)}
                disabled={!selectedClassId}
                className="px-3.5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                অটো রুটিন
              </button>
              {currentClassRoutines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setClearModalOpen(true)}
                  className="px-3.5 py-2.5 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  রুটিন মুছুন
                </button>
              )}
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Multi-select teacher dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTeacherDropdownOpen((o) => !o)}
                  className="px-4 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#1C7D5A]" />
                  শিক্ষক নির্বাচন ({toBnNumber(selectedTeacherIds.length)})
                </button>
                {teacherDropdownOpen && (
                  <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl border border-slate-200 shadow-xl z-30 p-3 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={teacherSearch}
                        onChange={(e) => setTeacherSearch(e.target.value)}
                        placeholder="শিক্ষক খুঁজুন..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto space-y-1">
                      {filteredTeachers.map((t) => {
                        const checked = selectedTeacherIds.includes(String(t.id));
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTeacherSelect(String(t.id))}
                            className={`w-full px-3 py-2 rounded-[8px] text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                              checked
                                ? "bg-[#eaf4f0] text-[#123628]"
                                : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div>
                              <p>{t.name}</p>
                              <p className="text-[10px] font-medium text-slate-400">
                                {t.designation_name || t.employee_code}
                              </p>
                            </div>
                            {checked && <Check className="w-4 h-4 text-[#1C7D5A]" />}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTeacherDropdownOpen(false)}
                      className="w-full py-1.5 rounded-[8px] bg-[#1C7D5A] text-white text-xs font-extrabold cursor-pointer"
                    >
                      সম্পন্ন
                    </button>
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeFriday}
                  onChange={(e) => setIncludeFriday(e.target.checked)}
                  className="accent-[#1C7D5A]"
                />
                শুক্রবারসহ
              </label>

              {/* Selected chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {teachers
                  .filter((t) => selectedTeacherIds.includes(String(t.id)))
                  .map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eaf4f0] text-[#123628] text-[11px] font-bold"
                    >
                      {t.name}
                      {selectedTeacherIds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => toggleTeacherSelect(String(t.id))}
                          className="text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700">
                পিরিয়ড: {toBnNumber(teacherStats.weeklyPeriods)}
              </span>
              <span className="px-3 py-1.5 rounded-full bg-blue-50 text-blue-700">
                ক্লাস: {toBnNumber(teacherStats.uniqueClasses)}
              </span>
              <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-700">
                মুক্ত স্লট: {toBnNumber(teacherStats.freeSlots)}
              </span>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ================= ROUTINE GRID TABLE ================= */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            <p className="text-xs font-bold">রুটিন লোড হচ্ছে...</p>
          </div>
        ) : view === "class" && !selectedClassId ? (
          <div className="py-16 text-center text-sm font-bold text-slate-500">
            প্রথমে "ক্লাস ও সাবজেক্ট" পেজ থেকে একটি ক্লাস তৈরি করুন।
          </div>
        ) : view === "teacher" && selectedTeacherIds.length === 0 ? (
          <div className="py-16 text-center text-sm font-bold text-slate-500">
            রুটিন দেখতে অন্তত একজন শিক্ষক নির্বাচন করুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse">
              <thead>
                <tr className="bg-[#f4f8f6] border-b border-slate-200/70">
                  <th className="px-4 py-3.5 text-left text-xs font-extrabold text-[#123628] w-28 sticky left-0 bg-[#f4f8f6] z-10 border-r border-slate-200/60">
                    বার / সময়
                  </th>
                  {(view === "class" ? currentPeriodSlots : teacherSlots).map((slot) => (
                    <th
                      key={slot.id}
                      className={`px-3 py-3 text-center border-r border-slate-200/60 last:border-r-0 ${
                        slot.isBreak ? "bg-[#fef6e4] text-amber-800 w-24" : "text-slate-700 min-w-[140px]"
                      }`}
                    >
                      <p className="text-xs font-extrabold flex items-center justify-center gap-1">
                        {slot.isBreak && <Coffee className="w-3.5 h-3.5 text-amber-600" />}
                        {slot.name}
                      </p>
                      <p className="text-[10px] font-semibold opacity-75 mt-0.5">
                        {formatTimeBn(slot.startTime)} - {formatTimeBn(slot.endTime)}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeDays.map((dayObj) => (
                  <tr key={dayObj.key}>
                    <td className="px-4 py-3 text-xs font-extrabold text-[#123628] bg-[#f8faf9] sticky left-0 z-10 border-r border-slate-200/60">
                      {dayObj.bn}
                    </td>
                    {(view === "class" ? currentPeriodSlots : teacherSlots).map((slot) => {
                      if (slot.isBreak) {
                        return (
                          <td
                            key={slot.id}
                            className="px-2 py-3 text-center bg-[#fef6e4]/60 border-r border-slate-200/50 text-[11px] font-bold text-amber-700"
                          >
                            {slot.name}
                          </td>
                        );
                      }

                      if (view === "class") {
                        const cell = classCellMap.get(`${dayObj.key}|${slot.startTime}`);
                        const p = cell?.period;
                        return (
                          <td
                            key={slot.id}
                            className="p-1.5 border-r border-slate-100 last:border-r-0 align-top"
                          >
                            {p ? (
                              <button
                                type="button"
                                onClick={() => openCellModal(dayObj.key, slot)}
                                className={`w-full text-left p-2.5 rounded-[8px] border transition-all cursor-pointer ${getPalette(
                                  p.subject_id || p.subjectName
                                )}`}
                              >
                                <p className="text-xs font-extrabold leading-tight truncate">
                                  {p.subjectName}
                                </p>
                                <p className="text-[11px] font-semibold opacity-80 mt-1 truncate">
                                  {p.teacherName}
                                </p>
                                {p.roomNumber && (
                                  <p className="text-[10px] font-medium opacity-70 mt-0.5 truncate">
                                    কক্ষ: {p.roomNumber}
                                  </p>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openCellModal(dayObj.key, slot)}
                                className="w-full h-[64px] rounded-[8px] border border-dashed border-slate-200 hover:border-[#1C7D5A]/50 hover:bg-[#eaf4f0]/40 text-slate-300 hover:text-[#1C7D5A] flex items-center justify-center transition-all cursor-pointer"
                                title="পিরিয়ড যোগ করুন"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        );
                      }

                      // Teacher Routine Cell
                      const entries = teacherCellMap.get(`${dayObj.key}|${slot.startTime}`) || [];
                      return (
                        <td
                          key={slot.id}
                          className="p-1.5 border-r border-slate-100 last:border-r-0 align-top"
                        >
                          {entries.length > 0 ? (
                            <div className="space-y-1">
                              {entries.map((entry) => (
                                <button
                                  key={`${entry.id}-${entry.teacher_id}`}
                                  type="button"
                                  onClick={() =>
                                    setDetailModal({ entry, dayBn: dayObj.bn, slot })
                                  }
                                  className={`w-full text-left p-2.5 rounded-[8px] border transition-all cursor-pointer ${getPalette(
                                    entry.subject_id || entry.subjectName
                                  )}`}
                                >
                                  <p className="text-xs font-extrabold leading-tight truncate">
                                    {entry.className}
                                    {entry.sectionName ? ` (${entry.sectionName})` : ""}
                                  </p>
                                  <p className="text-[11px] font-semibold opacity-80 mt-0.5 truncate">
                                    {entry.subjectName}
                                  </p>
                                  {selectedTeacherIds.length > 1 && (
                                    <p className="text-[10px] font-bold opacity-75 mt-0.5 truncate">
                                      {entry.teacherName}
                                    </p>
                                  )}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="h-[60px] flex items-center justify-center text-[11px] font-medium text-slate-300">
                              —
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================= MODAL: CELL ASSIGN / EDIT ================= */}
      {cellModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !saving && setCellModal(null)}
        >
          <div
            className="w-full max-w-[500px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {cellModal.existingPeriod ? "পিরিয়ড সম্পাদনা" : "পিরিয়ড নির্ধারণ"}
                </h2>
                <p className="text-xs font-semibold text-slate-400">
                  {ALL_DAYS.find((d) => d.key === cellModal.day)?.bn} • {cellModal.slot.name} (
                  {formatTimeBn(cellModal.slot.startTime)} - {formatTimeBn(cellModal.slot.endTime)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => !saving && setCellModal(null)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCell} className="p-6 space-y-4">
              {!hasAssignedClassSubjects && (
                <div className="p-3 rounded-[8px] bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>এই ক্লাসে আলাদা সাবজেক্ট নির্ধারণ করা নেই, তাই সব সাবজেক্ট দেখানো হচ্ছে।</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">বিষয়</label>
                <select
                  value={cellModal.subject_id}
                  onChange={(e) => setCellModal((p) => ({ ...p, subject_id: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="">বিষয় নির্বাচন করুন</option>
                  {classSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">শিক্ষক</label>
                <select
                  value={cellModal.teacher_id}
                  onChange={(e) => setCellModal((p) => ({ ...p, teacher_id: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="">শিক্ষক নির্বাচন করুন</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.designation_name ? ` (${t.designation_name})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {cellConflictWarning && (
                <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{cellConflictWarning}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">কক্ষ নম্বর (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={cellModal.roomNumber}
                  onChange={(e) => setCellModal((p) => ({ ...p, roomNumber: e.target.value }))}
                  placeholder="যেমন: ২০১"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">কোন কোন দিনে প্রযোজ্য</label>
                <div className="flex flex-wrap gap-1.5">
                  {activeDays.map((d) => {
                    const selected = cellModal.targetDays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() =>
                          setCellModal((p) => ({
                            ...p,
                            targetDays: selected
                              ? p.targetDays.filter((x) => x !== d.key)
                              : [...p.targetDays, d.key],
                          }))
                        }
                        className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold border cursor-pointer transition-colors ${
                          selected
                            ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-[#eaf4f0]"
                        }`}
                      >
                        {d.shortBn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                {cellModal.existingPeriod ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeleteCell}
                    className="px-3.5 py-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    মুছুন
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setCellModal(null)}
                    className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    সংরক্ষণ
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: PERIOD SETUP ================= */}
      {periodModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !saving && setPeriodModalOpen(false)}
        >
          <div
            className="w-full max-w-[640px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">পিরিয়ড সময়সূচী সেটআপ</h2>
              <button
                type="button"
                onClick={() => !saving && setPeriodModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
              {draftSlots.map((slot, idx) => (
                <div
                  key={slot.id}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-[8px] bg-slate-50 border border-slate-100"
                >
                  <input
                    value={slot.name}
                    onChange={(e) =>
                      setDraftSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s))
                      )
                    }
                    className="col-span-4 px-2.5 py-1.5 rounded-[8px] bg-white border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A]"
                  />
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) =>
                      setDraftSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s))
                      )
                    }
                    className="col-span-3 px-2 py-1.5 rounded-[8px] bg-white border border-slate-200 text-xs font-bold"
                  />
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) =>
                      setDraftSlots((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s))
                      )
                    }
                    className="col-span-3 px-2 py-1.5 rounded-[8px] bg-white border border-slate-200 text-xs font-bold"
                  />
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSlots((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, isBreak: !s.isBreak } : s))
                        )
                      }
                      title="বিরতি টগল"
                      className={`p-1.5 rounded-[6px] cursor-pointer ${
                        slot.isBreak ? "bg-amber-100 text-amber-700" : "bg-white text-slate-400 border border-slate-200"
                      }`}
                    >
                      <Coffee className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftSlots((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-[6px] bg-rose-50 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleAddDraftSlot(false)}
                  className="px-3.5 py-2 rounded-[8px] bg-[#eaf4f0] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> পিরিয়ড যোগ
                </button>
                <button
                  type="button"
                  onClick={() => handleAddDraftSlot(true)}
                  className="px-3.5 py-2 rounded-[8px] bg-[#fef6e4] text-amber-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Coffee className="w-3.5 h-3.5" /> বিরতি যোগ
                </button>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPeriodModalOpen(false)}
                className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSavePeriods}
                className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                সংরক্ষণ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: AUTO-GENERATE ================= */}
      {autoGenModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !saving && setAutoGenModalOpen(false)}
        >
          <div
            className="w-full max-w-[440px] bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#1C7D5A]" />
                অটো রুটিন তৈরি
              </h2>
              <button
                type="button"
                onClick={() => setAutoGenModalOpen(false)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">মোড</label>
              <select
                value={autoGenMode}
                onChange={(e) => setAutoGenMode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A]"
              >
                <option value="empty_only">শুধু খালি স্লট পূরণ করুন</option>
                <option value="overwrite">সম্পূর্ণ রুটিন নতুন করে তৈরি করুন</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">ডিফল্ট কক্ষ নম্বর (ঐচ্ছিক)</label>
              <input
                value={autoGenRoom}
                onChange={(e) => setAutoGenRoom(e.target.value)}
                placeholder="যেমন: ১০১"
                className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAutoGenModalOpen(false)}
                className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleAutoGenerate}
                className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                তৈরি করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: TEACHER ENTRY DETAIL ================= */}
      {detailModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => setDetailModal(null)}
        >
          <div
            className="w-full max-w-[400px] bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {detailModal.entry.className}
                  {detailModal.entry.sectionName ? ` (${detailModal.entry.sectionName})` : ""}
                </h3>
                <p className="text-xs font-semibold text-slate-400">
                  {detailModal.dayBn} • {formatTimeBn(detailModal.entry.startTime)} -{" "}
                  {formatTimeBn(detailModal.entry.endTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-[8px] text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs font-bold text-slate-700 bg-slate-50 p-4 rounded-xl">
              <p className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1C7D5A]" /> বিষয়: {detailModal.entry.subjectName}
              </p>
              <p className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1C7D5A]" /> শিক্ষক: {detailModal.entry.teacherName}
              </p>
              {detailModal.entry.roomNumber && (
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#1C7D5A]" /> কক্ষ: {detailModal.entry.roomNumber}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedClassId(String(detailModal.entry.class_id));
                  setSelectedSectionId(
                    detailModal.entry.section_id ? String(detailModal.entry.section_id) : ""
                  );
                  setDetailModal(null);
                  handleViewChange("class");
                }}
                className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                ক্লাস রুটিনে যান
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CLEAR CONFIRM ================= */}
      {clearModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => !saving && setClearModalOpen(false)}
        >
          <div
            className="w-full max-w-[400px] bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">রুটিন মুছে ফেলবেন?</h3>
                <p className="text-xs font-medium text-slate-500 mt-1">
                  {selectedClass?.name}
                  {selectedSection ? ` (${selectedSection.name})` : ""} এর সম্পূর্ণ সাপ্তাহিক রুটিন মুছে যাবে।
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setClearModalOpen(false)}
                className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleClearRoutine}
                className="px-5 py-2 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutinePage;
