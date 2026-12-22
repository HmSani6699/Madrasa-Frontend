import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Sparkles,
  Cpu,
  Activity,
  TrendingUp,
  Calendar,
  CreditCard,
  Users,
  GraduationCap,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Loader2,
  FileText,
} from "lucide-react";
import portalService from "../../../services/portalService";
import SettingsPageHeader from "./SettingsPageHeader";
import PaginationBar from "../../../components/PaginationBar";
import { formatLimitLabel } from "../../../utils/planUtils";

/**
 * SubscriptionPage (100% Backend-Driven!)
 * Zero date math, zero percentage math, zero client-side pagination.
 */
const ICON_BY_KEY = {
  students: Users,
  teachers: GraduationCap,
  staff: UserCheck,
};

const INVOICE_BADGE = {
  paid: "bg-emerald-100 text-emerald-800",
  unpaid: "bg-sky-100 text-sky-800",
  overdue: "bg-rose-100 text-rose-800",
  waived: "bg-slate-100 text-slate-700",
};

const SubscriptionPage = () => {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const fetchSubscription = useCallback(async (targetPage = 1) => {
    try {
      setLoading(true);
      const res = await portalService.getMySubscription({ page: targetPage, limit: 10 });
      if (res?.success) {
        setPayload(res.data);
        setPage(res.data.pagination?.page || targetPage);
      }
    } catch (err) {
      console.error("Failed to load subscription details", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription(1);
  }, [fetchSubscription]);

  if (loading && !payload) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-3">
        <Loader2 className="w-8 h-8 text-[#1C7D5A] animate-spin" />
        <p className="text-sm text-slate-500">সাবস্ক্রিপশন তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  const madrasa = payload?.madrasa || {};
  const ent = payload?.entitlements || {};
  const bs = payload?.billingState || {};
  const banner = payload?.billingBanner || {};
  const policy = payload?.policy || {};
  const capacityRows = payload?.capacityRows || [];
  const invoices = payload?.invoices || [];
  const pagination = payload?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 };
  const studentRow = capacityRows.find((r) => r.key === "students");

  const kpis = [
    {
      label: "সক্রিয় প্ল্যান",
      value: `${ent.planName || "Basic"}`,
      sub: bs.stageLabelBn || "সক্রিয়",
      icon: Sparkles,
      accent: "bg-emerald-50 text-[#1C7D5A]",
    },
    {
      label: "সাবস্ক্রিপশন ফি",
      value: `৳ ${ent.price ?? 0}`,
      sub: `প্রতি ${madrasa.cycleLabelBn || "মাস"}`,
      icon: CreditCard,
      accent: "bg-amber-50 text-amber-700",
    },
    {
      label: "পরবর্তী পরিশোধ / অবস্থা",
      value: madrasa.nextBillingDateBn || "নির্ধারিত নয়",
      sub: bs.statusLineBn || "",
      icon: Calendar,
      accent: "bg-sky-50 text-sky-700",
    },
    {
      label: "শিক্ষার্থী ধারণক্ষমতা",
      value: studentRow ? `${studentRow.current} / ${formatLimitLabel(studentRow.limit)}` : "—",
      sub: studentRow?.unlimited ? "আনলিমিটেড" : `${studentRow?.pct || 0}% ব্যবহৃত`,
      icon: Users,
      accent:
        studentRow && !studentRow.unlimited && studentRow.pct >= 90
          ? "bg-rose-50 text-rose-600"
          : "bg-emerald-50 text-[#1C7D5A]",
    },
  ];

  const includedFeatures = [
    "ছাত্র-ছাত্রী ভর্তি ও প্রোফাইল ম্যানেজমেন্ট",
    "হাজিরা ও স্বয়ংক্রিয় SMS নোটিফিকেশন",
    "হিসাবরক্ষণ, ফি আদায় ও বেতন-ভাতা",
    "পরীক্ষা, ফলাফল ও অনলাইন পোর্টাল",
  ];

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <SettingsPageHeader
        title="SaaS সাবস্ক্রিপশন ও লাইসেন্স"
        subtitle="প্রতিষ্ঠানের বর্তমান প্ল্যান, ক্যালেন্ডার বিলিং নিয়ম, ধারণক্ষমতা এবং ইনভয়েস ইতিহাস দেখুন"
        icon={ShieldCheck}
        rightActions={
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[#1C7D5A] text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {bs.stageLabelBn || "সক্রিয়"}
          </span>
        }
      />

      {banner?.visible && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-start gap-3 ${
            banner.severity === "danger"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : banner.severity === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-sky-50 border-sky-200 text-sky-900"
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">{banner.title}</p>
            <p className="text-xs mt-0.5 opacity-90">{banner.message}</p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                <p className="text-lg font-bold text-slate-800 mt-1">{kpi.value}</p>
                <p className="text-xs text-slate-400 mt-0.5">{kpi.sub}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.accent}`}>
                <IconComp className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-6">
          {/* Membership Pass Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EAB33C]" />
                মেম্বারশিপ লাইসেন্স পাস
              </h2>
              <span className="text-[11px] font-mono text-slate-400">{madrasa.madrasa_code}</span>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1f17] via-[#123628] to-[#081510] rounded-2xl p-6 text-white shadow-lg border border-white/10 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-[#EAB33C]" />
                  <span className="text-xs font-semibold text-white/80 truncate max-w-[200px]">
                    {madrasa.name || "Madrasa Sheba"}
                  </span>
                </div>
                <span className="bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold px-3 py-1 rounded-full">
                  {bs.stageLabelBn || "Active"}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">Subscription Tier</p>
                <h3 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-amber-200 via-[#EAB33C] to-amber-400 mt-1">
                  {ent.planName || "Basic"}
                </h3>
              </div>

              <div className="flex items-end justify-between border-t border-white/10 pt-4">
                <div>
                  <p className="text-[10px] font-semibold text-white/50 uppercase">Pricing Cycle</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    ৳ {ent.price ?? 0} <span className="text-xs font-normal text-white/70">/ {madrasa.cycleLabelBn || "মাস"}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold text-white/50 uppercase">Next Due Date</p>
                  <p className="text-xs font-semibold text-[#EAB33C] mt-0.5">{madrasa.nextBillingDateBn}</p>
                </div>
              </div>
            </div>

            {/* Policy Card (returned by backend) */}
            <div className="bg-slate-50 rounded-xl border border-slate-200/70 p-4 space-y-1.5 text-xs text-slate-600">
              <p className="font-bold text-slate-800 mb-1">ক্যালেন্ডার বিলিং নিয়মাবলি:</p>
              <p>• {policy.paymentWindowBn}</p>
              <p>• {policy.warningWindowBn}</p>
              <p>• {policy.lockWindowBn}</p>
              <p className="text-[11px] text-emerald-700 pt-1">{policy.firstMonthNoteBn}</p>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-bold text-slate-600">প্ল্যানে অন্তর্ভুক্ত সুবিধাসমূহ</p>
              {includedFeatures.map((feat) => (
                <div key={feat} className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Capacity & Invoices */}
        <div className="xl:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 md:p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">ব্যবহারের সীমা (Capacity Usage)</h3>
                <p className="text-xs text-slate-500">বর্তমান প্যাকেজে অনুমোদিত সীমা ও ব্যবহৃত সংখ্যা</p>
              </div>
            </div>

            <div className="space-y-4">
              {capacityRows.map((row) => {
                const RowIcon = ICON_BY_KEY[row.key] || Users;
                return (
                  <div key={row.key} className="space-y-1.5 p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <RowIcon className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {row.label}
                        {Number(row.addon) > 0 && !row.unlimited && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#1C7D5A] text-[10px] font-bold">
                            +{row.addon} Add-on
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-slate-800">
                        {row.current} / {formatLimitLabel(row.limit)}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200/70 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          row.unlimited
                            ? "bg-emerald-500 w-full opacity-35"
                            : row.pct >= 90
                              ? "bg-gradient-to-r from-amber-500 to-rose-500"
                              : "bg-gradient-to-r from-[#1C7D5A] to-emerald-400"
                        }`}
                        style={row.unlimited ? undefined : { width: `${row.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{row.unlimited ? "সীমাহীন" : `ব্যবহৃত: ${row.pct}%`}</span>
                      <span>অবশিষ্ট: {row.remainingLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Paginated Invoices History (from MySQL API) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1C7D5A]" />
              <h3 className="text-sm font-bold text-slate-800">বিল ও ইনভয়েস ইতিহাস</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3 px-4">ইনভয়েস নং</th>
                    <th className="py-3 px-4">সময়কাল</th>
                    <th className="py-3 px-4">শেষ তারিখ</th>
                    <th className="py-3 px-4">টাকা</th>
                    <th className="py-3 px-4">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{inv.invoice_no}</td>
                      <td className="py-3 px-4 text-slate-700">{inv.period_label}</td>
                      <td className="py-3 px-4 text-slate-600">{inv.grace_extended_until || inv.due_date}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">৳{inv.total_amount}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${INVOICE_BADGE[inv.status] || "bg-gray-100"}`}>
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">কোনো ইনভয়েস পাওয়া যায়নি।</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar pagination={pagination} onPageChange={(p) => fetchSubscription(p)} loading={loading} />
          </div>

          {/* Upgrade Support Card */}
          <div className="bg-gradient-to-br from-[#123628] to-[#0b2219] rounded-2xl p-6 text-white shadow-sm border border-[#1C7D5A]/30 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-[#EAB33C] flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">প্ল্যান আপগ্রেড ও পেমেন্ট সাপোর্ট</h3>
                <p className="text-xs text-white/70">বিল পরিশোধ বা প্যাকেজ আপগ্রেডের জন্য সুপার অ্যাডমিনের সাথে যোগাযোগ করুন</p>
              </div>
            </div>
            <a
              href="mailto:support@mms.com"
              className="inline-flex items-center gap-2 bg-[#1C7D5A] hover:bg-[#166649] text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              <Mail className="w-4 h-4" /> সুপার অ্যাডমিনের সাথে যোগাযোগ করুন
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionPage;
