import { useState, useEffect } from "react";
import {
  X,
  CreditCard,
  Copy,
  Check,
  Loader2,
  Send,
  ShieldCheck,
  Receipt,
  Sparkles,
  Package,
  AlertCircle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import portalService from "../../../services/portalService";
import { toBnNumber } from "../../../utils/admissionHelpers";

const METHOD_STYLES = {
  bkash: { label: "বিকাশ", color: "bg-pink-50 border-pink-200 text-pink-700", active: "bg-pink-600 border-pink-600 text-white" },
  nagad: { label: "নগদ", color: "bg-orange-50 border-orange-200 text-orange-700", active: "bg-orange-500 border-orange-500 text-white" },
  rocket: { label: "রকেট", color: "bg-purple-50 border-purple-200 text-purple-700", active: "bg-purple-600 border-purple-600 text-white" },
  bank: { label: "ব্যাংক", color: "bg-blue-50 border-blue-200 text-blue-700", active: "bg-blue-600 border-blue-600 text-white" },
  cash: { label: "অফিস / নগদ", color: "bg-emerald-50 border-emerald-200 text-emerald-700", active: "bg-[#1C7D5A] border-[#1C7D5A] text-white" },
};

const MOBILE_METHODS = new Set(["bkash", "nagad", "rocket"]);
const REF_METHODS = new Set(["bkash", "nagad", "rocket", "bank"]);

const UpgradePaymentModal = ({
  open,
  onClose,
  mode = "plan_upgrade", // "plan_upgrade" | "invoice_payment" | "addon"
  targetPlan = null,
  invoice = null,
  selectedAddons = [],
  billingCycle = "monthly",
  paymentChannels = [],
  onSuccess,
}) => {
  const [paymentMethod, setPaymentMethod] = useState("bkash");
  const [senderNumber, setSenderNumber] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);

  useEffect(() => {
    if (open) {
      setPaymentMethod(paymentChannels?.[0]?.key || "bkash");
      setSenderNumber("");
      setTransactionRef("");
      setNote("");
      setCopiedNum(false);
    }
  }, [open, paymentChannels]);

  if (!open) return null;

  const activeChannel =
    paymentChannels.find((c) => c.key === paymentMethod) ||
    {
      key: paymentMethod,
      label: METHOD_STYLES[paymentMethod]?.label || paymentMethod,
      number: "",
      accountType: "",
      instruction: "পেমেন্ট সম্পন্ন করে নিচে রেফারেন্স তথ্য দিন।",
    };

  const planPrice =
    mode === "plan_upgrade" && targetPlan
      ? billingCycle === "yearly"
        ? Number(targetPlan.priceYearly || 0)
        : Number(targetPlan.priceMonthly || 0)
      : 0;

  const addonsTotal = selectedAddons.reduce((sum, item) => {
    const unit =
      billingCycle === "yearly"
        ? Number(item.priceYearly || 0)
        : Number(item.priceMonthly || 0);
    return sum + unit * Number(item.quantity || 1);
  }, 0);

  const invoiceDue =
    mode === "invoice_payment" && invoice
      ? Math.max(0, Number(invoice.total_amount || 0) - Number(invoice.paid_amount || 0))
      : 0;

  const payableAmount =
    mode === "invoice_payment" ? invoiceDue : planPrice + addonsTotal;

  const headerTitle =
    mode === "invoice_payment"
      ? "বিল পরিশোধ রিকোয়েস্ট"
      : mode === "addon"
        ? "অ্যাড-অন অর্ডার রিকোয়েস্ট"
        : "প্ল্যান আপগ্রেড রিকোয়েস্ট";

  const HeaderIcon =
    mode === "invoice_payment" ? Receipt : mode === "addon" ? Package : Sparkles;

  const handleCopyNumber = async () => {
    if (!activeChannel.number) return;
    try {
      await navigator.clipboard.writeText(activeChannel.number);
      setCopiedNum(true);
      toast.success("পেমেন্ট নম্বর কপি করা হয়েছে!");
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {
      toast.error("নম্বর কপি করা যায়নি।");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (MOBILE_METHODS.has(paymentMethod) && !senderNumber.trim()) {
      toast.error("যে নম্বর থেকে পেমেন্ট পাঠিয়েছেন সেটি লিখুন।");
      return;
    }
    if (REF_METHODS.has(paymentMethod) && !transactionRef.trim()) {
      toast.error("ট্রানজেকশন আইডি (TrxID / রেফারেন্স) লিখুন।");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        requestType: mode,
        billingCycle,
        paymentMethod,
        senderNumber: senderNumber.trim(),
        transactionRef: transactionRef.trim(),
        note: note.trim(),
      };
      if (mode === "plan_upgrade" && targetPlan) {
        payload.targetPlanId = targetPlan.id || targetPlan._id;
      }
      if (mode === "invoice_payment" && invoice) {
        payload.invoiceId = invoice.id;
      }
      if (selectedAddons.length > 0) {
        payload.addons = selectedAddons.map((a) => ({
          id: a.id || a._id,
          quantity: Number(a.quantity || 1),
        }));
      }

      const res = await portalService.createSubscriptionRequest(payload);
      if (res?.success) {
        toast.success(res.message || "আবেদনটি সফলভাবে জমা দেওয়া হয়েছে!");
        onSuccess?.(res.data);
        onClose();
      } else {
        toast.error(res?.message || "আবেদন জমা দেওয়া যায়নি।");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "আবেদন পাঠাতে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cycleLabel = billingCycle === "yearly" ? "বার্ষিক (১২ মাস)" : "মাসিক";

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-5 text-white flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <HeaderIcon className="w-5 h-5 text-[#F2B83B]" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold leading-tight">{headerTitle}</h2>
              <p className="text-xs text-white/80 mt-0.5">
                পেমেন্ট সম্পন্ন করে নিচের তথ্য জমা দিন — যাচাইয়ের পর সক্রিয় করা হবে
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Summary Box */}
          <div className="rounded-xl bg-[#f4f8f6] border border-[#1C7D5A]/20 p-4 space-y-2.5">
            {mode === "plan_upgrade" && targetPlan && (
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-600">
                  প্ল্যান: <strong className="text-[#123628]">{targetPlan.name}</strong> ({cycleLabel})
                </span>
                <span className="font-extrabold text-[#123628]">
                  ৳ {toBnNumber(planPrice.toLocaleString("en-US"))}
                </span>
              </div>
            )}

            {mode === "invoice_payment" && invoice && (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-600">
                    ইনভয়েস নং: <strong className="font-mono text-[#123628]">{invoice.invoice_no}</strong>
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-[#1C7D5A] border border-[#1C7D5A]/20">
                    {invoice.period_label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>প্ল্যান: {invoice.plan_name}</span>
                  <span>শেষ তারিখ: {invoice.grace_extended_until || invoice.due_date}</span>
                </div>
              </>
            )}

            {selectedAddons.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-slate-200/70">
                {selectedAddons.map((addon) => {
                  const unit =
                    billingCycle === "yearly"
                      ? Number(addon.priceYearly || 0)
                      : Number(addon.priceMonthly || 0);
                  return (
                    <div
                      key={addon.id || addon._id}
                      className="flex items-center justify-between text-xs text-slate-700"
                    >
                      <span>
                        + {addon.name} × {toBnNumber(addon.quantity || 1)}
                      </span>
                      <span className="font-bold">
                        ৳ {toBnNumber((unit * Number(addon.quantity || 1)).toLocaleString("en-US"))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2.5 border-t border-[#1C7D5A]/20 flex items-center justify-between">
              <span className="text-sm font-bold text-[#123628]">মোট পরিশোধযোগ্য</span>
              <span className="text-xl font-black text-[#1C7D5A]">
                ৳ {toBnNumber(payableAmount.toLocaleString("en-US"))}
              </span>
            </div>
          </div>

          {/* Payment Method Picker */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#1C7D5A]" />
              পেমেন্ট মাধ্যম নির্বাচন করুন
            </label>
            <div className="flex flex-wrap gap-2">
              {(paymentChannels.length > 0
                ? paymentChannels
                : Object.keys(METHOD_STYLES).map((k) => ({ key: k, label: METHOD_STYLES[k].label }))
              ).map((ch) => {
                const st = METHOD_STYLES[ch.key] || METHOD_STYLES.cash;
                const active = paymentMethod === ch.key;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => setPaymentMethod(ch.key)}
                    className={`px-3.5 py-2 rounded-[8px] border text-xs font-bold transition-all cursor-pointer ${
                      active ? st.active : st.color
                    }`}
                  >
                    {ch.label || st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Channel Instruction Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                {activeChannel.label}
                {activeChannel.accountType ? ` • ${activeChannel.accountType}` : ""}
              </span>
              {activeChannel.number ? (
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-white border border-slate-200 hover:border-[#1C7D5A] text-[11px] font-bold text-[#1C7D5A] cursor-pointer"
                >
                  {copiedNum ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {activeChannel.number}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5" />
                  সাপোর্ট থেকে নম্বর জেনে নিন
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {activeChannel.instruction || "পেমেন্ট সম্পন্ন করে প্রেরক নম্বর ও ট্রানজেকশন আইডি নিচে জমা দিন।"}
            </p>
          </div>

          {/* Input Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MOBILE_METHODS.has(paymentMethod) && (
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  প্রেরক নম্বর (Sender Number) *
                </label>
                <input
                  type="text"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
                />
              </div>
            )}

            <div className={MOBILE_METHODS.has(paymentMethod) ? "" : "sm:col-span-2"}>
              <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                {paymentMethod === "cash"
                  ? "রশিদ নম্বর (ঐচ্ছিক)"
                  : "ট্রানজেকশন আইডি (TrxID / Reference) *"}
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder={paymentMethod === "bank" ? "রেফারেন্স / স্লিপ নম্বর" : "যেমন: BL59XK29QT"}
                required={REF_METHODS.has(paymentMethod)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-mono font-medium text-slate-800 outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                অতিরিক্ত নোট (ঐচ্ছিক)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="কোনো বিশেষ নির্দেশনা বা মন্তব্য থাকলে লিখুন..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 resize-none"
              />
            </div>
          </div>

          {/* Security Note */}
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#1C7D5A] shrink-0" />
            <span>সুপার অ্যাডমিন পেমেন্ট যাচাই করার সাথে সাথেই আপনার প্ল্যান ও ইনভয়েস আপডেট হবে।</span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] disabled:opacity-60 text-white text-sm font-extrabold shadow-xs cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {submitting ? "জমা হচ্ছে..." : "আবেদন জমা দিন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UpgradePaymentModal;
