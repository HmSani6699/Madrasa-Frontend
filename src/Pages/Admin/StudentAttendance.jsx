import { useState, useEffect, useRef } from "react";
import {
  Search,
  Filter,
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Upload,
  RefreshCw,
  Fingerprint,
  ChevronLeft,
  ChevronRight,
  Save,
  Info,
  MessageSquare,
  ArrowLeft,
  X
} from "lucide-react";
import axiosInstance from "../../api/axiosInstance";
import portalService from "../../services/portalService";
import { toast } from "react-hot-toast";

const StudentAttendance = () => {
  const [attendanceMode, setAttendanceMode] = useState("manual"); // "manual" or "biometric"
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState("");

  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [attendanceData, setAttendanceData] = useState({});
  const [leaveNotes, setLeaveNotes] = useState({});
  const noteInputRefs = useRef({});
  const [smsSettings, setSmsSettings] = useState(null);
  const [smsBalance, setSmsBalance] = useState(0);
  const [sendAutoSms, setSendAutoSms] = useState(true);

  // Fetch Classes, Sections, and SMS settings on mount
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [classesRes, sectionsRes, smsRes] = await Promise.all([
          axiosInstance.get("/v1/classes"),
          axiosInstance.get("/v1/sections"),
          portalService.getSmsSettings().catch(() => null),
        ]);
        if (classesRes.data.success) setClasses(classesRes.data.data);
        if (sectionsRes.data.success) setSections(sectionsRes.data.data);
        if (smsRes?.success && smsRes?.data?.settings) {
          setSmsSettings(smsRes.data.settings);
          setSmsBalance(Number(smsRes.data.balance || 0));
        }
      } catch (err) {
        console.error("Error fetching initial data:", err);
      }
    };
    fetchInitialData();
  }, []);

  const fetchData = async () => {
    if (!selectedClassId || !selectedSectionId || !selectedDate) {
      toast.error("Please select class, category, and date first.");
      return;
    }

    setLoading(true);
    try {
      // 1. Fetch Students
      const studentsRes = await axiosInstance.get("/v1/students", {
        params: {
          class_id: selectedClassId,
          section_id: selectedSectionId,
          limit: 1000
        }
      });

      // 2. Fetch Existing Attendance
      const attendanceRes = await axiosInstance.get("/v1/attendance/report", {
        params: {
          date: selectedDate,
          class_id: selectedClassId,
          section_id: selectedSectionId,
          type: "student"
        }
      });

      if (studentsRes.data.success) {
        const studentList = studentsRes.data.data;
        setStudents(studentList);

        // Default: Mark everyone present if no record exists
        let newAttendanceData = {};
        let newLeaveNotes = {};

        // If attendance exists, map it
        if (attendanceRes.data.success && attendanceRes.data.data.length > 0) {
          const records = attendanceRes.data.data;
          // Create a lookup
          const statusMap = {};
          const notesMap = {};
          records.forEach(r => {
            const sid = r.student_id?._id || r.student_id;
            if (sid) {
              statusMap[sid] = (r.status || "present").toLowerCase();
              if (r.remarks) notesMap[sid] = r.remarks;
            }
          });

          studentList.forEach(s => {
            newAttendanceData[s._id] = statusMap[s._id] || "present"; // Default to present if student exists but no record (maybe new student)
            if (notesMap[s._id]) newLeaveNotes[s._id] = notesMap[s._id];
          });

        } else {
          studentList.forEach(s => {
            newAttendanceData[s._id] = "present";
          });
        }
        setAttendanceData(newAttendanceData);
        setLeaveNotes(newLeaveNotes);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("Failed to fetch data");
    } finally {
      setLoading(false);
    }
  };

  const stats = {
    total: students.length,
    present: Object.values(attendanceData).filter(v => v === "present").length,
    absent: Object.values(attendanceData).filter(v => v === "absent").length,
    late: Object.values(attendanceData).filter(v => v === "late").length,
    leave: Object.values(attendanceData).filter(v => v === "leave").length,
  };

  const handleStatusChange = (studentId, status) => {
    setAttendanceData(prev => ({ ...prev, [studentId]: status }));
    if (status === "leave") {
      requestAnimationFrame(() => {
        noteInputRefs.current[studentId]?.focus();
      });
    }
  };

  const handleLeaveNoteChange = (studentId, note) => {
    setLeaveNotes(prev => ({ ...prev, [studentId]: note }));
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const formattedData = Object.entries(attendanceData).map(([student_id, status]) => ({
        student_id,
        status: status.charAt(0).toUpperCase() + status.slice(1), // Backend expects "Present", "Absent", etc.
        remarks: status === "leave" ? (leaveNotes[student_id] || "").trim() : ""
      }));

      const response = await axiosInstance.post("/v1/attendance/student", {
        date: selectedDate,
        class_id: selectedClassId,
        section_id: selectedSectionId,
        records: formattedData,
        sendSms: smsSettings?.attendance ? sendAutoSms : false,
      });

      if (response.data.success) {
        const smsSummary = response.data.smsSummary;
        if (smsSummary?.sentCount > 0) {
          toast.success(`হাজিরা সেভ হয়েছে এবং ${smsSummary.sentCount} জন অভিভাবককে SMS পাঠানো হয়েছে!`);
          if (typeof smsSummary.remainingBalance === "number") {
            setSmsBalance(smsSummary.remainingBalance);
          }
        } else if (smsSummary?.skippedReason === "insufficient_balance") {
          toast.success("হাজিরা সেভ হয়েছে! (অপর্যাপ্ত SMS ব্যালেন্সের কারণে SMS পাঠানো যায়নি)");
        } else {
          toast.success("Attendance saved successfully!");
        }
        fetchData(); // Refetch to ensure sync
      }
    } catch (err) {
      console.error("Error saving attendance:", err);
      toast.error("Failed to save attendance");
    } finally {
      setLoading(false);
    }
  };

  const markAllAs = (status) => {
    const newData = { ...attendanceData };
    students.forEach(s => newData[s._id] = status);
    setAttendanceData(newData);
  };

  const filteredStudents = students.filter(s => {
    const fullName = `${s.firstName || ''} ${s.lastName || ''}`.trim().toLowerCase();
    const sId = s.student_id || s.studentId || '';
    const searchLower = searchTerm.toLowerCase();
    return fullName.includes(searchLower) || sId.toLowerCase().includes(searchLower);
  });

  return (
    <div className=" animate-in fade-in duration-500 ">
      {/* Header Section */}
      <div className=" rounded-lg  mb-4 flex flex-col md:flex-row justify-between items-center gap-6 ">
        <div>

          <button
            type="button"
            className="flex items-center gap-2 text-[18px] font-semibold"
          >
            <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
            <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
              ছাত্র / ছাত্রী হাজিরা
            </h1>
          </button>

        </div>

        <div className="flex bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto">
          <button
            onClick={() => setAttendanceMode("manual")}
            className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-sm font-black transition-all flex items-center justify-center gap-2 ${attendanceMode === "manual"
              ? "bg-white text-slate-800 shadow-md"
              : "text-slate-500 hover:text-slate-700 hover:bg-white/50"
              }`}
          >
            <FileText className="w-4 h-4" />
            Manual Mode
          </button>
          <button
            onClick={() => setAttendanceMode("biometric")}
            className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-sm font-black transition-all flex items-center justify-center gap-2 ${attendanceMode === "biometric"
              ? "bg-white text-slate-800 shadow-md"
              : "text-slate-500 hover:text-slate-700 hover:bg-white/50"
              }`}
          >
            <Fingerprint className="w-4 h-4" />
            Biometric Mode
          </button>
        </div>
      </div>


      {/* Control & Stats Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Filters */}
        <div className="lg:col-span-8 bg-white rounded-lg  p-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 uppercase flex items-center gap-2">
                Class
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full bg-[#1C7D5A18] border-none rounded-lg px-4 py-2 text-sm font-bold focus:ring-1 focus:ring-[#1C7D5A] outline-none transition-all"
              >
                <option value="">Select class</option>
                {classes.map(c => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 uppercase flex items-center gap-2">
                Section
              </label>
              <select
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="w-full bg-[#1C7D5A18] border-none rounded-lg px-4 py-2 text-sm font-bold focus:ring-1 focus:ring-[#1C7D5A] outline-none transition-all"
              >
                <option value="">Select Section</option>
                {sections.filter(s => {
                  const cls = classes.find(c => c._id === selectedClassId);
                  return (s.class_id?._id || s.class_id) === selectedClassId || (cls && cls.section_id === s._id);
                }).map(s => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 uppercase flex items-center gap-2">
                Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full bg-[#1C7D5A18] border-none rounded-lg px-4 py-2.5 text-sm font-bold focus:ring-1 focus:ring-[#1C7D5A] outline-none transition-all"
              />
            </div>
            <div className="space-y-2 sm:col-span-3 flex justify-end">
              <button
                onClick={fetchData}
                disabled={loading}
                className="px-8 py-2.5 cursor-pointer bg-[#1C7D5A] text-white font-black rounded-lg shadow-lg shadow-slate-200 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
              >
                {loading ? "Loading..." : "Filter"}
              </button>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="lg:col-span-4 bg-white rounded-lg  p-6 shadow-sm flex items-center justify-around">
          <div className="text-center">
            <p className="text-2xl font-black text-slate-800">{stats.present}</p>
            <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Present</p>
          </div>
          <div className="w-px h-10 bg-slate-100" />
          <div className="text-center">
            <p className="text-2xl font-black text-slate-800">{stats.absent}</p>
            <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Absent</p>
          </div>
          <div className="w-px h-10 bg-slate-100" />
          <div className="text-center">
            <p className="text-2xl font-black text-slate-800">{stats.late}</p>
            <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Late</p>
          </div>
          <div className="w-px h-10 bg-slate-100" />
          <div className="text-center">
            <p className="text-2xl font-black text-slate-800">{stats.leave}</p>
            <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Leave</p>
          </div>
        </div>
      </div>

      {attendanceMode === "manual" ? (
        <div className=" overflow-hidden relative lg:mt-6.25">



          {
            filteredStudents.length > 0 ? (


              <div>
                {/* Action Bar */}
                <div className=" py-4 flex flex-col md:flex-row justify-between items-center gap-4 border-b-2 border-slate-100">
                  <div className="relative w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      placeholder="Search students..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-[#1C7D5A18] border-none rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-[#1C7D5A] transition-all"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    {smsSettings && (
                      smsSettings.attendance ? (
                        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={sendAutoSms}
                            onChange={(e) => setSendAutoSms(e.target.checked)}
                            className="accent-[#1C7D5A] w-3.5 h-3.5"
                          />
                          <MessageSquare className="w-3.5 h-3.5 text-[#1C7D5A]" />
                          <span>
                            Auto SMS ({smsSettings.attendanceTrigger === "all" ? "সব" : smsSettings.attendanceTrigger === "absent_late" ? "Absent+Late" : "শুধু Absent"}) • ৳{smsBalance.toFixed(0)}
                          </span>
                        </label>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-500">
                          <MessageSquare className="w-3.5 h-3.5" />
                          Auto SMS: OFF
                        </span>
                      )
                    )}
                    <button
                      onClick={() => markAllAs("present")}
                      className="flex-1 md:flex-none px-4 py-2 text-xs font-black bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-colors border border-emerald-200"
                    >
                      Mark All Present
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={loading}
                      className="flex-1 md:flex-none px-6 py-2 text-xs font-black bg-[#1C7D5A] text-white rounded-[4px] shadow-lg shadow-slate-200 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {loading ? "Saving..." : "Save Attendance"}
                    </button>
                  </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto rounded-t-lg bg-white">
                  <table className="w-full">
                    <thead className="bg-[#1C7D5A18]">
                      <tr>
                        <th className="px-10 py-3.5 text-left text-[12px] font-black">Role</th>
                        <th className="px-10 py-3.5 text-left text-[12px] font-black">Student Name</th>
                        <th className="px-10 py-3.5 text-left text-[12px] font-black">Student ID</th>
                        <th className="px-10 py-3.5 text-center text-[12px] font-black min-w-[290px]">Attendance Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-100">
                      {filteredStudents.map((student) => (
                        <tr key={student._id} className="group hover:bg-amber-50/10 transition-all duration-300">
                          <td className="px-10 py-3.5">
                            <span className="text-sm font-bold text-slate-500">{student.roll_number || student.rollNo}</span>
                          </td>
                          <td className="px-10 py-3.5">
                            <div className="flex items-center gap-3">
                              <img src={student.photo || `https://api.dicebear.com/7.x/avataaars/svg?seed=${student._id}`} className="w-8 h-8 rounded-full bg-slate-100 p-0.5" />
                              <span className="text-sm font-bold text-slate-500">{student.firstName} {student.lastName || ''}</span>
                            </div>
                          </td>
                          <td className="px-10 py-3.5 text-sm font-bold text-slate-500">{student.student_id || student.studentId}</td>
                          <td className="px-10 py-3.5">
                            <div className="flex flex-col items-center gap-2">
                              <div className="flex justify-center gap-1.5">
                                {[
                                  { key: 'present', label: 'Present', color: 'bg-emerald-500', bg: 'bg-emerald-50' },
                                  { key: 'absent', label: 'Absent', color: 'bg-rose-500', bg: 'bg-rose-50' },
                                  { key: 'late', label: 'Late', color: 'bg-amber-500', bg: 'bg-amber-50' },
                                  { key: 'leave', label: 'Leave', color: 'bg-blue-500', bg: 'bg-blue-50' },
                                ].map(status => (
                                  <button
                                    key={status.key}
                                    type="button"
                                    onClick={() => handleStatusChange(student._id, status.key)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-black border-2 transition-all flex items-center justify-center ${attendanceData[student._id] === status.key
                                      ? `${status.color} border-transparent text-white shadow-lg`
                                      : `border-slate-100 text-slate-400 ${status.bg} hover:border-slate-300`
                                      }`}
                                  >
                                    {status.label}
                                  </button>
                                ))}
                              </div>

                              {attendanceData[student._id] === 'leave' && (
                                <div className="w-full max-w-[280px] space-y-1.5">
                                  <div className="relative flex items-center">
                                    <FileText className="w-3.5 h-3.5 text-blue-500 absolute left-2.5 pointer-events-none" />
                                    <input
                                      ref={(el) => {
                                        if (el) noteInputRefs.current[student._id] = el;
                                        else delete noteInputRefs.current[student._id];
                                      }}
                                      type="text"
                                      maxLength={200}
                                      value={leaveNotes[student._id] || ""}
                                      onChange={(e) => handleLeaveNoteChange(student._id, e.target.value)}
                                      placeholder="ছুটির কারণ / নোট লিখুন (ঐচ্ছিক)..."
                                      className="w-full pl-8 pr-7 py-1.5 text-xs font-semibold text-slate-700 bg-blue-50/70 border border-blue-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all placeholder:text-blue-400"
                                    />
                                    {leaveNotes[student._id] && (
                                      <button
                                        type="button"
                                        onClick={() => handleLeaveNoteChange(student._id, "")}
                                        className="absolute right-2 text-blue-400 hover:text-blue-600"
                                        title="নোট মুছুন"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>

                                  {!leaveNotes[student._id] && (
                                    <div className="flex flex-wrap justify-center gap-1">
                                      {["অসুস্থতা", "পারিবারিক", "জরুরি কাজ"].map((reason) => (
                                        <button
                                          key={reason}
                                          type="button"
                                          onClick={() => {
                                            handleLeaveNoteChange(student._id, reason);
                                            noteInputRefs.current[student._id]?.focus();
                                          }}
                                          className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 transition-colors"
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

              </div>
            ) : <div className="h-50 w-full flex items-center justify-center"><p> Please charge student in class</p></div>
          }
          {/* Table */}

        </div>
      ) : (
        /* Biometric View */
        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-8 text-center space-y-8 min-h-100 flex flex-col items-center justify-center">
          <div className="w-24 h-24 bg-[#1C7D5A18] rounded-full flex items-center justify-center animate-pulse">
            <Fingerprint className="w-12 h-12 text-[#1C7D5A]" />
          </div>

          <div className="max-w-md space-y-4">
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">Biometric Machine Sync</h2>
            <p className="text-slate-500 font-bold leading-relaxed">
              Integrate with your fingerprint or face recognition machine. Import attendance logs directly from the terminal or cloud sync.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 w-full max-w-lg">
            <button className="flex-1 px-8 py-4 bg-slate-100 text-slate-700 font-black rounded-2xl flex items-center justify-center gap-3 hover:bg-slate-200 transition-all">
              <Upload className="w-5 h-5 text-slate-500" />
              Upload CSV/Excel
            </button>
            <button className="flex-1 px-8 py-4 bg-[#1C7D5A] text-white font-black rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-slate-200 hover:scale-[1.02] active:scale-95 transition-all">
              <RefreshCw className="w-5 h-5" />
              Sync Now
            </button>
          </div>

          <div className="pt-8 border-t-2 border-slate-100 w-full flex items-center justify-center gap-8">
            <div className="flex items-center gap-2 text-xs font-black text-slate-400 uppercase">
              <div className="w-2 h-2 rounded-full bg-emerald-500" /> Machine Status: Connected
            </div>
            <div className="flex items-center gap-2 text-xs font-black text-slate-400 uppercase underline cursor-pointer hover:text-slate-600">
              <Info className="w-4 h-4" /> View Connection Logs
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentAttendance;
