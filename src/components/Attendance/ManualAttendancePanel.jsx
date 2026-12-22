import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Search,
  Users,
  Briefcase,
  GraduationCap,
  Save,
  CheckCheck,
  Loader2,
  FileText,
  X,
  Info,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { toBnNumber, getStudentInitials, getAvatarTone } from "../../utils/admissionHelpers";

const STATUS_OPTIONS = [
  { key: "present", label: "উপস্থিত", active: "bg-emerald-600 text-white border-emerald-600 shadow-xs", idle: "bg-emerald-50/70 text-emerald-700 border-emerald-200/60 hover:bg-emerald-100/70" },
  { key: "absent", label: "অনুপস্থিত", active: "bg-rose-600 text-white border-rose-600 shadow-xs", idle: "bg-rose-50/70 text-rose-700 border-rose-200/60 hover:bg-rose-100/70" },
  { key: "late", label: "দেরিতে", active: "bg-amber-500 text-white border-amber-500 shadow-xs", idle: "bg-amber-50/70 text-amber-700 border-amber-200/60 hover:bg-amber-100/70" },
  { key: "leave", label: "ছুটি", active: "bg-blue-600 text-white border-blue-600 shadow-xs", idle: "bg-blue-50/70 text-blue-700 border-blue-200/60 hover:bg-blue-100/70" },
];

const LEAVE_REASONS = ["অসুস্থতা", "পারিবারিক", "জরুরি কাজ"];

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "Present");

const ManualAttendancePanel = ({ date, onDateChange, initialType = "student", onSaved }) => {
  const [markType, setMarkType] = useState(initialType); // "student" | "staff" | "exam"

  // Shared lookups
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [exams, setExams] = useState([]);

  // Student filters & state
  const [selectedClassId, setSelectedClassId] = useState("");
  const [students, setStudents] = useState([]);
  const [stuAttendance, setStuAttendance] = useState({});
  const [stuNotes, setStuNotes] = useState({});
  const [stuInitialAttendance, setStuInitialAttendance] = useState({});
  const [stuInitialNotes, setStuInitialNotes] = useState({});
  const [stuHasExisting, setStuHasExisting] = useState(false);
  const [stuLoading, setStuLoading] = useState(false);
  const [stuSaving, setStuSaving] = useState(false);
  const noteInputRefs = useRef({});

  // Staff filters & state
  const [selectedDept, setSelectedDept] = useState("all");
  const [staffList, setStaffList] = useState([]);
  const [staffAttendance, setStaffAttendance] = useState({});
  const [staffHasExisting, setStaffHasExisting] = useState(false);
  const [staffSearch, setStaffSearch] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffSaving, setStaffSaving] = useState(false);

  // Exam filters & state (read-only roster check — backend has no standalone exam attendance table yet)
  const [selectedExamId, setSelectedExamId] = useState("");
  const [examClassId, setExamClassId] = useState("");
  const [examSectionId, setExamSectionId] = useState("");
  const [examStudents, setExamStudents] = useState([]);
  const [examAttendance, setExamAttendance] = useState({});
  const [examSearch, setExamSearch] = useState("");
  const [examLoading, setExamLoading] = useState(false);

  useEffect(() => {
    setMarkType(initialType);
  }, [initialType]);

  // Load initial lookups once
  useEffect(() => {
    let active = true;
    const loadLookups = async () => {
      try {
        const [clsRes, secRes, deptRes, examRes] = await Promise.all([
          axiosInstance.get("/v1/classes").catch(() => null),
          axiosInstance.get("/v1/sections").catch(() => null),
          axiosInstance.get("/v1/departments").catch(() => null),
          axiosInstance.get("/v1/exam-names").catch(() => null),
        ]);
        if (!active) return;
        if (clsRes?.data?.success) {
          const list = clsRes.data.data || [];
          setClasses(list);
          if (list.length > 0 && !selectedClassId) {
            setSelectedClassId(String(list[0].id || list[0]._id));
          }
        }
        if (secRes?.data?.success) setSections(secRes.data.data || []);
        if (deptRes?.data?.success) setDepartments(deptRes.data.data || []);
        if (examRes?.data?.success) setExams(examRes.data.data || []);
      } catch (err) {
        console.error("Error loading attendance lookups:", err);
      }
    };
    loadLookups();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const examClassSections = useMemo(
    () => sections.filter((s) => String(s.class_id?._id || s.class_id) === String(examClassId)),
    [sections, examClassId]
  );

  // Load student roster
  const fetchStudentRoster = useCallback(async () => {
    if (!selectedClassId) {
      setStudents([]);
      return;
    }
    setStuLoading(true);
    try {
      const params = { class_id: selectedClassId, date };
      const res = await axiosInstance.get("/v1/attendance/roster/students", { params });
      if (res.data?.success) {
        const rows = res.data.data || [];
        setStudents(rows);
        setStuHasExisting(Boolean(res.data.hasExisting));
        const statusMap = {};
        const noteMap = {};
        rows.forEach((s) => {
          statusMap[s.id] = s.status || "present";
          if (s.remarks) noteMap[s.id] = s.remarks;
        });
        setStuAttendance(statusMap);
        setStuNotes(noteMap);
        setStuInitialAttendance(statusMap);
        setStuInitialNotes(noteMap);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "শিক্ষার্থী তালিকা লোড করা যায়নি");
    } finally {
      setStuLoading(false);
    }
  }, [selectedClassId, date]);

  useEffect(() => {
    if (markType === "student" && selectedClassId) {
      fetchStudentRoster();
    }
  }, [markType, selectedClassId, date, fetchStudentRoster]);

  // Load staff roster
  const fetchStaffRoster = useCallback(async () => {
    setStaffLoading(true);
    try {
      const params = { date };
      if (selectedDept !== "all") params.department = selectedDept;
      const res = await axiosInstance.get("/v1/attendance/roster/staff", { params });
      if (res.data?.success) {
        const rows = res.data.data || [];
        setStaffList(rows);
        setStaffHasExisting(Boolean(res.data.hasExisting));
        const statusMap = {};
        rows.forEach((st) => {
          statusMap[st.id] = st.status || "present";
        });
        setStaffAttendance(statusMap);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "স্টাফ তালিকা লোড করা যায়নি");
    } finally {
      setStaffLoading(false);
    }
  }, [selectedDept, date]);

  useEffect(() => {
    if (markType === "staff") {
      fetchStaffRoster();
    }
  }, [markType, selectedDept, date, fetchStaffRoster]);

  // Load exam candidates roster
  const fetchExamRoster = async () => {
    if (!examClassId) {
      toast.error("অনুগ্রহ করে ক্লাস নির্বাচন করুন");
      return;
    }
    setExamLoading(true);
    try {
      const params = { class_id: examClassId, date };
      if (examSectionId) params.section_id = examSectionId;
      const res = await axiosInstance.get("/v1/attendance/roster/students", { params });
      if (res.data?.success) {
        const rows = res.data.data || [];
        setExamStudents(rows);
        const map = {};
        rows.forEach((s) => {
          map[s.id] = "present";
        });
        setExamAttendance(map);
      }
    } catch {
      toast.error("পরীক্ষার্থী তালিকা লোড করা যায়নি");
    } finally {
      setExamLoading(false);
    }
  };

  // Save student attendance
  const handleSaveStudents = async () => {
    if (!selectedClassId || students.length === 0) return;
    setStuSaving(true);
    try {
      const records = students.map((s) => ({
        student_id: s.id,
        status: capitalize(stuAttendance[s.id] || "present"),
        remarks: stuAttendance[s.id] === "leave" ? (stuNotes[s.id] || "").trim() : "",
      }));
      const res = await axiosInstance.post("/v1/attendance/student", {
        date,
        class_id: selectedClassId,
        records,
      });

      if (res.data?.success) {
        const smsSummary = res.data.smsSummary;
        if (smsSummary?.sentCount > 0) {
          toast.success(`হাজিরা সেভ হয়েছে ও ${toBnNumber(smsSummary.sentCount)} জন অভিভাবককে SMS পাঠানো হয়েছে!`);
        } else if (smsSummary?.skippedReason === "insufficient_balance") {
          toast.success("হাজিরা সেভ হয়েছে! (অপর্যাপ্ত SMS ব্যালেন্সের কারণে SMS পাঠানো যায়নি)");
        } else {
          toast.success("শিক্ষার্থীদের হাজিরা সফলভাবে সংরক্ষিত হয়েছে!");
        }
        setStuHasExisting(true);
        setStuInitialAttendance({ ...stuAttendance });
        setStuInitialNotes({ ...stuNotes });
        onSaved?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "হাজিরা সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setStuSaving(false);
    }
  };

  // Save staff attendance
  const handleSaveStaff = async () => {
    if (staffList.length === 0) return;
    setStaffSaving(true);
    try {
      const records = staffList.map((st) => ({
        staff_id: st.id,
        status: capitalize(staffAttendance[st.id] || "present"),
      }));
      const res = await axiosInstance.post("/v1/attendance/staff", { date, records });
      if (res.data?.success) {
        toast.success("শিক্ষক / স্টাফদের হাজিরা সফলভাবে সংরক্ষিত হয়েছে!");
        setStaffHasExisting(true);
        onSaved?.();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "স্টাফ হাজিরা সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setStaffSaving(false);
    }
  };

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (st) =>
        (st.name || "").toLowerCase().includes(q) ||
        (st.employee_code || "").toLowerCase().includes(q) ||
        (st.designation_name || "").toLowerCase().includes(q)
    );
  }, [staffList, staffSearch]);

  const filteredExamStudents = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    if (!q) return examStudents;
    return examStudents.filter(
      (s) =>
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.student_code || "").toLowerCase().includes(q) ||
        String(s.roll_number || "").toLowerCase().includes(q)
    );
  }, [examStudents, examSearch]);

  const stuCounts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, leave: 0 };
    students.forEach((s) => {
      const k = stuAttendance[s.id] || "present";
      if (c[k] !== undefined) c[k]++;
    });
    return c;
  }, [students, stuAttendance]);

  const staffCounts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, leave: 0 };
    staffList.forEach((st) => {
      const k = staffAttendance[st.id] || "present";
      if (c[k] !== undefined) c[k]++;
    });
    return c;
  }, [staffList, staffAttendance]);

  const markAllStudents = (status) => {
    const next = {};
    students.forEach((s) => {
      next[s.id] = status;
    });
    setStuAttendance(next);
  };

  const resetStudents = () => {
    setStuAttendance({ ...stuInitialAttendance });
    setStuNotes({ ...stuInitialNotes });
  };

  const markAllStaff = (status) => {
    const next = {};
    staffList.forEach((st) => {
      next[st.id] = status;
    });
    setStaffAttendance(next);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-12px_rgba(15,23,42,0.12)] overflow-hidden">
      {/* Sub-type Switcher */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
          {[
            { id: "student", label: "শিক্ষার্থী", icon: Users },
            { id: "staff", label: "শিক্ষক / স্টাফ", icon: Briefcase },
            { id: "exam", label: "পরীক্ষা", icon: GraduationCap },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMarkType(tab.id)}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${markType === tab.id
                  ? "bg-white text-[#123628] shadow-xs"
                  : "text-slate-500 hover:text-slate-700"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="space-y-1.5">

            <input
              type="date"
              value={date}
              onChange={(e) => onDateChange?.(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 focus:border-[#1C7D5A] focus:bg-white outline-none transition-all"
            />
          </div>
          <div className="space-y-1.5">

            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 focus:border-[#1C7D5A] focus:bg-white outline-none transition-all"
            >
              <option value="">ক্লাস নির্বাচন করুন</option>
              {classes.map((c) => (
                <option key={c.id || c._id} value={c.id || c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSaveStudents}
            disabled={stuSaving}
            className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-60 cursor-pointer"
          >
            {stuSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {stuSaving ? "সংরক্ষণ হচ্ছে..." : "হাজিরা সেভ করুন"}
          </button>
        </div>
      </div>

      {/* ================= STUDENT MARKING ================= */}
      {markType === "student" && (
        <div className="p-5 space-y-5">


          {/* Summary & Action Bar */}
          {students.length > 0 && (
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">উপস্থিত: {toBnNumber(stuCounts.present)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700">অনুপস্থিত: {toBnNumber(stuCounts.absent)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700">দেরিতে: {toBnNumber(stuCounts.late)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">ছুটি: {toBnNumber(stuCounts.leave)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => markAllStudents("present")}
                  className="px-3.5 py-2 rounded-[8px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  সবাইকে উপস্থিত
                </button>
                <button
                  type="button"
                  onClick={() => markAllStudents("absent")}
                  className="px-3.5 py-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  সবাইকে অনুপস্থিত
                </button>
                <button
                  type="button"
                  onClick={resetStudents}
                  className="px-3.5 py-2 rounded-[8px] bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  রিসেট
                </button>
              </div>
            </div>
          )}

          {/* Table */}
          {stuLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
              <p className="text-xs font-bold">শিক্ষার্থী তালিকা লোড হচ্ছে...</p>
            </div>
          ) : students.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[680px]">
                <thead className="bg-[#f4f8f6] text-slate-600">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-extrabold w-20">রোল</th>
                    <th className="px-5 py-3 text-left text-xs font-extrabold">শিক্ষার্থীর নাম</th>
                    <th className="px-5 py-3 text-left text-xs font-extrabold">ID</th>
                    <th className="px-5 py-3 text-center text-xs font-extrabold w-[340px]">হাজিরার অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 text-sm font-bold text-slate-600">
                        {s.roll_number ? toBnNumber(s.roll_number) : "—"}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {s.photo ? (
                            <img src={s.photo} alt={s.full_name} className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                          ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(s.id)}`}>
                              {getStudentInitials(s.full_name)}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-800">{s.full_name}</p>
                            {s.section_name && <p className="text-[11px] font-medium text-slate-400">{s.section_name}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs font-bold text-slate-500">{s.student_code}</td>
                      <td className="px-5 py-3">
                        <div className="flex flex-col items-center gap-2">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {STATUS_OPTIONS.map((opt) => (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => {
                                  setStuAttendance((prev) => ({ ...prev, [s.id]: opt.key }));
                                  if (opt.key === "leave") {
                                    requestAnimationFrame(() => noteInputRefs.current[s.id]?.focus());
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer ${(stuAttendance[s.id] || "present") === opt.key ? opt.active : opt.idle
                                  }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          {stuAttendance[s.id] === "leave" && (
                            <div className="w-full max-w-[290px] space-y-1">
                              <div className="relative">
                                <FileText className="w-3.5 h-3.5 text-blue-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  ref={(el) => {
                                    if (el) noteInputRefs.current[s.id] = el;
                                    else delete noteInputRefs.current[s.id];
                                  }}
                                  type="text"
                                  maxLength={200}
                                  value={stuNotes[s.id] || ""}
                                  onChange={(e) => setStuNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                                  placeholder="ছুটির কারণ লিখুন (ঐচ্ছিক)..."
                                  className="w-full pl-8 pr-7 py-1.5 text-xs font-semibold bg-blue-50/60 border border-blue-200 rounded-lg outline-none focus:border-blue-500 focus:bg-white"
                                />
                                {stuNotes[s.id] && (
                                  <button
                                    type="button"
                                    onClick={() => setStuNotes((prev) => ({ ...prev, [s.id]: "" }))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-400 hover:text-blue-600 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              {!stuNotes[s.id] && (
                                <div className="flex flex-wrap justify-center gap-1">
                                  {LEAVE_REASONS.map((reason) => (
                                    <button
                                      key={reason}
                                      type="button"
                                      onClick={() => setStuNotes((prev) => ({ ...prev, [s.id]: reason }))}
                                      className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 cursor-pointer"
                                    >
                                      + {reason}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-16 text-center text-sm font-semibold text-slate-400">
              {selectedClassId ? "এই ক্লাসে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি" : "শুরু করতে একটি ক্লাস নির্বাচন করুন"}
            </div>
          )}
        </div>
      )}

      {/* ================= STAFF MARKING ================= */}
      {markType === "staff" && (
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">বিভাগ</label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 focus:border-[#1C7D5A] focus:bg-white outline-none"
              >
                <option value="all">সব বিভাগ</option>
                {departments.map((d) => (
                  <option key={d.id || d._id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">তারিখ</label>
              <input
                type="date"
                value={date}
                onChange={(e) => onDateChange?.(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 focus:border-[#1C7D5A] focus:bg-white outline-none"
              />
            </div>
            <div className="space-y-1.5 flex flex-col justify-end">
              <button
                type="button"
                onClick={fetchStaffRoster}
                disabled={staffLoading}
                className="w-full px-4 py-2.5 rounded-xl bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {staffLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                তালিকা রিফ্রেশ
              </button>
            </div>
          </div>

          {staffList.length > 0 && (
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-60">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="নাম, পদবী বা ID খুঁজুন..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">উপস্থিত: {toBnNumber(staffCounts.present)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700">অনুপস্থিত: {toBnNumber(staffCounts.absent)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700">দেরিতে: {toBnNumber(staffCounts.late)}</span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">ছুটি: {toBnNumber(staffCounts.leave)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => markAllStaff("present")}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  সবাইকে উপস্থিত
                </button>
                <button
                  type="button"
                  onClick={handleSaveStaff}
                  disabled={staffSaving}
                  className="px-5 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {staffSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  {staffSaving ? "সংরক্ষণ হচ্ছে..." : "হাজিরা সেভ করুন"}
                </button>
              </div>
            </div>
          )}

          {staffLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
              <p className="text-xs font-bold">স্টাফ তালিকা লোড হচ্ছে...</p>
            </div>
          ) : filteredStaff.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[640px]">
                <thead className="bg-[#f4f8f6] text-slate-600">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-extrabold w-28">ID</th>
                    <th className="px-5 py-3 text-left text-xs font-extrabold">নাম ও পদবী</th>
                    <th className="px-5 py-3 text-center text-xs font-extrabold w-[340px]">হাজিরার অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 text-xs font-bold text-slate-500">{st.employee_code}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {st.photo ? (
                            <img src={st.photo} alt={st.name} className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                          ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(st.id)}`}>
                              {getStudentInitials(st.name)}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-800">{st.name}</p>
                            <p className="text-[11px] font-medium text-slate-400">
                              {st.designation_name || st.role}
                              {st.department ? ` • ${st.department}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {STATUS_OPTIONS.map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setStaffAttendance((prev) => ({ ...prev, [st.id]: opt.key }))}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer ${(staffAttendance[st.id] || "present") === opt.key ? opt.active : opt.idle
                                }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-16 text-center text-sm font-semibold text-slate-400">কোনো সক্রিয় শিক্ষক / স্টাফ পাওয়া যায়নি</div>
          )}
        </div>
      )}

      {/* ================= EXAM ATTENDANCE ================= */}
      {markType === "exam" && (
        <div className="p-5 space-y-5">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200/70 text-xs font-semibold text-amber-800">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              পরীক্ষার হলের আলাদা হাজিরা সংরক্ষণের ব্যাকএন্ড API এখনো সংযুক্ত নয়। পরীক্ষার উপস্থিতি নম্বর এন্ট্রি (Mark Entries) মডিউলে সংরক্ষিত হয়। আপাতত এখান থেকে পরীক্ষার্থী তালিকা যাচাই করতে পারবেন।
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">পরীক্ষা</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A]"
              >
                <option value="">পরীক্ষা নির্বাচন করুন</option>
                {exams.map((ex) => (
                  <option key={ex.id || ex._id} value={ex.id || ex._id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">ক্লাস</label>
              <select
                value={examClassId}
                onChange={(e) => {
                  setExamClassId(e.target.value);
                  setExamSectionId("");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A]"
              >
                <option value="">ক্লাস নির্বাচন করুন</option>
                {classes.map((c) => (
                  <option key={c.id || c._id} value={c.id || c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">সেকশন (ঐচ্ছিক)</label>
              <select
                value={examSectionId}
                onChange={(e) => setExamSectionId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A]"
              >
                <option value="">সব সেকশন</option>
                {examClassSections.map((s) => (
                  <option key={s.id || s._id} value={s.id || s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 flex flex-col justify-end">
              <button
                type="button"
                onClick={fetchExamRoster}
                disabled={examLoading}
                className="w-full px-4 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {examLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                তালিকা দেখুন
              </button>
            </div>
          </div>

          {filteredExamStudents.length > 0 && (
            <div className="space-y-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  placeholder="পরীক্ষার্থী খুঁজুন..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A]"
                />
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full min-w-[560px]">
                  <thead className="bg-[#f4f8f6] text-slate-600">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-extrabold w-20">রোল</th>
                      <th className="px-5 py-3 text-left text-xs font-extrabold">পরীক্ষার্থীর নাম</th>
                      <th className="px-5 py-3 text-left text-xs font-extrabold">ID</th>
                      <th className="px-5 py-3 text-center text-xs font-extrabold w-52">চেক-লিস্ট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExamStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 text-sm font-bold text-slate-600">{s.roll_number ? toBnNumber(s.roll_number) : "—"}</td>
                        <td className="px-5 py-3 text-sm font-bold text-slate-800">{s.full_name}</td>
                        <td className="px-5 py-3 text-xs font-bold text-slate-500">{s.student_code}</td>
                        <td className="px-5 py-3">
                          <div className="flex justify-center gap-1.5">
                            {STATUS_OPTIONS.slice(0, 2).map((opt) => (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => setExamAttendance((prev) => ({ ...prev, [s.id]: opt.key }))}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer ${(examAttendance[s.id] || "present") === opt.key ? opt.active : opt.idle
                                  }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ManualAttendancePanel;
