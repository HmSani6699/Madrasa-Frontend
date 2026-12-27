import { useState, useEffect, useCallback, useMemo } from "react";
import {
  FileText,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  User,
  Users,
  Plus,
  Trash2,
  Send,
  X,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import { toBnNumber } from "../../utils/admissionHelpers";
import {
  TeacherHero,
  TeacherSegmentedTabs,
  TeacherKpiCard,
} from "../../components/Teacher/TeacherUI";

const LEAVE_TYPE_BN = {
  Sick: "অসুস্থতা",
  Family: "পারিবারিক",
  Personal: "ব্যক্তিগত",
  Emergency: "জরুরি",
  Casual: "নৈমিত্তিক",
  Other: "অন্যান্য",
};

const STATUS_BADGE = {
  Pending: {
    label: "অপেক্ষমাণ",
    cls: "bg-amber-50/80 text-amber-700 border-amber-200/70",
    icon: Clock,
  },
  Approved: {
    label: "অনুমোদিত",
    cls: "bg-emerald-50/80 text-emerald-700 border-emerald-200/70",
    icon: CheckCircle2,
  },
  Rejected: {
    label: "প্রত্যাখ্যাত",
    cls: "bg-rose-50/80 text-rose-700 border-rose-200/70",
    icon: XCircle,
  },
  Cancelled: {
    label: "বাতিল",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
    icon: XCircle,
  },
};

const EMPTY_MY_LEAVE = {
  leave_type: "Personal",
  start_date: new Date().toISOString().slice(0, 10),
  end_date: new Date().toISOString().slice(0, 10),
  reason: "",
};

const LeaveRequests = () => {
  const [activeTab, setActiveTab] = useState("students"); // 'students' | 'mine'

  // Student leave review queue
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [remarksMap, setRemarksMap] = useState({});

  // Teacher's own leave requests
  const [myLeaves, setMyLeaves] = useState([]);
  const [myStatusFilter, setMyStatusFilter] = useState("all");
  const [myLoading, setMyLoading] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState(EMPTY_MY_LEAVE);
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getLeaveApplications(statusFilter);
      if (res?.success) {
        setApplications(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch leave requests:", err);
      toast.error("ছুটির আবেদন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const fetchMyLeaves = useCallback(async () => {
    try {
      setMyLoading(true);
      const res = await teacherService.getMyLeaves({ status: myStatusFilter });
      if (res?.success) {
        setMyLeaves(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch my leaves:", err);
      toast.error("আপনার ছুটির আবেদন লোড করতে সমস্যা হয়েছে");
    } finally {
      setMyLoading(false);
    }
  }, [myStatusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    if (activeTab === "mine") {
      fetchMyLeaves();
    }
  }, [activeTab, fetchMyLeaves]);

  const handleStatusUpdate = async (id, status) => {
    try {
      setProcessingId(id);
      const res = await teacherService.updateLeaveStatus(id, {
        status,
        teacherRemarks: remarksMap[id] || "",
      });
      if (res?.success) {
        toast.success(res.message || "হালনাগাদ সম্পন্ন হয়েছে");
        fetchApplications();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "হালনাগাদ ব্যর্থ হয়েছে");
    } finally {
      setProcessingId(null);
    }
  };

  const leaveDaysCount = useMemo(() => {
    if (!leaveForm.start_date || !leaveForm.end_date) return 0;
    const diff = Math.round(
      (new Date(leaveForm.end_date) - new Date(leaveForm.start_date)) / 86400000
    );
    return diff >= 0 ? diff + 1 : 0;
  }, [leaveForm.start_date, leaveForm.end_date]);

  const handleSubmitMyLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.start_date || !leaveForm.end_date) {
      toast.error("শুরু ও শেষের তারিখ নির্বাচন করুন");
      return;
    }
    if (leaveForm.end_date < leaveForm.start_date) {
      toast.error("শেষের তারিখ শুরুর তারিখের আগে হতে পারবে না");
      return;
    }
    if (leaveForm.reason.trim().length < 2) {
      toast.error("ছুটির কারণ লিখুন");
      return;
    }
    try {
      setSubmittingLeave(true);
      const res = await teacherService.createMyLeave(leaveForm);
      if (res?.success) {
        toast.success(res.message || "আপনার ছুটির আবেদন জমা হয়েছে");
        setShowApplyModal(false);
        setLeaveForm(EMPTY_MY_LEAVE);
        fetchMyLeaves();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "আবেদন জমা দেওয়া যায়নি");
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleCancelMyLeave = async (id) => {
    if (!window.confirm("আপনি কি নিশ্চিতভাবে এই অপেক্ষমাণ আবেদনটি বাতিল করতে চান?")) return;
    try {
      setCancellingId(id);
      const res = await teacherService.cancelMyLeave(id);
      if (res?.success) {
        toast.success(res.message || "আবেদন বাতিল করা হয়েছে");
        fetchMyLeaves();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "আবেদন বাতিল করা যায়নি");
    } finally {
      setCancellingId(null);
    }
  };

  const studentCounts = useMemo(() => {
    const pending = applications.filter((a) => a.status === "Pending").length;
    const approved = applications.filter((a) => a.status === "Approved").length;
    const rejected = applications.filter((a) => a.status === "Rejected").length;
    return { total: applications.length, pending, approved, rejected };
  }, [applications]);

  const myCounts = useMemo(() => {
    const pending = myLeaves.filter((a) => a.status === "Pending").length;
    const approved = myLeaves.filter((a) => a.status === "Approved").length;
    const totalDaysApproved = myLeaves
      .filter((a) => a.status === "Approved")
      .reduce((sum, a) => sum + Number(a.totalDays || 0), 0);
    return { total: myLeaves.length, pending, approved, totalDaysApproved };
  }, [myLeaves]);

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • ছুটি ব্যবস্থাপনা"
        title="ছুটির আবেদন কেন্দ্র"
        subtitle="শিক্ষার্থীদের ছুটির আবেদন পর্যালোচনা করুন এবং আপনার নিজের ছুটির আবেদন পরিচালনা করুন"
        icon={ClipboardCheck}
        actions={
          <button
            type="button"
            onClick={() => {
              setActiveTab("mine");
              setShowApplyModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন ছুটির আবেদন
          </button>
        }
      />

      {/* Main Segmented Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <TeacherSegmentedTabs
          tabs={[
            {
              id: "students",
              label: "শিক্ষার্থীর ছুটির আবেদন",
              icon: Users,
              badge: studentCounts.pending,
            },
            {
              id: "mine",
              label: "আমার ছুটির আবেদন",
              icon: FileText,
              badge: myCounts.pending,
            },
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {/* Status Sub-Filter */}
        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-slate-200/80 w-fit">
          {[
            { id: "all", label: "সকল" },
            { id: "Pending", label: "অপেক্ষমাণ" },
            { id: "Approved", label: "অনুমোদিত" },
            { id: "Rejected", label: "প্রত্যাখ্যাত" },
          ].map((tab) => {
            const active =
              activeTab === "students" ? statusFilter === tab.id : myStatusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  activeTab === "students"
                    ? setStatusFilter(tab.id)
                    : setMyStatusFilter(tab.id)
                }
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1C7D5A] text-white"
                    : "text-slate-600 hover:text-[#123628]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      {activeTab === "students" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <TeacherKpiCard
            label="মোট আবেদন"
            value={studentCounts.total}
            sub="বর্তমান ফিল্টারে"
            icon={FileText}
            iconCls="text-[#1C7D5A] bg-[#e8f5f0]"
          />
          <TeacherKpiCard
            label="অপেক্ষমাণ"
            value={studentCounts.pending}
            sub="পর্যালোচনা প্রয়োজন"
            icon={Clock}
            iconCls="text-[#d97706] bg-[#fef6e4]"
            valueCls="text-amber-600"
          />
          <TeacherKpiCard
            label="অনুমোদিত"
            value={studentCounts.approved}
            sub="সম্পন্ন আবেদন"
            icon={CheckCircle2}
            iconCls="text-[#16a34a] bg-[#e7f8ef]"
            valueCls="text-emerald-600"
          />
          <TeacherKpiCard
            label="প্রত্যাখ্যাত"
            value={studentCounts.rejected}
            sub="বাতিলকৃত আবেদন"
            icon={XCircle}
            iconCls="text-[#e11d48] bg-[#feecec]"
            valueCls="text-rose-600"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <TeacherKpiCard
            label="মোট আবেদন"
            value={myCounts.total}
            sub="আমার জমা দেওয়া"
            icon={FileText}
            iconCls="text-[#1C7D5A] bg-[#e8f5f0]"
          />
          <TeacherKpiCard
            label="অপেক্ষমাণ"
            value={myCounts.pending}
            sub="কর্তৃপক্ষের অপেক্ষায়"
            icon={Clock}
            iconCls="text-[#d97706] bg-[#fef6e4]"
            valueCls="text-amber-600"
          />
          <TeacherKpiCard
            label="অনুমোদিত"
            value={myCounts.approved}
            sub="মঞ্জুরকৃত আবেদন"
            icon={CheckCircle2}
            iconCls="text-[#16a34a] bg-[#e7f8ef]"
            valueCls="text-emerald-600"
          />
          <TeacherKpiCard
            label="মোট অনুমোদিত দিন"
            value={myCounts.totalDaysApproved}
            sub="মোট ছুটি ভোগ"
            icon={Calendar}
            iconCls="text-blue-600 bg-blue-50"
          />
        </div>
      )}

      {/* TAB 1: Student Leave Review Queue */}
      {activeTab === "students" ? (
        loading ? (
          <div className="bg-white border border-slate-100 rounded-2xl py-16 flex items-center justify-center gap-2 text-slate-500 text-sm shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>ছুটির আবেদন লোড হচ্ছে...</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-2xl py-14 text-center text-sm font-medium text-slate-400 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            এই বিভাগে কোনো ছুটির আবেদন পাওয়া যায়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {applications.map((app) => {
              const badge = STATUS_BADGE[app.status] || STATUS_BADGE.Pending;
              const StatusIcon = badge.icon;
              const isPending = app.status === "Pending";

              return (
                <div
                  key={app.id}
                  className="bg-white border border-slate-100 hover:border-[#1C7D5A]/30 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {app.studentName}
                        </h3>
                        {app.studentClass && (
                          <span className="px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[10px] font-bold">
                            {app.studentClass}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-600">
                          {LEAVE_TYPE_BN[app.leaveType] || app.leaveType}
                        </span>
                      </div>
                      {app.guardianName && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1 font-medium">
                          <User className="w-3 h-3 text-[#1C7D5A]" />
                          অভিভাবক: {app.guardianName}
                          {app.guardianPhone ? ` (${app.guardianPhone})` : ""}
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${badge.cls}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      {badge.label}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#f4f8f6] border border-slate-100 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1C7D5A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        {app.fromDate} থেকে {app.toDate}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white text-[#123628] text-[10px] font-extrabold border border-slate-200/60">
                        মোট {toBnNumber(app.totalDays || 1)} দিন
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{app.reason}</p>
                  </div>

                  {isPending ? (
                    <div className="space-y-2.5 pt-1">
                      <input
                        type="text"
                        value={remarksMap[app.id] || ""}
                        onChange={(e) =>
                          setRemarksMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="শিক্ষকের মন্তব্য (ঐচ্ছিক)..."
                        className="w-full px-3.5 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={processingId === app.id}
                          onClick={() => handleStatusUpdate(app.id, "Approved")}
                          className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          অনুমোদন করুন
                        </button>
                        <button
                          type="button"
                          disabled={processingId === app.id}
                          onClick={() => handleStatusUpdate(app.id, "Rejected")}
                          className="flex-1 py-2.5 rounded-[8px] bg-rose-50/80 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200/80 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          প্রত্যাখ্যান করুন
                        </button>
                      </div>
                    </div>
                  ) : (
                    (app.teacherRemarks || app.reviewedBy) && (
                      <p className="text-[11px] font-medium text-slate-500">
                        {app.reviewedBy ? `পর্যালোচনা: ${app.reviewedBy}` : ""}
                        {app.teacherRemarks ? ` • মন্তব্য: ${app.teacherRemarks}` : ""}
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* TAB 2: Teacher's Own Leave Requests */
        myLoading ? (
          <div className="bg-white border border-slate-100 rounded-2xl py-16 flex items-center justify-center gap-2 text-slate-500 text-sm shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>আপনার ছুটির আবেদন লোড হচ্ছে...</span>
          </div>
        ) : myLeaves.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-2xl py-14 text-center space-y-3 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-sm font-bold text-slate-700">
              এখনো আপনার কোনো ছুটির আবেদন জমা নেই
            </p>
            <button
              type="button"
              onClick={() => setShowApplyModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              প্রথম ছুটির আবেদন করুন
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5 text-left">ধরন</th>
                    <th className="px-4 py-3.5 text-left">তারিখ</th>
                    <th className="px-4 py-3.5 text-center">মোট দিন</th>
                    <th className="px-4 py-3.5 text-left">কারণ ও মন্তব্য</th>
                    <th className="px-4 py-3.5 text-center">অবস্থা</th>
                    <th className="px-4 py-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myLeaves.map((item) => {
                    const badge = STATUS_BADGE[item.status] || STATUS_BADGE.Pending;
                    const StatusIcon = badge.icon;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                          {LEAVE_TYPE_BN[item.leaveType] || item.leaveType}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {item.fromDate} → {item.toDate}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-xs font-extrabold">
                            {toBnNumber(item.totalDays || 1)} দিন
                          </span>
                        </td>
                        <td className="px-4 py-3.5 max-w-xs">
                          <p className="text-xs font-medium text-slate-800">{item.reason}</p>
                          {item.reviewNote && (
                            <p className="text-[11px] font-semibold text-[#1C7D5A] mt-0.5">
                              মন্তব্য: {item.reviewNote}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.cls}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {item.status === "Pending" ? (
                            <button
                              type="button"
                              disabled={cancellingId === item.id}
                              onClick={() => handleCancelMyLeave(item.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200/80 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {cancellingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              বাতিল
                            </button>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Apply Own Leave Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitMyLeave}
            className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
          >
            <div className="bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] p-5 text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-[#F2B83B]">শিক্ষকের ব্যক্তিগত আবেদন</p>
                <h2 className="text-lg font-extrabold">নতুন ছুটির আবেদন করুন</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="p-1.5 rounded-[8px] bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">
                  ছুটির ধরন *
                </label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) =>
                    setLeaveForm((prev) => ({ ...prev, leave_type: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="Personal">ব্যক্তিগত</option>
                  <option value="Sick">অসুস্থতা</option>
                  <option value="Family">পারিবারিক</option>
                  <option value="Emergency">জরুরি</option>
                  <option value="Casual">নৈমিত্তিক</option>
                  <option value="Other">অন্যান্য</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1.5">
                    শুরুর তারিখ *
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveForm.start_date}
                    onChange={(e) =>
                      setLeaveForm((prev) => ({ ...prev, start_date: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1.5">
                    শেষের তারিখ *
                  </label>
                  <input
                    type="date"
                    required
                    min={leaveForm.start_date}
                    value={leaveForm.end_date}
                    onChange={(e) =>
                      setLeaveForm((prev) => ({ ...prev, end_date: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              {leaveDaysCount > 0 && (
                <div className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] text-[#123628] text-xs font-bold flex items-center justify-between">
                  <span>মোট আবেদনের মেয়াদ</span>
                  <span className="text-[#1C7D5A] font-extrabold">
                    {toBnNumber(leaveDaysCount)} দিন
                  </span>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">
                  ছুটির কারণ *
                </label>
                <textarea
                  rows={4}
                  required
                  value={leaveForm.reason}
                  onChange={(e) =>
                    setLeaveForm((prev) => ({ ...prev, reason: e.target.value }))
                  }
                  placeholder="কেন ছুটির প্রয়োজন সংক্ষেপে লিখুন..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2.5 rounded-[8px] border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submittingLeave ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  আবেদন জমা দিন
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default LeaveRequests;
