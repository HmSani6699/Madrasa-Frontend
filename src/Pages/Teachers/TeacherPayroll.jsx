import { useState, useEffect, useCallback } from "react";
import {
  Wallet,
  Calendar,
  CheckCircle2,
  Clock,
  TrendingUp,
  CreditCard,
  FileText,
  AlertCircle,
  Loader2,
  Download,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import teacherService from "../../services/teacherService";
import PayslipPrintModal from "../../components/PayslipPrintModal";
import { exportToCSV } from "../../utils/reportExport";
import { toBnNumber } from "../../utils/admissionHelpers";
import { TeacherHero, TeacherKpiCard } from "../../components/Teacher/TeacherUI";

const MONTHS_BN = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

const TeacherPayroll = () => {
  const { currentMadrasa } = useAuth();
  const currentYear = new Date().getFullYear();
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [loading, setLoading] = useState(true);
  const [salaryData, setSalaryData] = useState(null);
  const [payslipTarget, setPayslipTarget] = useState(null);

  const fetchSalary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getSalary({
        year: selectedYear,
        ...(selectedMonth !== "all" ? { month: selectedMonth } : {}),
      });
      if (res?.success) {
        setSalaryData(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch teacher salary:", err);
      toast.error("বেতনের তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth]);

  useEffect(() => {
    fetchSalary();
  }, [fetchSalary]);

  const summary = salaryData?.summary || {};
  const setup = salaryData?.salarySetup || null;
  const staff = salaryData?.staff || {};
  const advanceBalance = salaryData?.advanceBalance || 0;

  const yearOptions = [currentYear, currentYear - 1, currentYear - 2].map(String);

  const filteredRecords = salaryData?.records || [];

  const handleExport = () => {
    if (filteredRecords.length === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো তথ্য নেই");
      return;
    }

    const headers = [
      "মাস",
      "সাল",
      "মোট বেতন (৳)",
      "বোনাস (৳)",
      "কর্তন (৳)",
      "পরিশোধিত (৳)",
      "বকেয়া (৳)",
      "মাধ্যম",
      "তারিখ",
      "অবস্থা",
    ];

    const rows = filteredRecords.map((rec) => {
      const monthLabel = MONTHS_BN[(Number(rec.month) || 1) - 1] || rec.month;
      const deductions =
        (Number(rec.absent_deduction) || 0) + (Number(rec.advance_deduction) || 0);
      const status = String(rec.status || "unpaid").toLowerCase();
      const statusLabel =
        status === "paid" ? "পরিশোধিত" : status === "partial" ? "আংশিক" : "বকেয়া";

      return [
        monthLabel,
        rec.year || selectedYear,
        Number(rec.net_payable || rec.gross_salary || 0),
        Number(rec.bonus || 0),
        deductions,
        Number(rec.paid_amount || 0),
        Number(rec.remaining_due || 0),
        rec.payment_method || "—",
        rec.payment_date ? new Date(rec.payment_date).toLocaleDateString("bn-BD") : "—",
        statusLabel,
      ];
    });

    exportToCSV({
      filename: `teacher-payroll-${selectedYear}${selectedMonth !== "all" ? `-${selectedMonth}` : ""}`,
      headers,
      rows,
    });
  };

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • আর্থিক হিসাব"
        title="আমার বেতন ও ভাতা"
        subtitle="মাসিক বেতন কাঠামো, পরিশোধের ইতিহাস ও পে-স্লিপ ডাউনলোড"
        icon={Wallet}
        actions={
          <>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="মাস নির্বাচন করুন"
              className="px-3.5 py-2 rounded-[8px] border border-white/25 bg-white/12 text-xs font-bold text-white outline-none backdrop-blur-xs cursor-pointer [&>option]:text-slate-900"
            >
              <option value="all">সকল মাস</option>
              {MONTHS_BN.map((month, idx) => (
                <option key={idx + 1} value={String(idx + 1)}>
                  {month}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="সাল নির্বাচন করুন"
              className="px-3.5 py-2 rounded-[8px] border border-white/25 bg-white/12 text-xs font-bold text-white outline-none backdrop-blur-xs cursor-pointer [&>option]:text-slate-900"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {toBnNumber(y)} সাল
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExport}
              disabled={loading || filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] disabled:opacity-50 disabled:cursor-not-allowed text-[#123628] text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <TeacherKpiCard
          label="নির্ধারিত মাসিক বেতন"
          value={`৳ ${toBnNumber(Number(summary.netSalary || 0).toLocaleString())}`}
          sub="মূল বেতন ও ভাতাসহ"
          icon={TrendingUp}
          iconCls="text-[#1C7D5A] bg-[#e8f5f0]"
          valueCls="text-[#1C7D5A]"
          loading={loading}
          formatBn={false}
        />
        <TeacherKpiCard
          label={`এ বছর মোট প্রাপ্ত (${toBnNumber(selectedYear)})`}
          value={`৳ ${toBnNumber(Number(summary.totalEarnedYear || 0).toLocaleString())}`}
          sub={
            summary.lastPaymentDate
              ? `সর্বশেষ: ${new Date(summary.lastPaymentDate).toLocaleDateString("bn-BD")}`
              : "পেমেন্ট তথ্য নেই"
          }
          icon={CheckCircle2}
          iconCls="text-[#16a34a] bg-[#e7f8ef]"
          loading={loading}
          formatBn={false}
        />
        <TeacherKpiCard
          label="বকেয়া প্রাপ্য"
          value={`৳ ${toBnNumber(Number(summary.totalPending || 0).toLocaleString())}`}
          sub="চলতি বছরের বকেয়া"
          icon={Clock}
          iconCls="text-[#d97706] bg-[#fef6e4]"
          valueCls="text-amber-600"
          loading={loading}
          formatBn={false}
        />
        <TeacherKpiCard
          label="অগ্রিম সমন্বয় বাকি"
          value={`৳ ${toBnNumber(Number(advanceBalance || 0).toLocaleString())}`}
          sub="অগ্রিম গ্রহণ ব্যালেন্স"
          icon={AlertCircle}
          iconCls="text-[#e11d48] bg-[#feecec]"
          valueCls="text-rose-600"
          loading={loading}
          formatBn={false}
        />
      </div>

      {/* Salary Breakdown Card */}
      {setup && (
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
          <h2 className="text-sm font-bold text-fg-main mb-3">সক্রিয় বেতন কাঠামো</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "মূল বেতন", val: setup.basic_salary },
              { label: "বাড়ি ভাড়া", val: setup.house_rent },
              { label: "চিকিৎসা ভাতা", val: setup.medical_allowance },
              { label: "যাতায়াত ভাতা", val: setup.transport_allowance },
              { label: "অন্যান্য ভাতা", val: setup.other_allowance },
            ].map((item, i) => (
              <div key={i} className="p-3 rounded-xl bg-background border border-border">
                <p className="text-[11px] text-fg-muted">{item.label}</p>
                <p className="text-sm font-bold text-fg-main mt-0.5">
                  ৳ {Number(item.val || 0).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment History Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#1C7D5A]" />
            বেতন পরিশোধের ইতিহাস (
            {selectedMonth !== "all"
              ? `${MONTHS_BN[Number(selectedMonth) - 1]}, ${toBnNumber(selectedYear)}`
              : toBnNumber(selectedYear)}
            )
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-xs font-bold">
            {toBnNumber(filteredRecords.length)}টি রেকর্ড
          </span>
        </div>

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>বেতন তালিকা লোড হচ্ছে...</span>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-14 text-center text-xs text-fg-muted">
            {selectedMonth !== "all"
              ? `${MONTHS_BN[Number(selectedMonth) - 1]}, ${selectedYear} মাসের জন্য কোনো বেতন রেকর্ড পাওয়া যায়নি।`
              : `${selectedYear} সালের জন্য এখনো কোনো বেতন রেকর্ড তৈরি হয়নি।`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">মাস</th>
                  <th className="px-4 py-3 text-right">মোট বেতন</th>
                  <th className="px-4 py-3 text-right">বোনাস</th>
                  <th className="px-4 py-3 text-right">কর্তন</th>
                  <th className="px-4 py-3 text-right">পরিশোধিত</th>
                  <th className="px-4 py-3 text-left">মাধ্যম ও তারিখ</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                  <th className="px-4 py-3 text-right">পে-স্লিপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRecords.map((rec) => {
                  const monthLabel = MONTHS_BN[(Number(rec.month) || 1) - 1] || rec.month;
                  const deductions =
                    (Number(rec.absent_deduction) || 0) + (Number(rec.advance_deduction) || 0);
                  const status = String(rec.status || "unpaid").toLowerCase();

                  return (
                    <tr key={rec.id} className="hover:bg-background/60 transition-colors">
                      <td className="px-4 py-3 font-bold text-fg-main">
                        {monthLabel}, {rec.year}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-fg-main">
                        ৳ {Number(rec.net_payable || rec.gross_salary || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-semibold">
                        {rec.bonus > 0 ? `+৳ ${Number(rec.bonus).toLocaleString()}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-rose-600 font-semibold">
                        {deductions > 0 ? `-৳ ${deductions.toLocaleString()}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#1C7D5A]">
                        ৳ {Number(rec.paid_amount || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        <span className="inline-flex items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5" />
                          {rec.payment_method || "—"}
                        </span>
                        {rec.payment_date && (
                          <p className="text-[10px]">
                            {new Date(rec.payment_date).toLocaleDateString("bn-BD")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${status === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : status === "partial"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                            }`}
                        >
                          {status === "paid"
                            ? "পরিশোধিত"
                            : status === "partial"
                              ? "আংশিক"
                              : "বকেয়া"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setPayslipTarget({
                              payroll: rec,
                              staff,
                              madrasa: currentMadrasa,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          স্লিপ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {payslipTarget && (
        <PayslipPrintModal data={payslipTarget} onClose={() => setPayslipTarget(null)} />
      )}
    </div>
  );
};

export default TeacherPayroll;
