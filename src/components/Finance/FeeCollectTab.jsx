import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Search,
  Loader2,
  UserCheck,
  Phone,
  CheckCircle2,
  Clock,
  Receipt,
  Printer,
  RotateCcw,
  Wallet,
  CreditCard,
  Calendar,
  Ban,
  AlertTriangle,
  X,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import ServerPagination from "../ServerPagination";
import Voucher from "../Voucher";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
} from "../../utils/admissionHelpers";
import {
  PAYMENT_MODES,
  PAYMENT_MODE_LABELS,
  getTodayDate,
  formatBdt,
  formatBnDate,
  getMonthLabelBn,
} from "./financeHelpers";

const FeeCollectTab = ({
  classes = [],
  accounts = [],
  preselectedStudent = null,
  onClearPreselect,
  onSuccess,
}) => {
  // Server-backed student lookup state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  // Selected student & ledger state
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [pendingFees, setPendingFees] = useState([]);
  const [billingState, setBillingState] = useState(null);
  const [selectedFeeIds, setSelectedFeeIds] = useState([]);
  const [historyTxns, setHistoryTxns] = useState([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Payment form state
  const [paidAmount, setPaidAmount] = useState("");
  const [discount, setDiscount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [accountId, setAccountId] = useState("");
  const [txnDate, setTxnDate] = useState(getTodayDate());
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Voucher & void modal
  const [voucherData, setVoucherData] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voiding, setVoiding] = useState(false);

  // Set default account once loaded
  useEffect(() => {
    if (!accountId && accounts.length > 0) {
      setAccountId(String(accounts[0].id || accounts[0]._id));
    }
  }, [accounts, accountId]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Load sections when class changes
  useEffect(() => {
    if (classFilter === "all") {
      setSections([]);
      setSectionFilter("all");
      return;
    }
    accountantService
      .getSections({ class_id: classFilter })
      .then((res) => setSections(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setSections([]));
  }, [classFilter]);

  const fetchStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const res = await accountantService.lookupFeeStudents({
        search: debouncedSearch || undefined,
        class_id: classFilter !== "all" ? classFilter : undefined,
        section_id: sectionFilter !== "all" ? sectionFilter : undefined,
        page,
        limit,
      });
      setStudents(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setPagination(res.pagination);
    } catch (err) {
      toast.error(err?.response?.data?.message || "শিক্ষার্থী তালিকা লোড করা যায়নি");
      setStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  }, [debouncedSearch, classFilter, sectionFilter, page, limit]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const loadStudentLedger = useCallback(async (student) => {
    const stuId = student?.id || student?._id || student?.student_id;
    if (!stuId) return;
    setLoadingLedger(true);
    try {
      const [pendingRes, historyRes] = await Promise.all([
        accountantService.getPendingFees(stuId),
        accountantService.getStudentFeeHistory(stuId),
      ]);
      const pList = Array.isArray(pendingRes?.data) ? pendingRes.data : [];
      setPendingFees(pList);
      setBillingState(pendingRes?.billingState || null);
      setSelectedFeeIds(pList.map((f) => f.id));
      const txList = Array.isArray(historyRes?.data?.transactions)
        ? historyRes.data.transactions
        : [];
      setHistoryTxns(txList);

      const totalDue = pList.reduce((sum, f) => sum + Number(f.due_amount || 0), 0);
      setPaidAmount(totalDue > 0 ? String(totalDue) : "");
      setDiscount("");
      setRemarks("");
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফি তথ্য লোড করা যায়নি");
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  const handleSelectStudent = useCallback(
    (student) => {
      setSelectedStudent(student);
      loadStudentLedger(student);
    },
    [loadStudentLedger]
  );

  const lastPreselectedKeyRef = useRef(null);

  // Honor preselected student jumped from Dues tab or Admission modal
  useEffect(() => {
    if (!preselectedStudent) return;
    const stuKey = `${preselectedStudent.id || preselectedStudent.student_id || ""}_${preselectedStudent.student_code || ""}`;
    if (lastPreselectedKeyRef.current === stuKey) return;
    lastPreselectedKeyRef.current = stuKey;

    handleSelectStudent(preselectedStudent);
    if (preselectedStudent.student_code) {
      setSearchInput(preselectedStudent.student_code);
      setDebouncedSearch(preselectedStudent.student_code);
    }
    if (onClearPreselect) onClearPreselect();
  }, [preselectedStudent, handleSelectStudent, onClearPreselect]);

  const toggleFeeSelection = (feeId) => {
    setSelectedFeeIds((prev) => {
      const next = prev.includes(feeId)
        ? prev.filter((id) => id !== feeId)
        : [...prev, feeId];
      const sum = pendingFees
        .filter((f) => next.includes(f.id))
        .reduce((s, f) => s + Number(f.due_amount || 0), 0);
      setPaidAmount(sum > 0 ? String(Math.max(0, sum - Number(discount || 0))) : "");
      return next;
    });
  };

  const toggleSelectAllFees = () => {
    if (selectedFeeIds.length === pendingFees.length) {
      setSelectedFeeIds([]);
      setPaidAmount("");
    } else {
      const allIds = pendingFees.map((f) => f.id);
      setSelectedFeeIds(allIds);
      const sum = pendingFees.reduce((s, f) => s + Number(f.due_amount || 0), 0);
      setPaidAmount(sum > 0 ? String(Math.max(0, sum - Number(discount || 0))) : "");
    }
  };

  const selectedSubtotal = useMemo(() => {
    if (selectedFeeIds.length === 0) return 0;
    return pendingFees
      .filter((f) => selectedFeeIds.includes(f.id))
      .reduce((s, f) => s + Number(f.due_amount || 0), 0);
  }, [pendingFees, selectedFeeIds]);

  const payableAfterDiscount = Math.max(
    0,
    selectedSubtotal - Math.max(0, Number(discount || 0))
  );
  const numericPaid = Math.max(0, Number(paidAmount || 0));
  const remainingDue =
    pendingFees.length > 0 && selectedFeeIds.length > 0
      ? Math.max(0, payableAfterDiscount - numericPaid)
      : 0;

  const buildVoucherFromReceipt = (stu, receipt) => ({
    receiptNo: receipt.receipt_no,
    date: receipt.date || txnDate,
    studentName: stu.full_name || stu.student_name || "শিক্ষার্থী",
    studentId: stu.student_code || stu.id,
    className: stu.class_name || "",
    roll: stu.roll_number || "",
    amount: Number(receipt.paid_amount ?? receipt.amount ?? 0),
    subtotal: Number(receipt.subtotal ?? receipt.paid_amount ?? receipt.amount ?? 0),
    discount: Number(receipt.discount || 0),
    paidAmount: Number(receipt.paid_amount ?? receipt.amount ?? 0),
    remainingDue: Number(receipt.remaining_due || 0),
    purpose: receipt.description || "টিউশন ও মাদ্রাসা ফি",
    badgeTitle: "Fee\nReceipt",
    modalTitle: "অফিসিয়াল ফি আদায়ের রসিদ",
    partyTitle: "শিক্ষার্থীর তথ্য",
    partyName: stu.full_name || stu.student_name || "",
    partySubtitle: `${stu.class_name || ""}${stu.roll_number ? ` • রোল: ${stu.roll_number}` : ""}`,
    partyIdText: stu.student_code ? `আইডি: ${stu.student_code}` : "",
    summaryTitle: "পেমেন্ট সারসংক্ষেপ",
    summaryYearLabel: "তারিখ",
    year: receipt.date || txnDate,
    summaryRightValue: PAYMENT_MODE_LABELS[receipt.payment_method] || receipt.payment_method || paymentMethod,
    summaryRightLabel: "পেমেন্ট মাধ্যম",
    feeDetails: Array.isArray(receipt.fee_details) ? receipt.fee_details : [],
  });

  const handleCollect = async (e, openPrint = true) => {
    if (e) e.preventDefault();
    if (!selectedStudent) return toast.error("আগে একজন শিক্ষার্থী নির্বাচন করুন");
    const numDiscount = Math.max(0, Number(discount || 0));
    if (numericPaid <= 0 && numDiscount <= 0) {
      return toast.error("পরিশোধিত টাকার পরিমাণ লিখুন");
    }

    setSubmitting(true);
    try {
      const payload = {
        student_id: selectedStudent.id || selectedStudent.student_id,
        fee_ids: selectedFeeIds,
        paid_amount: numericPaid,
        discount: numDiscount,
        payment_method: paymentMethod,
        account_id: accountId || null,
        date: txnDate,
        remarks: remarks.trim() || undefined,
      };
      const res = await accountantService.collectFee(payload);
      toast.success(res?.message || "ফি সফলভাবে আদায় হয়েছে");

      if (openPrint && res?.data) {
        setVoucherData(
          buildVoucherFromReceipt(selectedStudent, {
            ...res.data,
            payment_method: paymentMethod,
            description: remarks.trim(),
          })
        );
      }

      await Promise.all([loadStudentLedger(selectedStudent), fetchStudents()]);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফি আদায় করতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    setVoiding(true);
    try {
      const res = await accountantService.voidTransaction(voidTarget.id);
      toast.success(res?.message || "রসিদ বাতিল করা হয়েছে");
      setVoidTarget(null);
      if (selectedStudent) {
        await Promise.all([loadStudentLedger(selectedStudent), fetchStudents()]);
      }
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err?.response?.data?.message || "রসিদ বাতিল করতে সমস্যা হয়েছে");
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT: Server-Paginated Student Directory */}
      <div
        className={`xl:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden flex flex-col ${
          selectedStudent ? "hidden xl:flex" : "flex"
        }`}
      >
        <div className="p-4 border-b border-slate-100 space-y-3 bg-[#f8faf9]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#123628]">শিক্ষার্থী নির্বাচন</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#eaf4f0] text-[#1C7D5A] text-[11px] font-bold">
              মোট {toBnNumber(pagination.total)} জন
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="নাম, আইডি, রোল বা ফোন নম্বর..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setSectionFilter("all");
                setPage(1);
              }}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
            >
              <option value="all">সকল শ্রেণি</option>
              {classes.map((c) => (
                <option key={c.id || c._id} value={c.id || c._id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              disabled={classFilter === "all" || sections.length === 0}
              onChange={(e) => {
                setSectionFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] disabled:opacity-50"
            >
              <option value="all">সকল শাখা</option>
              {sections.map((sec) => (
                <option key={sec.id || sec._id} value={sec.id || sec._id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
          {loadingStudents ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              <span className="text-xs font-bold">শিক্ষার্থী খোঁজা হচ্ছে...</span>
            </div>
          ) : students.length === 0 ? (
            <div className="py-16 text-center text-sm font-bold text-slate-400">
              কোনো শিক্ষার্থী পাওয়া যায়নি
            </div>
          ) : (
            students.map((stu) => {
              const stuId = stu.id || stu._id;
              const isSelected =
                selectedStudent && String(selectedStudent.id || selectedStudent.student_id) === String(stuId);
              const due = Number(stu.total_due || 0);
              return (
                <button
                  key={stuId}
                  type="button"
                  onClick={() => handleSelectStudent(stu)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#eaf4f0] border-l-4 border-[#1C7D5A]"
                      : "hover:bg-slate-50 border-l-4 border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {stu.photo ? (
                      <img
                        src={stu.photo}
                        alt={stu.full_name}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${getAvatarTone(
                          stuId
                        )}`}
                      >
                        {getStudentInitials(stu.full_name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-800 truncate">
                        {stu.full_name}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 truncate">
                        {stu.class_name || "—"}
                        {stu.section_name ? ` (${stu.section_name})` : ""}
                        {stu.roll_number ? ` • রোল ${toBnNumber(stu.roll_number)}` : ""}
                        {stu.student_code ? ` • ${stu.student_code}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {(() => {
                      const feeStatus = stu.fee_status || (due > 0 ? "due" : "paid");
                      if (feeStatus === "due" || due > 0) {
                        return (
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70 text-[11px] font-extrabold">
                            বকেয়া {formatBdt(due)}
                          </span>
                        );
                      }
                      if (feeStatus === "upcoming") {
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/70 text-[11px] font-bold">
                            <Clock className="w-3 h-3" /> {stu.fee_status_label || "আসন্ন"}
                          </span>
                        );
                      }
                      if (feeStatus === "no_invoice") {
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold">
                            {stu.fee_status_label || "বিল নেই"}
                          </span>
                        );
                      }
                      return (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> {stu.fee_status_label || "পরিশোধিত"}
                        </span>
                      );
                    })()}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <ServerPagination
          page={pagination.page}
          limit={limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onLimitChange={(val) => {
            setLimit(val);
            setPage(1);
          }}
          limitOptions={[10, 20, 30]}
          itemLabel="জন"
        />
      </div>

      {/* RIGHT: Fee Collection Counter */}
      <div className="xl:col-span-7 space-y-5">
        {!selectedStudent ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] py-24 px-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto">
              <UserCheck className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-extrabold text-[#123628]">
              ফি আদায় করতে শিক্ষার্থী নির্বাচন করুন
            </h3>
            <p className="text-xs sm:text-sm font-medium text-slate-500 max-w-md mx-auto">
              বাম পাশের তালিকা থেকে নাম, রোল, আইডি বা শ্রেণি অনুযায়ী শিক্ষার্থী খুঁজুন এবং ক্লিক করলেই তার সকল বকেয়া ইনভয়েস ও পূর্বের রসিদ চলে আসবে।
            </p>
          </div>
        ) : (
          <>
            {/* Selected Student Banner Card */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="xl:hidden p-2 rounded-[8px] bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer shrink-0"
                  title="তালিকায় ফিরুন"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {selectedStudent.photo ? (
                  <img
                    src={selectedStudent.photo}
                    alt={selectedStudent.full_name || selectedStudent.student_name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-base shrink-0 ${getAvatarTone(
                      selectedStudent.id || selectedStudent.student_id
                    )}`}
                  >
                    {getStudentInitials(selectedStudent.full_name || selectedStudent.student_name)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#123628] truncate">
                    {selectedStudent.full_name || selectedStudent.student_name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500 mt-0.5">
                    <span>{selectedStudent.class_name || "—"}</span>
                    {selectedStudent.roll_number && (
                      <span>রোল: {toBnNumber(selectedStudent.roll_number)}</span>
                    )}
                    {selectedStudent.student_code && (
                      <span className="font-mono text-slate-600">{selectedStudent.student_code}</span>
                    )}
                    {selectedStudent.guardian_phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#1C7D5A]" />
                        {selectedStudent.guardian_phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loadStudentLedger(selectedStudent)}
                className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> রিফ্রেশ
              </button>
            </div>

            {loadingLedger ? (
              <div className="bg-white rounded-2xl border border-slate-100 p-16 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <span className="text-xs font-bold">বকেয়া ও রসিদ লোড হচ্ছে...</span>
              </div>
            ) : (
              <>
                {/* Pending Invoices Selection Table */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-[#123628] flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#1C7D5A]" />
                      বকেয়া ফি ইনভয়েসসমূহ ({toBnNumber(pendingFees.length)})
                    </h4>
                    {pendingFees.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleSelectAllFees}
                        className="text-xs font-bold text-[#1C7D5A] hover:underline cursor-pointer"
                      >
                        {selectedFeeIds.length === pendingFees.length
                          ? "সবগুলো আনচেক"
                          : "সবগুলো সিলেক্ট"}
                      </button>
                    )}
                  </div>

                  {pendingFees.length === 0 ? (
                    billingState?.fee_status === "upcoming" ? (
                      <div className="py-10 px-4 text-center space-y-1.5">
                        <div className="w-11 h-11 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
                          <Clock className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">
                          এই শিক্ষার্থীর মাসিক বেতন এখনো শুরু হয়নি ({billingState.fee_status_label})
                        </p>
                        <p className="text-xs text-slate-400">
                          নির্ধারিত মাস এলে স্বয়ংক্রিয়ভাবে বকেয়া ইনভয়েস তৈরি হবে। চাইলে নিচের ফর্ম থেকে অগ্রিম ফি গ্রহণ করতে পারেন।
                        </p>
                      </div>
                    ) : (
                      <div className="py-10 px-4 text-center space-y-1.5">
                        <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">
                          এই শিক্ষার্থীর কোনো বকেয়া ইনভয়েস নেই!
                        </p>
                        <p className="text-xs text-slate-400">
                          চাইলে নিচের ফর্ম থেকে অগ্রিম/সরাসরি ফি গ্রহণ করতে পারেন।
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="overflow-x-auto max-h-64 overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-[#f8faf9] text-[11px] font-extrabold text-slate-500 uppercase sticky top-0">
                          <tr>
                            <th className="px-4 py-2.5 w-10">
                              <input
                                type="checkbox"
                                checked={selectedFeeIds.length === pendingFees.length}
                                onChange={toggleSelectAllFees}
                                className="accent-[#1C7D5A] w-4 h-4 cursor-pointer"
                              />
                            </th>
                            <th className="px-3 py-2.5">ফি খাত</th>
                            <th className="px-3 py-2.5">মাস / বছর</th>
                            <th className="px-3 py-2.5 text-right">মোট</th>
                            <th className="px-3 py-2.5 text-right">পরিশোধ</th>
                            <th className="px-4 py-2.5 text-right">বকেয়া</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {pendingFees.map((fee) => {
                            const checked = selectedFeeIds.includes(fee.id);
                            return (
                              <tr
                                key={fee.id}
                                onClick={() => toggleFeeSelection(fee.id)}
                                className={`cursor-pointer transition-colors ${
                                  checked ? "bg-[#eaf4f0]/60" : "hover:bg-slate-50"
                                }`}
                              >
                                <td className="px-4 py-2.5">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {}}
                                    className="accent-[#1C7D5A] w-4 h-4 cursor-pointer"
                                  />
                                </td>
                                <td className="px-3 py-2.5 font-bold text-slate-800">
                                  {fee.head_name}
                                </td>
                                <td className="px-3 py-2.5 text-xs font-semibold text-slate-600">
                                  {getMonthLabelBn(fee.billing_month || fee.month)} {toBnNumber(fee.year)}
                                </td>
                                <td className="px-3 py-2.5 text-right text-xs font-semibold text-slate-500">
                                  {formatBdt(fee.amount)}
                                </td>
                                <td className="px-3 py-2.5 text-right text-xs font-semibold text-emerald-700">
                                  {formatBdt(fee.paid_amount)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-extrabold text-rose-600">
                                  {formatBdt(fee.due_amount)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Payment Form Card */}
                <form
                  onSubmit={(e) => handleCollect(e, true)}
                  className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <h4 className="text-sm font-extrabold text-[#123628] flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[#1C7D5A]" />
                      পেমেন্ট গ্রহণ ফর্ম
                    </h4>
                    <div className="flex items-center gap-3 text-xs font-bold">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        নির্বাচিত বকেয়া: {formatBdt(selectedSubtotal)}
                      </span>
                      {remainingDue > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">
                          অবশিষ্ট বকেয়া: {formatBdt(remainingDue)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">পরিশোধিত টাকা (৳) *</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-black text-[#123628] outline-none focus:border-[#1C7D5A] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">ছাড় / ডিসকাউন্ট (৳)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={discount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDiscount(val);
                          if (selectedSubtotal > 0) {
                            setPaidAmount(String(Math.max(0, selectedSubtotal - Number(val || 0))));
                          }
                        }}
                        placeholder="0"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">তারিখ</label>
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="date"
                          value={txnDate}
                          onChange={(e) => setTxnDate(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">পেমেন্ট মাধ্যম</label>
                      <div className="relative">
                        <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                        >
                          {PAYMENT_MODES.map((m) => (
                            <option key={m} value={m}>
                              {PAYMENT_MODE_LABELS[m] || m}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">জমার অ্যাকাউন্ট</label>
                      <select
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                      >
                        <option value="">নির্বাচন করুন (ঐচ্ছিক)</option>
                        {accounts.map((acc) => (
                          <option key={acc.id || acc._id} value={acc.id || acc._id}>
                            {acc.name} ({acc.type})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">মন্তব্য (ঐচ্ছিক)</label>
                      <input
                        type="text"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="যেমন: অভিভাবকের মাধ্যমে"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={(e) => handleCollect(e, false)}
                      className="px-4 py-2.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4" /> শুধু সংরক্ষণ
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Printer className="w-4 h-4" />
                      )}
                      আদায় ও রসিদ প্রিন্ট
                    </button>
                  </div>
                </form>

                {/* Student Recent Receipt History */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#f8faf9] border-b border-slate-100">
                    <h4 className="text-sm font-extrabold text-[#123628]">
                      পূর্ববর্তী রসিদ ইতিহাস ({toBnNumber(historyTxns.length)})
                    </h4>
                  </div>

                  {historyTxns.length === 0 ? (
                    <p className="py-8 text-center text-xs font-bold text-slate-400">
                      এখনও কোনো ফি রসিদ তৈরি হয়নি
                    </p>
                  ) : (
                    <div className="overflow-x-auto max-h-60 overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">রসিদ নং</th>
                            <th className="px-3 py-2.5">তারিখ</th>
                            <th className="px-3 py-2.5">মাধ্যম</th>
                            <th className="px-3 py-2.5 text-right">পরিশোধ</th>
                            <th className="px-4 py-2.5 text-right">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {historyTxns.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-2.5 font-mono font-bold text-slate-700">
                                {tx.receipt_no}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-600">
                                {formatBnDate(tx.date)}
                              </td>
                              <td className="px-3 py-2.5 font-bold text-slate-600">
                                {PAYMENT_MODE_LABELS[tx.payment_method] || tx.payment_method}
                              </td>
                              <td className="px-3 py-2.5 text-right font-black text-[#1C7D5A]">
                                {formatBdt(tx.amount)}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVoucherData(buildVoucherFromReceipt(selectedStudent, tx))
                                    }
                                    className="px-2.5 py-1 rounded-[6px] bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <Printer className="w-3 h-3" /> রসিদ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setVoidTarget(tx)}
                                    title="রসিদ বাতিল করুন"
                                    className="p-1 rounded-[6px] text-rose-500 hover:bg-rose-50 cursor-pointer transition-colors"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Voucher Print Modal */}
      {voucherData && <Voucher data={voucherData} onClose={() => setVoucherData(null)} />}

      {/* Void Transaction Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">রসিদটি বাতিল করবেন?</h3>
              <p className="text-xs font-medium text-slate-500 mt-1">
                রসিদ <strong className="text-slate-800">{voidTarget.receipt_no}</strong> ({formatBdt(voidTarget.amount)}) বাতিল করলে সংশ্লিষ্ট শিক্ষার্থীর বকেয়া ও অ্যাকাউন্ট ব্যালেন্স স্বয়ংক্রিয়ভাবে পুনরুদ্ধার হবে।
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex-1 py-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
              >
                না, ফিরে যান
              </button>
              <button
                type="button"
                disabled={voiding}
                onClick={handleConfirmVoid}
                className="flex-1 py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {voiding && <Loader2 className="w-4 h-4 animate-spin" />}
                বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeeCollectTab;
