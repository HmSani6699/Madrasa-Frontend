import { useState, useEffect, useMemo, useCallback } from "react";
import {
  UserCheck,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileCheck,
  Calendar,
  Users,
  Save,
  RotateCcw,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import { TeacherHero } from "../../components/Teacher/TeacherUI";

const STATUS_OPTIONS = [
  {
    key: "present",
    label: "উপস্থিত",
    icon: CheckCircle2,
    activeCls: "bg-emerald-600 text-white border-emerald-600",
    idleCls: "bg-background text-fg-muted border-border hover:border-emerald-400 hover:text-emerald-600",
  },
  {
    key: "absent",
    label: "অনুপস্থিত",
    icon: XCircle,
    activeCls: "bg-rose-600 text-white border-rose-600",
    idleCls: "bg-background text-fg-muted border-border hover:border-rose-400 hover:text-rose-600",
  },
  {
    key: "late",
    label: "বিলম্বিত",
    icon: Clock,
    activeCls: "bg-amber-500 text-white border-amber-500",
    idleCls: "bg-background text-fg-muted border-border hover:border-amber-400 hover:text-amber-600",
  },
  {
    key: "leave",
    label: "ছুটি",
    icon: FileCheck,
    activeCls: "bg-blue-600 text-white border-blue-600",
    idleCls: "bg-background text-fg-muted border-border hover:border-blue-400 hover:text-blue-600",
  },
];

const MarkAttendance = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);

  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [smsEnabled, setSmsEnabled] = useState(false);
  const [sendAutoSms, setSendAutoSms] = useState(true);

  const filteredSections = useMemo(() => {
    if (!selectedClassId) return [];
    return sections.filter((s) => String(s.class_id || "") === String(selectedClassId));
  }, [sections, selectedClassId]);

  const fetchSheet = useCallback(
    async (overrides = {}) => {
      try {
        setLoading(true);
        const res = await teacherService.getAttendanceSheet({
          date: overrides.date ?? selectedDate,
          class_id: overrides.class_id ?? (selectedClassId || undefined),
          section_id:
            overrides.section_id !== undefined
              ? overrides.section_id || undefined
              : selectedSectionId || undefined,
        });
        if (res?.success && res.data) {
          const d = res.data;
          setClasses(d.classes || []);
          setSections(d.sections || []);
          setSmsEnabled(Boolean(d.smsEnabled));
          if (d.selectedClassId && String(d.selectedClassId) !== String(selectedClassId)) {
            setSelectedClassId(String(d.selectedClassId));
          }
          const nextSec = d.selectedSectionId ? String(d.selectedSectionId) : "";
          if (nextSec !== String(selectedSectionId)) {
            setSelectedSectionId(nextSec);
          }
          const list = d.students || [];
          setStudents(list);
          const nextAtt = {};
          list.forEach((s) => {
            nextAtt[s.id] = s.status || "present";
          });
          setAttendance(nextAtt);
        }
      } catch (err) {
        console.error("Failed to fetch attendance sheet:", err);
        toast.error("হাজিরা শিট লোড করতে সমস্যা হয়েছে");
      } finally {
        setLoading(false);
      }
    },
    [selectedClassId, selectedSectionId, selectedDate]
  );

  useEffect(() => {
    fetchSheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClassChange = (nextClassId) => {
    setSelectedClassId(nextClassId);
    setSelectedSectionId("");
    fetchSheet({ class_id: nextClassId, section_id: "" });
  };

  const handleSectionChange = (nextSectionId) => {
    setSelectedSectionId(nextSectionId);
    fetchSheet({ section_id: nextSectionId });
  };

  const handleDateChange = (nextDate) => {
    setSelectedDate(nextDate);
    fetchSheet({ date: nextDate });
  };

  const handleStatusChange = (studentId, status) => {
    setAttendance((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleBatchMark = (status) => {
    const next = {};
    students.forEach((s) => {
      next[s.id] = status;
    });
    setAttendance(next);
  };

  const handleSubmit = async () => {
    if (!selectedClassId || students.length === 0) return;
    try {
      setSubmitting(true);
      const records = students.map((s) => ({
        student_id: s.id,
        status: attendance[s.id] || "present",
      }));

      const payload = {
        class_id: selectedClassId,
        date: selectedDate,
        records,
        sendSms: smsEnabled ? sendAutoSms : false,
      };
      if (selectedSectionId) payload.section_id = selectedSectionId;

      const res = await teacherService.saveAttendance(payload);
      if (res?.smsSummary?.sentCount > 0) {
        toast.success(`হাজিরা সংরক্ষণ ও ${res.smsSummary.sentCount} জন অভিভাবককে SMS পাঠানো হয়েছে`);
      } else if (res?.smsSummary?.skippedReason === "insufficient_balance") {
        toast("হাজিরা সংরক্ষণ হয়েছে (অপর্যাপ্ত SMS ব্যালেন্সের কারণে SMS যায়নি)", { icon: "⚠️" });
      } else {
        toast.success("দৈনিক উপস্থিতি সফলভাবে সংরক্ষণ করা হয়েছে");
      }
      fetchSheet();
    } catch (err) {
      toast.error(err?.response?.data?.message || "উপস্থিতি সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase();
    return students.filter((s) => {
      const name = String(s.name || "");
      const roll = String(s.roll || "");
      const code = String(s.student_code || "");
      return (
        name.toLowerCase().includes(q) ||
        roll.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery]);

  const counts = useMemo(() => {
    const vals = Object.values(attendance);
    return {
      present: vals.filter((v) => v === "present").length,
      absent: vals.filter((v) => v === "absent").length,
      late: vals.filter((v) => v === "late").length,
      leave: vals.filter((v) => v === "leave").length,
    };
  }, [attendance]);

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • উপস্থিতি"
        title="দৈনিক শিক্ষার্থী উপস্থিতি"
        subtitle="শ্রেণি, শাখা ও তারিখ নির্বাচন করে হাজিরা গ্রহণ ও সংরক্ষণ করুন"
        icon={UserCheck}
        actions={
          <>
            {smsEnabled && (
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-[8px] bg-white/12 border border-white/20 text-xs font-bold text-white backdrop-blur-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendAutoSms}
                  onChange={(e) => setSendAutoSms(e.target.checked)}
                  className="accent-[#F2B83B] w-3.5 h-3.5"
                />
                <MessageSquare className="w-3.5 h-3.5 text-[#F2B83B]" />
                অটো SMS
              </label>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || students.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              হাজিরা সংরক্ষণ করুন
            </button>
          </>
        }
      />

      {/* Filters & Controls */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-fg-muted flex items-center gap-1.5 mb-1.5">
              <Users className="w-3.5 h-3.5 text-[#1C7D5A]" /> শ্রেণি (Class)
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-sm font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
            >
              {classes.length === 0 && <option value="">কোনো শ্রেণি নেই</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted flex items-center gap-1.5 mb-1.5">
              শাখা (Section)
            </label>
            <select
              value={selectedSectionId}
              onChange={(e) => handleSectionChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-sm font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
            >
              {filteredSections.length === 0 ? (
                <option value="">সকল শাখা</option>
              ) : (
                filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted flex items-center gap-1.5 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" /> তারিখ
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-sm font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম বা রোল দিয়ে শিক্ষার্থী খুঁজুন..."
              className="w-full pl-10 pr-4 py-2 rounded-[8px] border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBatchMark("present")}
              className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              সবাই উপস্থিত
            </button>
            <button
              type="button"
              onClick={() => handleBatchMark("absent")}
              className="px-3.5 py-2 rounded-[8px] bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-600 text-rose-600 hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              সবাই অনুপস্থিত
            </button>
            <button
              type="button"
              onClick={() => fetchSheet()}
              className="p-2 rounded-[8px] border border-border bg-background hover:border-[#1C7D5A] text-fg-muted hover:text-[#1C7D5A] transition-colors cursor-pointer"
              title="রিসেট করুন"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-[8px] p-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-fg-muted">উপস্থিত</span>
          <span className="text-lg font-bold text-emerald-600">{counts.present}</span>
        </div>
        <div className="bg-surface border border-border rounded-[8px] p-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-fg-muted">অনুপস্থিত</span>
          <span className="text-lg font-bold text-rose-600">{counts.absent}</span>
        </div>
        <div className="bg-surface border border-border rounded-[8px] p-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-fg-muted">বিলম্বিত</span>
          <span className="text-lg font-bold text-amber-600">{counts.late}</span>
        </div>
        <div className="bg-surface border border-border rounded-[8px] p-3.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-fg-muted">ছুটি</span>
          <span className="text-lg font-bold text-blue-600">{counts.leave}</span>
        </div>
      </div>

      {/* Students Attendance List */}
      {loading ? (
        <div className="bg-surface border border-border rounded-2xl py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>শিক্ষার্থীর তালিকা লোড হচ্ছে...</span>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-14 text-center text-xs text-fg-muted">
          নির্বাচিত শ্রেণি ও শাখায় কোনো শিক্ষার্থী পাওয়া যায়নি।
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredStudents.map((student) => {
            const fullName = student.name || "শিক্ষার্থী";
            const roll = student.roll || "—";
            const currentStatus = attendance[student.id] || "present";

            return (
              <div
                key={student.id}
                className="bg-surface border border-border rounded-2xl p-4 shadow-xs space-y-3.5"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                    {student.photo ? (
                      <img src={student.photo} alt={fullName} className="w-full h-full object-cover" />
                    ) : (
                      fullName.charAt(0)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-fg-main truncate">{fullName}</h4>
                    <p className="text-[11px] text-fg-muted">
                      রোল: {roll}
                      {student.student_code ? ` • আইডি: ${student.student_code}` : ""}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {STATUS_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = currentStatus === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleStatusChange(student.id, opt.key)}
                        className={`py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${active ? opt.activeCls : opt.idleCls
                          }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MarkAttendance;
