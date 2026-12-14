import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Calendar,
  ChevronDown,
  Clock,
  Filter,
  Plus,
  Trash2,
  Save,
  X,
  Printer,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  Coffee,
  BookOpen,
  User,
  Check,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import Modal from "../../components/Modal";
import DeleteConfirmationModal from "../../components/DeleteConfirmationModal";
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

const filterSectionsForClass = (classId, sectionList = [], classList = []) => {
  if (!classId) return [];
  const cls = classList.find((c) => String(c._id) === String(classId));
  return sectionList.filter(
    (s) =>
      String(s.class_id?._id || s.class_id) === String(classId) ||
      (cls && String(cls.section_id) === String(s._id))
  );
};

const ClassSchedule = () => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [includeFriday, setIncludeFriday] = useState(false);

  const [scheduleData, setScheduleData] = useState([]);
  const [allMadrasaRoutines, setAllMadrasaRoutines] = useState([]);
  const [periodSlots, setPeriodSlots] = useState(DEFAULT_PERIOD_SLOTS);

  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Cell Assign / Edit Modal State
  const [cellModal, setCellModal] = useState({
    open: false,
    day: "Saturday",
    slot: null,
    existingPeriod: null,
    routineId: null,
    subjectId: "",
    teacherId: "",
    roomNumber: "",
    targetDays: ["Saturday"],
  });

  // Period Manager Modal State
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [draftSlots, setDraftSlots] = useState([]);

  // Auto-Generate Modal State
  const [isAutoGenModalOpen, setIsAutoGenModalOpen] = useState(false);
  const [autoGenMode, setAutoGenMode] = useState("empty_only"); // "empty_only" | "overwrite"
  const [autoGenAvoidConflicts, setAutoGenAvoidConflicts] = useState(true);
  const [autoGenRoom, setAutoGenRoom] = useState("");

  // Clear / Delete Confirmation State
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isDeleteCellModalOpen, setIsDeleteCellModalOpen] = useState(false);
  const [cellToDelete, setCellToDelete] = useState(null);

  // Filter Dropdown Popover State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSectionId, setFilterSectionId] = useState("");
  const [filterIncludeFriday, setFilterIncludeFriday] = useState(false);
  const filterRef = useRef(null);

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

  const fetchRoutineAndPeriods = useCallback(async (classId, sectionId) => {
    if (!classId) return;
    setLoading(true);
    try {
      const routineUrl = sectionId
        ? `/v1/class-routines?class_id=${classId}&section_id=${sectionId}`
        : `/v1/class-routines?class_id=${classId}&section_id=none`;
      const periodsUrl = `/v1/class-routines/periods-config?class_id=${classId}&section_id=${sectionId || ""}`;

      const [routineRes, periodsRes, allRoutinesRes] = await Promise.all([
        axiosInstance.get(routineUrl),
        axiosInstance.get(periodsUrl),
        axiosInstance.get("/v1/class-routines").catch(() => ({ data: { success: false, data: [] } })),
      ]);

      if (routineRes.data?.success) {
        const fetched = routineRes.data.data || [];
        setScheduleData(fetched);
        const hasFriday = fetched.some(
          (r) => normalizeDayKey(r.day) === "Friday" && (r.periods || []).length > 0
        );
        if (hasFriday) setIncludeFriday(true);
      }

      if (periodsRes.data?.success && Array.isArray(periodsRes.data.data)) {
        setPeriodSlots(periodsRes.data.data);
      }

      if (allRoutinesRes.data?.success) {
        setAllMadrasaRoutines(allRoutinesRes.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching routine:", err);
      toast.error("ক্লাস রুটিন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fetchInitialData = async () => {
      setInitialLoading(true);
      try {
        const [classesRes, subjectsRes, teachersRes, sectionsRes] = await Promise.all([
          axiosInstance.get("/v1/classes"),
          axiosInstance.get("/v1/subjects"),
          axiosInstance.get("/v1/staff?role=Teacher"),
          axiosInstance.get("/v1/sections"),
        ]);

        if (subjectsRes.data?.success) setSubjects(subjectsRes.data.data || []);
        if (teachersRes.data?.success) setTeachers(teachersRes.data.data || []);

        const classList = classesRes.data?.data || [];
        const sectionList = sectionsRes.data?.data || [];
        setClasses(classList);
        setSections(sectionList);

        if (classList.length > 0) {
          const storedClassId = sessionStorage.getItem("selected_routine_class_id");
          const storedSectionId = sessionStorage.getItem("selected_routine_section_id");

          let targetClass = classList.find((c) => String(c._id) === String(storedClassId));
          if (!targetClass) {
            targetClass =
              classList.find((c) =>
                sectionList.some(
                  (s) =>
                    String(s.class_id?._id || s.class_id) === String(c._id) ||
                    String(c.section_id) === String(s._id)
                )
              ) || classList[0];
          }

          const classSecs = filterSectionsForClass(targetClass._id, sectionList, classList);
          let targetSectionId = "";
          if (classSecs.length > 0) {
            const hasStored = classSecs.some((s) => String(s._id) === String(storedSectionId));
            targetSectionId = hasStored ? storedSectionId : classSecs[0]._id;
          }

          setSelectedClassId(targetClass._id);
          setSelectedSectionId(targetSectionId);
          await fetchRoutineAndPeriods(targetClass._id, targetSectionId);
        }
      } catch (err) {
        console.error("Error loading initial routine data:", err);
        toast.error("তথ্য লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
      }
    };

    fetchInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filterClassSections = useMemo(
    () => filterSectionsForClass(filterClassId, sections, classes),
    [filterClassId, sections, classes]
  );

  const toggleFilterDropdown = () => {
    if (!isFilterOpen) {
      setFilterClassId(selectedClassId);
      setFilterSectionId(selectedSectionId);
      setFilterIncludeFriday(includeFriday);
    }
    setIsFilterOpen((prev) => !prev);
  };

  const handleFilterClassChange = (newClassId) => {
    setFilterClassId(newClassId);
    const classSecs = filterSectionsForClass(newClassId, sections, classes);
    setFilterSectionId(classSecs.length > 0 ? classSecs[0]._id : "");
  };

  const handleApplyFilter = () => {
    if (!filterClassId) {
      toast.error("অনুগ্রহ করে একটি শ্রেণি নির্বাচন করুন");
      return;
    }
    setSelectedClassId(filterClassId);
    setSelectedSectionId(filterSectionId);
    setIncludeFriday(filterIncludeFriday);
    sessionStorage.setItem("selected_routine_class_id", filterClassId);
    sessionStorage.setItem("selected_routine_section_id", filterSectionId);
    setIsFilterOpen(false);
    fetchRoutineAndPeriods(filterClassId, filterSectionId);
  };

  const selectedClassObj = useMemo(
    () => classes.find((c) => String(c._id) === String(selectedClassId)) || null,
    [classes, selectedClassId]
  );

  const selectedSectionObj = useMemo(
    () => sections.find((s) => String(s._id) === String(selectedSectionId)) || null,
    [sections, selectedSectionId]
  );

  // Filter subjects for this class & section (fallback gracefully if none assigned yet)
  const classSubjects = useMemo(() => {
    if (!selectedClassId) return subjects;
    const byClassAndSection = selectedSectionId
      ? subjects.filter(
        (s) =>
          String(s.class_id) === String(selectedClassId) &&
          String(s.section_id || "") === String(selectedSectionId)
      )
      : [];
    if (byClassAndSection.length > 0) return byClassAndSection;

    const byClass = subjects.filter((s) => String(s.class_id) === String(selectedClassId));
    if (byClass.length > 0) return byClass;

    if (selectedSectionObj?.subjects?.length > 0) {
      const ids = new Set(
        selectedSectionObj.subjects.map((sub) => String(typeof sub === "object" ? sub._id : sub))
      );
      const secMapped = subjects.filter((s) => ids.has(String(s._id)));
      if (secMapped.length > 0) return secMapped;
    }

    return subjects;
  }, [subjects, selectedClassId, selectedSectionId, selectedSectionObj]);

  const isClassFilteredSubjects = useMemo(() => {
    if (!selectedClassId) return false;
    return subjects.some((s) => String(s.class_id) === String(selectedClassId));
  }, [subjects, selectedClassId]);

  const activeDays = useMemo(() => {
    return includeFriday ? ALL_DAYS : ALL_DAYS.filter((d) => d.key !== "Friday");
  }, [includeFriday]);

  // Merge configured periodSlots with any orphan period startTimes in existing scheduleData
  const displaySlots = useMemo(() => {
    const slotMap = new Map();
    periodSlots.forEach((slot) => {
      slotMap.set(slot.startTime, slot);
    });

    const extraSlots = [];
    scheduleData.forEach((routine) => {
      (routine.periods || []).forEach((p) => {
        if (p.startTime && !slotMap.has(p.startTime)) {
          slotMap.set(p.startTime, true);
          extraSlots.push({
            id: `extra_${p.startTime}`,
            name: "অতিরিক্ত পিরিয়ড",
            startTime: p.startTime,
            endTime: p.endTime || addMinutesToTime(p.startTime, 45),
            isBreak: false,
            isExtra: true,
          });
        }
      });
    });

    if (extraSlots.length === 0) return periodSlots;
    return [...periodSlots, ...extraSlots].sort((a, b) =>
      String(a.startTime).localeCompare(String(b.startTime))
    );
  }, [periodSlots, scheduleData]);

  // Build quick lookup: routineByDaySlot[dayKey][startTime] = { period, routineId }
  const routineLookup = useMemo(() => {
    const map = {};
    ALL_DAYS.forEach((d) => {
      map[d.key] = {};
    });

    scheduleData.forEach((routine) => {
      const dayKey = normalizeDayKey(routine.day);
      if (!map[dayKey]) map[dayKey] = {};
      (routine.periods || []).forEach((p) => {
        const subDoc =
          (typeof p.subject === "object" && p.subject) ||
          p.subjectId ||
          subjects.find((s) => String(s._id) === String(p.subject_id));
        const teacherDoc =
          (typeof p.teacher === "object" && p.teacher) ||
          p.teacherId ||
          teachers.find((t) => String(t._id) === String(p.teacher_id));

        map[dayKey][p.startTime] = {
          routineId: routine._id,
          startTime: p.startTime,
          endTime: p.endTime,
          subjectId: String(subDoc?._id || p.subject_id || ""),
          subjectName: subDoc?.name || (typeof p.subject === "string" ? p.subject : "বিষয়"),
          teacherId: String(teacherDoc?._id || p.teacher_id || ""),
          teacherName: teacherDoc?.name || (typeof p.teacher === "string" ? p.teacher : "শিক্ষক"),
          roomNumber: p.roomNumber || "",
          rawRoutine: routine,
          rawPeriod: p,
        };
      });
    });
    return map;
  }, [scheduleData, subjects, teachers]);

  // Conflict map across OTHER classes/sections: conflictMap[dayKey][startTime][teacherId] = [className...]
  const teacherConflictsOtherClasses = useMemo(() => {
    const map = {};
    allMadrasaRoutines.forEach((routine) => {
      const sameClass = String(routine.class_id) === String(selectedClassId);
      const sameSection = String(routine.section_id || "") === String(selectedSectionId || "");
      if (sameClass && sameSection) return;

      const dayKey = normalizeDayKey(routine.day);
      if (!map[dayKey]) map[dayKey] = {};

      const clsName =
        routine.class?.name ||
        classes.find((c) => String(c._id) === String(routine.class_id))?.name ||
        "অন্য ক্লাস";
      const secName =
        routine.section?.name ||
        sections.find((s) => String(s._id) === String(routine.section_id))?.name ||
        "";
      const label = secName ? `${clsName} (${secName})` : clsName;

      (routine.periods || []).forEach((p) => {
        const tId = String(p.teacher_id?._id || p.teacher_id || "");
        if (!tId || !p.startTime) return;
        if (!map[dayKey][p.startTime]) map[dayKey][p.startTime] = {};
        if (!map[dayKey][p.startTime][tId]) map[dayKey][p.startTime][tId] = [];
        if (!map[dayKey][p.startTime][tId].includes(label)) {
          map[dayKey][p.startTime][tId].push(label);
        }
      });
    });
    return map;
  }, [allMadrasaRoutines, selectedClassId, selectedSectionId, classes, sections]);

  const stats = useMemo(() => {
    const teachingSlots = displaySlots.filter((s) => !s.isBreak);
    const breakSlots = displaySlots.filter((s) => s.isBreak);
    let assignedCount = 0;
    activeDays.forEach((d) => {
      teachingSlots.forEach((s) => {
        if (routineLookup[d.key]?.[s.startTime]) assignedCount += 1;
      });
    });
    return {
      periodCount: teachingSlots.length,
      breakCount: breakSlots.length,
      assignedCount,
      totalSlots: teachingSlots.length * activeDays.length,
    };
  }, [displaySlots, activeDays, routineLookup]);

  // Open Quick Cell Assign / Edit Modal
  const openCellModal = (dayKey, slot) => {
    if (slot.isBreak) return;
    const existing = routineLookup[dayKey]?.[slot.startTime] || null;
    setCellModal({
      open: true,
      day: dayKey,
      slot,
      existingPeriod: existing,
      routineId: existing?.routineId || null,
      subjectId: existing?.subjectId || "",
      teacherId: existing?.teacherId || "",
      roomNumber: existing?.roomNumber || "",
      targetDays: [dayKey],
    });
  };

  const toggleCellTargetDay = (dayKey) => {
    setCellModal((prev) => {
      const exists = prev.targetDays.includes(dayKey);
      if (exists && prev.targetDays.length === 1) return prev; // Keep at least one day
      return {
        ...prev,
        targetDays: exists
          ? prev.targetDays.filter((d) => d !== dayKey)
          : [...prev.targetDays, dayKey],
      };
    });
  };

  const selectAllTargetDays = () => {
    const allKeys = activeDays.map((d) => d.key);
    setCellModal((prev) => {
      const allSelected = allKeys.every((k) => prev.targetDays.includes(k));
      return {
        ...prev,
        targetDays: allSelected ? [prev.day] : allKeys,
      };
    });
  };

  const handleSaveCell = async (e) => {
    e.preventDefault();
    if (!selectedClassId) {
      toast.error("অনুগ্রহ করে একটি ক্লাস নির্বাচন করুন");
      return;
    }
    if (!cellModal.subjectId || !cellModal.teacherId) {
      toast.error("বিষয় এবং শিক্ষক নির্বাচন করুন");
      return;
    }

    setSaving(true);
    try {
      const daysPayload = cellModal.targetDays.map((dayKey) => ({
        day: dayKey,
        periods: [
          {
            startTime: cellModal.slot.startTime,
            endTime: cellModal.slot.endTime,
            subject_id: cellModal.subjectId,
            teacher_id: cellModal.teacherId,
            roomNumber: cellModal.roomNumber || "",
          },
        ],
      }));

      const res = await axiosInstance.post("/v1/class-routines/bulk-save", {
        class_id: selectedClassId,
        section_id: selectedSectionId || "",
        overwrite: false,
        days: daysPayload,
      });

      if (res.data?.success) {
        toast.success(
          cellModal.targetDays.length > 1
            ? `${toBengaliDigits(cellModal.targetDays.length)}টি দিনে রুটিন সংরক্ষিত হয়েছে`
            : "রুটিন সংরক্ষিত হয়েছে"
        );
        setCellModal((prev) => ({ ...prev, open: false }));
        await fetchRoutineAndPeriods(selectedClassId, selectedSectionId);
      }
    } catch (err) {
      console.error("Save cell error:", err);
      toast.error(err.response?.data?.message || "সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteCell = async () => {
    if (!cellToDelete) return;
    setSaving(true);
    try {
      const res = await axiosInstance.delete("/v1/class-routines/period", {
        data: {
          routine_id: cellToDelete.routineId,
          class_id: selectedClassId,
          section_id: selectedSectionId || "",
          day: cellToDelete.day,
          startTime: cellToDelete.startTime,
        },
      });
      if (res.data?.success) {
        toast.success("পিরিয়ডটি মুছে ফেলা হয়েছে");
        setIsDeleteCellModalOpen(false);
        setCellToDelete(null);
        setCellModal((prev) => ({ ...prev, open: false }));
        await fetchRoutineAndPeriods(selectedClassId, selectedSectionId);
      }
    } catch (err) {
      console.error("Delete cell error:", err);
      toast.error("মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  // Period Manager Handlers
  const openPeriodManager = () => {
    setDraftSlots(
      periodSlots.map((s) => ({
        ...s,
        prevStartTime: s.startTime,
        prevEndTime: s.endTime,
      }))
    );
    setIsPeriodModalOpen(true);
  };

  const handleAddPeriodRow = (isBreak) => {
    setDraftSlots((prev) => {
      const last = prev[prev.length - 1];
      const nextStart = last ? last.endTime : "08:00";
      const nextEnd = addMinutesToTime(nextStart, isBreak ? 15 : 45);
      const teachingCount = prev.filter((s) => !s.isBreak).length;
      const defaultName = isBreak
        ? "বিরতি"
        : `${BN_ORDINALS[teachingCount] || `${toBengaliDigits(teachingCount + 1)}ম`} পিরিয়ড`;

      return [
        ...prev,
        {
          id: `${isBreak ? "b" : "p"}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: defaultName,
          startTime: nextStart,
          endTime: nextEnd,
          isBreak,
          prevStartTime: "",
          prevEndTime: "",
        },
      ];
    });
  };

  const handleResetDefaultPeriods = () => {
    setDraftSlots(
      DEFAULT_PERIOD_SLOTS.map((s) => ({
        ...s,
        prevStartTime: "",
        prevEndTime: "",
      }))
    );
  };

  const moveDraftSlot = (index, direction) => {
    setDraftSlots((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeDraftSlot = (index) => {
    setDraftSlots((prev) => {
      if (prev.length <= 1) {
        toast.error("কমপক্ষে একটি পিরিয়ড থাকতে হবে");
        return prev;
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleToggleDraftBreak = (index) => {
    setDraftSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== index) return slot;
        const nextBreak = !slot.isBreak;
        let nextName = slot.name;
        if (nextBreak && slot.name.includes("পিরিয়ড")) {
          nextName = "বিরতি";
        } else if (!nextBreak && slot.name === "বিরতি") {
          const idxBefore = prev.slice(0, index).filter((s) => !s.isBreak).length;
          nextName = `${BN_ORDINALS[idxBefore] || `${toBengaliDigits(idxBefore + 1)}ম`} পিরিয়ড`;
        }
        return { ...slot, isBreak: nextBreak, name: nextName };
      })
    );
  };

  const handleSavePeriods = async () => {
    if (!selectedClassId) {
      toast.error("অনুগ্রহ করে একটি ক্লাস নির্বাচন করুন");
      return;
    }

    for (let i = 0; i < draftSlots.length; i += 1) {
      const s = draftSlots[i];
      if (!s.name.trim()) {
        toast.error(`সারি ${toBengaliDigits(i + 1)}: পিরিয়ডের নাম লিখুন`);
        return;
      }
      if (!s.startTime || !s.endTime) {
        toast.error(`সারি ${toBengaliDigits(i + 1)}: শুরুর এবং শেষের সময় দিন`);
        return;
      }
      if (s.startTime >= s.endTime) {
        toast.error(`"${s.name}": শেষের সময় শুরুর সময়ের চেয়ে বড় হতে হবে`);
        return;
      }
    }

    // Check duplicate startTime among teaching periods
    const seenTimes = new Set();
    for (const s of draftSlots) {
      if (seenTimes.has(s.startTime)) {
        toast.error(`একই শুরুর সময় (${formatTimeBn(s.startTime)}) একাধিক পিরিয়ডে থাকতে পারবে না`);
        return;
      }
      seenTimes.add(s.startTime);
    }

    setSaving(true);
    try {
      const res = await axiosInstance.put("/v1/class-routines/periods-config", {
        class_id: selectedClassId,
        section_id: selectedSectionId || "",
        slots: draftSlots.map((s) => ({
          id: s.id,
          name: s.name.trim(),
          startTime: s.startTime,
          endTime: s.endTime,
          isBreak: Boolean(s.isBreak),
          prevStartTime: s.prevStartTime || "",
          prevEndTime: s.prevEndTime || "",
        })),
      });

      if (res.data?.success) {
        toast.success("পিরিয়ড তালিকা সংরক্ষিত হয়েছে");
        setIsPeriodModalOpen(false);
        await fetchRoutineAndPeriods(selectedClassId, selectedSectionId);
      }
    } catch (err) {
      console.error("Save periods error:", err);
      toast.error(err.response?.data?.message || "পিরিয়ড সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  // Auto-Generate Routine Handler
  const handleAutoGenerate = async () => {
    if (!selectedClassId) {
      toast.error("অনুগ্রহ করে একটি ক্লাস নির্বাচন করুন");
      return;
    }
    const teachingSlots = displaySlots.filter((s) => !s.isBreak);
    if (teachingSlots.length === 0) {
      toast.error("অন্তত একটি ক্লাস পিরিয়ড নির্ধারণ করুন");
      return;
    }
    if (classSubjects.length === 0) {
      toast.error("এই ক্লাসে কোনো বিষয় পাওয়া যায়নি। আগে বিষয় যোগ করুন।");
      return;
    }
    if (teachers.length === 0) {
      toast.error("কোনো শিক্ষক পাওয়া যায়নি। আগে শিক্ষক যোগ করুন।");
      return;
    }

    setSaving(true);
    try {
      // Map subject -> preferred teacher from existing scheduleData or round-robin across teachers
      const subjectTeacherMap = new Map();
      scheduleData.forEach((r) => {
        (r.periods || []).forEach((p) => {
          if (p.subject_id && p.teacher_id && !subjectTeacherMap.has(String(p.subject_id))) {
            subjectTeacherMap.set(String(p.subject_id), String(p.teacher_id));
          }
        });
      });

      classSubjects.forEach((sub, idx) => {
        if (!subjectTeacherMap.has(String(sub._id))) {
          subjectTeacherMap.set(String(sub._id), String(teachers[idx % teachers.length]._id));
        }
      });

      const daysPayload = activeDays.map((dayObj, dayIdx) => {
        const dayPeriods = [];
        let lastSubjectId = null;

        teachingSlots.forEach((slot, slotIdx) => {
          const existingCell = routineLookup[dayObj.key]?.[slot.startTime];
          if (autoGenMode === "empty_only" && existingCell) {
            lastSubjectId = existingCell.subjectId;
            dayPeriods.push({
              startTime: slot.startTime,
              endTime: slot.endTime,
              subject_id: existingCell.subjectId,
              teacher_id: existingCell.teacherId,
              roomNumber: existingCell.roomNumber || autoGenRoom || "",
            });
            return;
          }

          // Rotate subject selection cleanly per day & period, avoiding consecutive same subject
          let candidateIdx = (dayIdx * 2 + slotIdx) % classSubjects.length;
          if (
            classSubjects.length > 1 &&
            String(classSubjects[candidateIdx]._id) === String(lastSubjectId)
          ) {
            candidateIdx = (candidateIdx + 1) % classSubjects.length;
          }

          let chosenSub = classSubjects[candidateIdx];
          let chosenTeacherId = subjectTeacherMap.get(String(chosenSub._id)) || String(teachers[0]._id);

          if (autoGenAvoidConflicts) {
            const busyMap = teacherConflictsOtherClasses[dayObj.key]?.[slot.startTime] || {};
            if (busyMap[chosenTeacherId]) {
              // Try another subject whose teacher is free at this time
              const freeSub = classSubjects.find((s) => {
                const tId = subjectTeacherMap.get(String(s._id));
                return String(s._id) !== String(lastSubjectId) && !busyMap[tId];
              });
              if (freeSub) {
                chosenSub = freeSub;
                chosenTeacherId = subjectTeacherMap.get(String(freeSub._id));
              } else {
                // Or find any free teacher for this subject
                const freeTeacher = teachers.find((t) => !busyMap[String(t._id)]);
                if (freeTeacher) {
                  chosenTeacherId = String(freeTeacher._id);
                }
              }
            }
          }

          lastSubjectId = String(chosenSub._id);
          dayPeriods.push({
            startTime: slot.startTime,
            endTime: slot.endTime,
            subject_id: String(chosenSub._id),
            teacher_id: chosenTeacherId,
            roomNumber: autoGenRoom || "",
          });
        });

        return {
          day: dayObj.key,
          periods: dayPeriods,
        };
      });

      const res = await axiosInstance.post("/v1/class-routines/bulk-save", {
        class_id: selectedClassId,
        section_id: selectedSectionId || "",
        overwrite: true,
        days: daysPayload,
      });

      if (res.data?.success) {
        toast.success("অটো-জেনারেট সম্পন্ন হয়েছে!");
        setIsAutoGenModalOpen(false);
        await fetchRoutineAndPeriods(selectedClassId, selectedSectionId);
      }
    } catch (err) {
      console.error("Auto-generate error:", err);
      toast.error(err.response?.data?.message || "অটো-জেনারেট করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  // Clear Routine Handler
  const handleClearRoutine = async () => {
    if (!selectedClassId) return;
    setSaving(true);
    try {
      const res = await axiosInstance.delete("/v1/class-routines/clear", {
        data: {
          class_id: selectedClassId,
          section_id: selectedSectionId || "",
        },
      });
      if (res.data?.success) {
        toast.success("রুটিন ক্লিয়ার করা হয়েছে");
        setIsClearModalOpen(false);
        await fetchRoutineAndPeriods(selectedClassId, selectedSectionId);
      }
    } catch (err) {
      console.error("Clear routine error:", err);
      toast.error("রুটিন ক্লিয়ার করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  // Standardized Print / PDF / Excel / CSV Exports
  const buildMatrixExportData = () => {
    const className = selectedClassObj?.name || "Class";
    const sectionName = selectedSectionObj?.name || "";
    const headers = [
      "দিন / সময়",
      ...displaySlots.map((s) => `${s.name}\n(${formatTimeRangeBn(s.startTime, s.endTime)})`),
    ];

    const rows = activeDays.map((dayObj) => {
      const cells = displaySlots.map((slot) => {
        if (slot.isBreak) {
          return `${slot.name} (${formatTimeRangeBn(slot.startTime, slot.endTime)})`;
        }
        const entry = routineLookup[dayObj.key]?.[slot.startTime];
        if (!entry) return "—";
        return entry.roomNumber
          ? `${entry.subjectName}\n${entry.teacherName} (রুম: ${entry.roomNumber})`
          : `${entry.subjectName}\n${entry.teacherName}`;
      });
      return [dayObj.bn, ...cells];
    });

    return { className, sectionName, headers, rows };
  };

  const handlePrintOrExportPDF = () => {
    if (!selectedClassId) {
      toast.error("অনুগ্রহ করে একটি ক্লাস নির্বাচন করুন");
      return;
    }

    const { className, sectionName } = buildMatrixExportData();
    const subtitleParts = [
      `শ্রেণি: ${className}`,
      ...(sectionName ? [`শাখা: ${sectionName}`] : []),
      `${toBengaliDigits(stats.periodCount)} পিরিয়ড • ${toBengaliDigits(stats.breakCount)} বিরতি`,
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
            const entry = routineLookup[dayObj.key]?.[slot.startTime];
            if (!entry) {
              return `<td style="text-align:center;color:#94a3b8;">—</td>`;
            }
            return `<td style="text-align:center;vertical-align:middle;">
              <div style="font-weight:700;color:#0f172a;font-size:12px;">${escapeHtml(entry.subjectName)}</div>
              <div style="font-size:10px;color:#475569;margin-top:2px;">${escapeHtml(entry.teacherName)}</div>
              ${entry.roomNumber
                ? `<div style="font-size:9px;color:#1C7D5A;margin-top:1px;">রুম: ${escapeHtml(entry.roomNumber)}</div>`
                : ""
              }
            </td>`;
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
      title: `সাপ্তাহিক ক্লাস রুটিন — ${className}${sectionName ? ` (${sectionName})` : ""}`,
      madrasaName: currentMadrasa?.name,
      madrasaAddress: currentMadrasa?.address,
      madrasaPhone: currentMadrasa?.phone,
      logo: currentMadrasa?.logo,
    });

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>সাপ্তাহিক ক্লাস রুটিন - ${escapeHtml(className)}</title>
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
    if (!selectedClassId || stats.assignedCount === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো ক্লাস রুটিন পাওয়া যায়নি");
      return;
    }

    const { className, sectionName, headers, rows } = buildMatrixExportData();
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
      `শ্রেণি: ${className}`,
      ...(sectionName ? [`শাখা: ${sectionName}`] : []),
      `${toBengaliDigits(stats.periodCount)} পিরিয়ড`,
      `তারিখ: ${new Date().toLocaleDateString("en-GB")}`,
    ].join("  •  ");

    const aoa = [
      [{ v: `${currentMadrasa?.name || "মাদ্রাসা সেবা"} — ক্লাস রুটিন (${className}${sectionName ? ` - ${sectionName}` : ""})`, s: titleStyle }],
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
      ...rows.map(() => ({ hpt: 36 })),
    ];

    ws["!cols"] = headers.map((_, colIdx) => {
      if (colIdx === 0) return { wch: 16 };
      const maxLen = rows.reduce(
        (max, r) => Math.max(max, ...String(r[colIdx] || "").split("\n").map((l) => l.length)),
        18
      );
      return { wch: Math.min(30, Math.max(18, maxLen + 4)) };
    });

    const lastColLetter = XLSX.utils.encode_col(totalCols - 1);
    ws["!autofilter"] = { ref: `A4:${lastColLetter}${4 + rows.length}` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Class Routine");
    const dateStr = new Date().toISOString().split("T")[0];
    XLSX.writeFile(wb, `Class_Routine_${className}_${dateStr}.xlsx`);
    toast.success("Excel file downloaded");
  };

  const handleExportCSV = () => {
    if (!selectedClassId || stats.assignedCount === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো ক্লাস রুটিন পাওয়া যায়নি");
      return;
    }

    const { className, headers, rows } = buildMatrixExportData();
    exportToCSV({
      filename: `Class_Routine_${className}`,
      headers: headers.map((h) => h.replace(/\n/g, " ")),
      rows: rows.map((r) => r.map((cell) => String(cell).replace(/\n/g, " - "))),
    });
    toast.success("CSV file downloaded");
  };

  const selectedCellTeacherConflict = useMemo(() => {
    if (!cellModal.open || !cellModal.teacherId || !cellModal.slot) return [];
    const conflicts = [];
    cellModal.targetDays.forEach((dayKey) => {
      const busyClasses =
        teacherConflictsOtherClasses[dayKey]?.[cellModal.slot.startTime]?.[cellModal.teacherId];
      if (busyClasses?.length) {
        const dayBn = ALL_DAYS.find((d) => d.key === dayKey)?.bn || dayKey;
        conflicts.push(`${dayBn}: ${busyClasses.join(", ")}`);
      }
    });
    return conflicts;
  }, [cellModal, teacherConflictsOtherClasses]);

  if (initialLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#1C7D5A]/20 border-t-[#1C7D5A] rounded-full animate-spin mb-4" />
        <p className="text-slate-500 font-bold text-sm">ক্লাস রুটিন লোড হচ্ছে...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-5 pb-12 animate-in fade-in duration-300">
      {/* Top Bar: Left Back Arrow + Title | Right Add Period, Export, Filter Dropdown */}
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
            <span>ক্লাস রুটিন</span>
          </button>

          {selectedClassObj && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#1C7D5A]" />
              {selectedClassObj.name}
              {selectedSectionObj?.name ? ` • ${selectedSectionObj.name}` : ""}
            </span>
          )}
        </div>

        {/* Right Action Buttons: 1. পিরিয়ড যোগ 2. Export 3. ফিল্টার */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openPeriodManager}
            disabled={!selectedClassId}
            className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white rounded-[8px] font-bold text-sm flex items-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>পিরিয়ড যোগ</span>
          </button>

          <ExportMenu
            disabled={!selectedClassId || loading}
            onExportPDF={handlePrintOrExportPDF}
            onExportExcel={handleExportExcel}
            onExportCSV={handleExportCSV}
          />

          {/* Filter Dropdown Button */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={toggleFilterDropdown}
              aria-haspopup="dialog"
              aria-expanded={isFilterOpen}
              className={`px-4 py-2 rounded-[8px] border font-bold text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xs ${isFilterOpen
                ? "bg-[#1C7D5A]/10 border-[#1C7D5A] text-[#1C7D5A]"
                : "bg-white border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
                }`}
            >
              <Filter className="w-4 h-4 text-[#1C7D5A]" />
              <span>ফিল্টার</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${isFilterOpen ? "rotate-180" : ""
                  }`}
              />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 mt-2 w-[310px] sm:w-[340px] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center">
                      <Filter className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-sm font-black text-slate-800">রুটিন ফিল্টার</span>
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
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">
                      শ্রেণি নির্বাচন করুন
                    </label>
                    <select
                      value={filterClassId}
                      onChange={(e) => handleFilterClassChange(e.target.value)}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 cursor-pointer"
                    >
                      <option value="">-- শ্রেণি নির্বাচন করুন --</option>
                      {classes.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">
                      সেকশন / শাখা
                    </label>
                    <select
                      value={filterSectionId}
                      onChange={(e) => setFilterSectionId(e.target.value)}
                      disabled={!filterClassId || filterClassSections.length === 0}
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 cursor-pointer disabled:opacity-60"
                    >
                      {filterClassSections.length === 0 ? (
                        <option value="">সাধারণ (শাখা নেই)</option>
                      ) : (
                        filterClassSections.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name}
                          </option>
                        ))
                      )}
                    </select>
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
            <h2 className="text-base md:text-lg font-black text-slate-800">
              {selectedClassObj?.name || "শ্রেণি"}
              {selectedSectionObj?.name ? ` — ${selectedSectionObj.name}` : ""}
            </h2>
            {selectedClassId && (
              <>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#1C7D5A]/10 text-[#1C7D5A] border border-[#1C7D5A]/20">
                  {toBengaliDigits(stats.assignedCount)} / {toBengaliDigits(stats.totalSlots)} ক্লাস নির্ধারিত
                </span>
                <button
                  type="button"
                  onClick={openPeriodManager}
                  className="text-xs font-bold px-2.5 py-1 rounded-full bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  {toBengaliDigits(stats.periodCount)} পিরিয়ড • {toBengaliDigits(stats.breakCount)} বিরতি
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAutoGenModalOpen(true)}
              disabled={!selectedClassId}
              className="px-3 py-1.5 rounded-lg bg-[#1C7D5A]/10 hover:bg-[#1C7D5A]/20 text-[#123628] border border-[#1C7D5A]/20 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1C7D5A]" />
              অটো-জেনারেট
            </button>

            <button
              type="button"
              onClick={() => setIsClearModalOpen(true)}
              disabled={!selectedClassId || stats.assignedCount === 0}
              className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ক্লিয়ার
            </button>

            <button
              type="button"
              onClick={handlePrintOrExportPDF}
              disabled={!selectedClassId}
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
        ) : !selectedClassId ? (
          <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-3">
              <Calendar className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-700">কোনো শ্রেণি নির্বাচন করা হয়নি</h3>
            <p className="text-xs text-slate-500 mt-1">উপরের ড্রপডাউন থেকে একটি শ্রেণি নির্বাচন করুন</p>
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
                      onClick={openPeriodManager}
                      title="সময় বা নাম পরিবর্তন করতে ক্লিক করুন"
                      className={`px-3 py-3 text-center border-r last:border-r-0 border-slate-100 cursor-pointer transition-colors hover:bg-slate-100/70 min-w-[140px] ${slot.isBreak ? "bg-amber-50/40 min-w-[110px]" : ""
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

                      const cell = routineLookup[dayObj.key]?.[slot.startTime];
                      if (cell) {
                        const palette = getSubjectPalette(cell.subjectId || cell.subjectName);
                        const conflicts =
                          teacherConflictsOtherClasses[dayObj.key]?.[slot.startTime]?.[cell.teacherId] || [];

                        return (
                          <td
                            key={`${dayObj.key}-${slot.id}`}
                            className="p-2 border-r last:border-r-0 border-slate-100 align-top"
                          >
                            <div
                              onClick={() => openCellModal(dayObj.key, slot)}
                              className={`group relative rounded-xl border p-2.5 min-h-[70px] flex flex-col justify-center cursor-pointer transition-all shadow-2xs hover:shadow-sm ${palette.bg}`}
                            >
                              <div className={`text-xs font-black leading-snug line-clamp-2 ${palette.title}`}>
                                {cell.subjectName}
                              </div>
                              <div className={`text-[11px] font-semibold mt-1 truncate ${palette.sub}`}>
                                {cell.teacherName}
                              </div>
                              {cell.roomNumber && (
                                <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                                  রুম: {cell.roomNumber}
                                </div>
                              )}

                              {conflicts.length > 0 && (
                                <span
                                  title={`একই সময়ে অন্য ক্লাসে আছেন: ${conflicts.join(", ")}`}
                                  className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center"
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCellToDelete({
                                    routineId: cell.routineId,
                                    day: dayObj.key,
                                    dayBn: dayObj.bn,
                                    startTime: slot.startTime,
                                    subjectName: cell.subjectName,
                                  });
                                  setIsDeleteCellModalOpen(true);
                                }}
                                title="মুছে ফেলুন"
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border border-slate-200 text-rose-500 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center hover:bg-rose-50 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={`${dayObj.key}-${slot.id}`}
                          className="p-2 border-r last:border-r-0 border-slate-100 align-top"
                        >
                          <button
                            type="button"
                            onClick={() => openCellModal(dayObj.key, slot)}
                            className="w-full min-h-[70px] rounded-xl border border-dashed border-slate-200 hover:border-[#1C7D5A]/60 hover:bg-[#1C7D5A]/5 text-slate-400 hover:text-[#1C7D5A] flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-all cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>যোগ করুন</span>
                          </button>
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

      {/* Quick Cell Assign / Edit Modal */}
      <Modal
        isOpen={cellModal.open}
        onClose={() => setCellModal((prev) => ({ ...prev, open: false }))}
        width="w-full max-w-lg"
        centered
      >
        <form onSubmit={handleSaveCell} className="space-y-5">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[11px] font-bold text-[#1C7D5A] bg-[#1C7D5A]/10 px-2.5 py-0.5 rounded-full">
                {selectedClassObj?.name}
                {selectedSectionObj?.name ? ` • ${selectedSectionObj.name}` : ""}
              </span>
              <h3 className="text-lg font-black text-slate-800 mt-1.5">
                {ALL_DAYS.find((d) => d.key === cellModal.day)?.bn} — {cellModal.slot?.name}
              </h3>
              <p className="text-xs font-semibold text-slate-400 flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5" />
                {formatTimeRangeBn(cellModal.slot?.startTime, cellModal.slot?.endTime)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCellModal((prev) => ({ ...prev, open: false }))}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  বিষয় <span className="text-rose-500">*</span>
                </span>
                {!isClassFilteredSubjects && subjects.length > 0 && (
                  <span className="text-[10px] font-medium text-amber-600">
                    (সকল ক্লাসের বিষয় দেখানো হচ্ছে)
                  </span>
                )}
              </label>
              <select
                required
                value={cellModal.subjectId}
                onChange={(e) => setCellModal((prev) => ({ ...prev, subjectId: e.target.value }))}
                className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
              >
                <option value="">-- বিষয় নির্বাচন করুন --</option>
                {classSubjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.name} {sub.code ? `(${sub.code})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#1C7D5A]" />
                শিক্ষক <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={cellModal.teacherId}
                onChange={(e) => setCellModal((prev) => ({ ...prev, teacherId: e.target.value }))}
                className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
              >
                <option value="">-- শিক্ষক নির্বাচন করুন --</option>
                {teachers.map((t) => {
                  const busy =
                    cellModal.slot &&
                    teacherConflictsOtherClasses[cellModal.day]?.[cellModal.slot.startTime]?.[t._id];
                  return (
                    <option key={t._id} value={t._id}>
                      {t.name}
                      {busy?.length ? ` (ব্যস্ত: ${busy.join(", ")})` : ""}
                    </option>
                  );
                })}
              </select>

              {selectedCellTeacherConflict.length > 0 && (
                <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    সতর্কতা: নির্বাচিত শিক্ষক এই সময়ে অন্য ক্লাসে নির্ধারিত আছেন (
                    {selectedCellTeacherConflict.join(" | ")})
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                কক্ষ নম্বর (ঐচ্ছিক)
              </label>
              <input
                type="text"
                placeholder="যেমন: ১০১"
                value={cellModal.roomNumber}
                onChange={(e) => setCellModal((prev) => ({ ...prev, roomNumber: e.target.value }))}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
              />
            </div>

            {/* Quick Apply to Multiple Days */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-600">
                  কোন কোন দিনে একই পিরিয়ডে প্রয়োগ করবেন?
                </span>
                <button
                  type="button"
                  onClick={selectAllTargetDays}
                  className="text-[11px] font-black text-[#1C7D5A] hover:underline cursor-pointer"
                >
                  {activeDays.every((d) => cellModal.targetDays.includes(d.key))
                    ? "শুধু আজকের দিন"
                    : "সপ্তাহের সব দিন"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeDays.map((d) => {
                  const selected = cellModal.targetDays.includes(d.key);
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => toggleCellTargetDay(d.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${selected
                        ? "bg-[#1C7D5A] border-[#1C7D5A] text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      {d.shortBn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div>
              {cellModal.existingPeriod && (
                <button
                  type="button"
                  onClick={() => {
                    setCellToDelete({
                      routineId: cellModal.routineId,
                      day: cellModal.day,
                      dayBn: ALL_DAYS.find((d) => d.key === cellModal.day)?.bn || cellModal.day,
                      startTime: cellModal.slot.startTime,
                      subjectName: cellModal.existingPeriod.subjectName,
                    });
                    setIsDeleteCellModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  মুছে ফেলুন
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCellModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold transition-colors cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-sm font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Period Manager Modal (Matching Competitor Image 2) */}
      <Modal
        isOpen={isPeriodModalOpen}
        onClose={() => setIsPeriodModalOpen(false)}
        width="w-full max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-lg md:text-xl font-black text-slate-800">
              পিরিয়ড ম্যানেজ — {selectedClassObj?.name || ""}
              {selectedSectionObj?.name ? ` / ${selectedSectionObj.name}` : ""}
            </h3>
            <button
              type="button"
              onClick={() => setIsPeriodModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="max-h-[56vh] overflow-y-auto pr-1 space-y-2.5">
            {draftSlots.map((slot, idx) => (
              <div
                key={slot.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors"
              >
                <span className="w-6 text-center text-xs font-bold text-slate-400 shrink-0 hidden sm:inline-block">
                  {toBengaliDigits(idx + 1)}
                </span>

                <input
                  type="text"
                  value={slot.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftSlots((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                    );
                  }}
                  placeholder="পিরিয়ডের নাম"
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />

                {/* Time Range Box */}
                <div className="flex items-center gap-1.5 h-10 px-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftSlots((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, startTime: val } : item))
                      );
                    }}
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none"
                  />
                  <span className="text-slate-400 font-bold">-</span>
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftSlots((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, endTime: val } : item))
                      );
                    }}
                    className="bg-transparent text-xs font-bold text-slate-700 outline-none"
                  />
                </div>

                {/* Break Toggle & Row Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={slot.isBreak}
                      onClick={() => handleToggleDraftBreak(idx)}
                      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${slot.isBreak ? "bg-[#1C7D5A]" : "bg-slate-200"
                        }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${slot.isBreak ? "translate-x-5.5" : "translate-x-0.5"
                          }`}
                      />
                    </button>
                    <span className="text-xs font-bold text-slate-600">বিরতি</span>
                  </label>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveDraftSlot(idx, -1)}
                      disabled={idx === 0}
                      title="উপরে নিন"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDraftSlot(idx, 1)}
                      disabled={idx === draftSlots.length - 1}
                      title="নিচে নিন"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDraftSlot(idx)}
                      title="মুছুন"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Modal Footer matching Image 2 */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddPeriodRow(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#1C7D5A] hover:text-[#1C7D5A] bg-white text-xs font-bold text-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                পিরিয়ড যোগ
              </button>

              <button
                type="button"
                onClick={() => handleAddPeriodRow(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-amber-500 hover:text-amber-700 bg-white text-xs font-bold text-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                বিরতি যোগ
              </button>

              <button
                type="button"
                onClick={handleResetDefaultPeriods}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                ডিফল্টে ফিরুন
              </button>
            </div>

            <button
              type="button"
              onClick={handleSavePeriods}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              সম্পন্ন
            </button>
          </div>
        </div>
      </Modal>

      {/* Auto-Generate Modal */}
      <Modal
        isOpen={isAutoGenModalOpen}
        onClose={() => setIsAutoGenModalOpen(false)}
        width="w-full max-w-md"
        centered
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-800">অটো-জেনারেট রুটিন</h3>
                <p className="text-xs font-semibold text-slate-400">
                  {selectedClassObj?.name}
                  {selectedSectionObj?.name ? ` — ${selectedSectionObj.name}` : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsAutoGenModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs font-semibold text-emerald-900">
            পাওয়া গেছে: <strong>{toBengaliDigits(classSubjects.length)}টি বিষয়</strong> এবং{" "}
            <strong>{toBengaliDigits(teachers.length)}জন শিক্ষক</strong> •{" "}
            <strong>{toBengaliDigits(stats.periodCount)}টি ক্লাস পিরিয়ড</strong>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">তৈরির ধরন</label>
            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${autoGenMode === "empty_only"
                ? "border-[#1C7D5A] bg-[#1C7D5A]/5"
                : "border-slate-200 hover:border-slate-300"
                }`}
            >
              <input
                type="radio"
                name="autoGenMode"
                checked={autoGenMode === "empty_only"}
                onChange={() => setAutoGenMode("empty_only")}
                className="mt-0.5 accent-[#1C7D5A]"
              />
              <div>
                <div className="text-xs font-black text-slate-800">শুধু ফাঁকা ঘরগুলো পূরণ করুন</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  আগে থেকে সেট করা ক্লাসগুলো অপরিবর্তিত থাকবে
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${autoGenMode === "overwrite"
                ? "border-[#1C7D5A] bg-[#1C7D5A]/5"
                : "border-slate-200 hover:border-slate-300"
                }`}
            >
              <input
                type="radio"
                name="autoGenMode"
                checked={autoGenMode === "overwrite"}
                onChange={() => setAutoGenMode("overwrite")}
                className="mt-0.5 accent-[#1C7D5A]"
              />
              <div>
                <div className="text-xs font-black text-slate-800">সম্পূর্ণ রুটিন নতুন করে সাজান</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  পুরো সপ্তাহের রুটিন নতুনভাবে সুষম বণ্টন করবে
                </div>
              </div>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoGenAvoidConflicts}
              onChange={(e) => setAutoGenAvoidConflicts(e.target.checked)}
              className="rounded accent-[#1C7D5A]"
            />
            অন্যান্য ক্লাসের সাথে শিক্ষকের সময় কনফ্লিক্ট এড়িয়ে চলুন
          </label>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ডিফল্ট কক্ষ নম্বর (ঐচ্ছিক)</label>
            <input
              type="text"
              placeholder="যেমন: ১০১"
              value={autoGenRoom}
              onChange={(e) => setAutoGenRoom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold outline-none focus:border-[#1C7D5A]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAutoGenModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-bold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleAutoGenerate}
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              রুটিন তৈরি করুন
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Single Cell Confirmation */}
      <DeleteConfirmationModal
        isOpen={isDeleteCellModalOpen}
        onClose={() => {
          setIsDeleteCellModalOpen(false);
          setCellToDelete(null);
        }}
        onDelete={confirmDeleteCell}
        title="পিরিয়ড মুছে ফেলুন"
        description={
          cellToDelete
            ? `${cellToDelete.dayBn}-এর "${cellToDelete.subjectName}" ক্লাসটি রুটিন থেকে মুছে ফেলতে চান?`
            : ""
        }
        cancelText="বাতিল"
        confirmText="মুছে ফেলুন"
      />

      {/* Clear Full Routine Confirmation */}
      <DeleteConfirmationModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onDelete={handleClearRoutine}
        title="সম্পূর্ণ রুটিন ক্লিয়ার করুন"
        description={`${selectedClassObj?.name || ""}${selectedSectionObj?.name ? ` (${selectedSectionObj.name})` : ""
          }-এর সম্পূর্ণ সপ্তাহের রুটিন মুছে ফেলতে চান? এই কাজটি আর ফিরিয়ে আনা যাবে না।`}
        cancelText="বাতিল"
        confirmText="হ্যাঁ, ক্লিয়ার করুন"
      />
    </div>
  );
};

export default ClassSchedule;
