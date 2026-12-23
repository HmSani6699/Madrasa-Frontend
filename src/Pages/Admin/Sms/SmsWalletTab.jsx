import { useState, useEffect, useCallback } from "react";
import {
  Copy,
  Check,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Wallet,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import smsService from "../../../services/smsService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import ServerPagination from "../../../components/ServerPagination";
import { toBnNumber } from "../../../utils/admissionHelpers";

const MERCHANT_NUMBER = "+880 1700 000000";
const PAYMENT_METHODS = ["bKash", "Nagad", "Rocket", "Bank Transfer"];

const STATUS_BADGE = {
  approved: {
    label: "অনুমোদিত",
    icon: CheckCircle2,
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
  rejected: {
    label: "বাতিল",
    icon: XCircle,
    cls: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  pending: {
    label: "অপেক্ষমান",
    icon: Clock,
    cls: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
};

const SmsWalletTab = ({ overview, onRechargeCreated }) => {
  const [copied, setCopied] = useState(false);

  // Recharge form
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bKash");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Server-driven recharge history
  const [recharges, setRecharges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  useEffect(() => {
    setPage(1);
  }, [statusFilter, debouncedSearch]);

  const fetchRecharges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await smsService.getRecharges({
        page,
        limit,
        status: statusFilter !== "all" ? statusFilter : undefined,
        search: debouncedSearch || undefined,
      });
      if (res?.success) {
        setRecharges(res.data || []);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch {
      toast.error("রিচার্জ ইতিহাস লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchRecharges();
  }, [fetchRecharges]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_NUMBER.replace(/\s+/g, ""));
      setCopied(true);
      toast.success("নম্বর কপি হয়েছে");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Number(amount) < 100) return toast.error("সর্বনিম্ন রিচার্জ ৳ ১০০");
    if (!transactionId.trim()) return toast.error("ট্রানজেকশন আইডি (TrxID) লিখুন");

    try {
      setSubmitting(true);
      const res = await smsService.submitRecharge({
        amount: Number(amount),
        paymentMethod,
        senderNumber: senderNumber.trim(),
        transactionId: transactionId.trim(),
        note: note.trim(),
      });
      if (res?.success) {
        toast.success(res.message || "রিচার্জ অনুরোধ জমা হয়েছে");
        setAmount("");
        setSenderNumber("");
        setTransactionId("");
        setNote("");
        setPage(1);
        fetchRecharges();
        onRechargeCreated?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "রিচার্জ অনুরোধ ব্যর্থ হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const bulkRate = Number(overview?.rates?.bulk || 0.35);
  const estSmsCount = Number(amount) >= 100 ? Math.floor(Number(amount) / bulkRate) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Recharge Form */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#f4f8f6] border-b border-slate-100 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#1C7D5A]" />
          <h2 className="text-sm font-extrabold text-[#123628]">রিচার্জ অনুরোধ</h2>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-[#f4f8f6] border border-[#1C7D5A]/20 rounded-[8px] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>bKash / Nagad Merchant</span>
              <span className="text-[#1C7D5A]">সর্বনিম্ন ৳ ১০০</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-black text-[#123628]">{MERCHANT_NUMBER}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-[#1C7D5A] hover:bg-[#e8f5f0] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "কপি হয়েছে" : "কপি"}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">পেমেন্ট মাধ্যম</label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`h-9 rounded-[8px] border text-xs font-bold transition-all cursor-pointer ${
                      paymentMethod === pm
                        ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white"
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-600">পরিমাণ (৳)</label>
                {estSmsCount > 0 && (
                  <span className="text-[11px] font-bold text-[#1C7D5A]">
                    ≈ {toBnNumber(estSmsCount)} এসএমএস
                  </span>
                )}
              </div>
              <input
                type="number"
                min={100}
                required
                placeholder="যেমন: 500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">প্রেরকের নম্বর</label>
              <input
                type="text"
                required
                placeholder="017XXXXXXXX"
                value={senderNumber}
                onChange={(e) => setSenderNumber(e.target.value)}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-mono text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">ট্রানজেকশন আইডি (TrxID)</label>
              <input
                type="text"
                required
                placeholder="BKA897XYZ"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-mono uppercase text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">মন্তব্য (ঐচ্ছিক)</label>
              <input
                type="text"
                placeholder="অতিরিক্ত তথ্য থাকলে লিখুন"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || Number(amount) < 100}
              className="w-full h-10 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold rounded-[8px] transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  জমা হচ্ছে...
                </>
              ) : (
                "রিচার্জ অনুরোধ জমা দিন"
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Right: Server-Paginated Recharge History */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-[#123628]">রিচার্জ ইতিহাস</h2>
            <p className="text-xs font-medium text-slate-400 mt-0.5">
              মোট অনুমোদিত: ৳ {Number(overview?.stats?.approvedRechargeTotal || 0).toFixed(2)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="TrxID বা নম্বর..."
                className="h-9 w-full sm:w-44 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
            >
              <option value="all">সকল অবস্থা</option>
              <option value="pending">অপেক্ষমান</option>
              <option value="approved">অনুমোদিত</option>
              <option value="rejected">বাতিল</option>
            </select>
            <button
              type="button"
              onClick={fetchRecharges}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-white text-slate-600 hover:text-[#1C7D5A] cursor-pointer"
              aria-label="রিফ্রেশ"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#f4f8f6] border-b border-slate-100">
              <tr className="text-[11px] font-extrabold text-slate-600 whitespace-nowrap">
                <th className="px-4 py-3">তারিখ</th>
                <th className="px-4 py-3">মাধ্যম ও নম্বর</th>
                <th className="px-4 py-3">TrxID</th>
                <th className="px-4 py-3 text-right">পরিমাণ</th>
                <th className="px-4 py-3 text-center">অবস্থা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400 font-semibold">
                    <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : recharges.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400 font-semibold">
                    কোনো রিচার্জ ইতিহাস পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                recharges.map((req) => {
                  const badge = STATUS_BADGE[req.status] || STATUS_BADGE.pending;
                  const BadgeIcon = badge.icon;
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors whitespace-nowrap">
                      <td className="px-4 py-3 text-slate-500 font-medium">
                        {req.created_at ? new Date(req.created_at).toLocaleDateString("bn-BD") : "-"}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800">{req.payment_method}</p>
                        {req.sender_number && (
                          <p className="text-[11px] font-mono text-slate-400">{req.sender_number}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">
                        {req.transaction_ref || "-"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-black text-[#123628]">৳ {Number(req.amount || 0).toFixed(2)}</p>
                        {req.sms_count > 0 && (
                          <p className="text-[10px] font-semibold text-slate-400">
                            ≈ {toBnNumber(req.sms_count)} SMS
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.cls}`}
                        >
                          <BadgeIcon className="w-3 h-3" />
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <ServerPagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
          limitOptions={[10, 20, 50]}
          itemLabel="টি অনুরোধ"
        />
      </div>
    </div>
  );
};

export default SmsWalletTab;
