import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Eye,
  Building2,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  Ban,
} from "lucide-react";
import CopyableMadrasaId from "./CopyableMadrasaId";
import { formatBnNumber, formatBnDate } from "./mohtamimDashboard/formatters";

const STATUS_BADGE = {
  Active: {
    label: "সক্রিয়",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50",
    icon: ShieldCheck,
  },
  Suspended: {
    label: "স্থগিত",
    cls: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50",
    icon: ShieldAlert,
  },
  Blocked: {
    label: "ব্লকড",
    cls: "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50",
    icon: Ban,
  },
};

const getPlanBadgeClass = (plan) => {
  const norm = String(plan || "").toLowerCase();
  if (norm.includes("premium") || norm.includes("প্রিমি")) {
    return "bg-[#fef8eb] text-[#9a6e14] border-[#EAB33C]/45 dark:bg-[#EAB33C]/15 dark:text-[#EAB33C] dark:border-[#EAB33C]/30";
  }
  if (norm.includes("standard") || norm.includes("স্ট্যান্ড")) {
    return "bg-[#e8f5f0] text-[#123628] border-[#1C7D5A]/30 dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7] dark:border-[#1C7D5A]/40";
  }
  return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
};

const RecentTenants = ({
  tenants = [],
  loading = false,
  onViewMadrasa,
  externalSearch = "",
}) => {
  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const activeQuery = (externalSearch || localSearch).trim().toLowerCase();

  const filteredTenants = useMemo(() => {
    return (tenants || []).filter((t) => {
      const matchesStatus = statusFilter === "All" || t.status === statusFilter;
      if (!matchesStatus) return false;
      if (!activeQuery) return true;
      return (
        String(t.name || "").toLowerCase().includes(activeQuery) ||
        String(t.madrasa_code || "").toLowerCase().includes(activeQuery) ||
        String(t.admin || "").toLowerCase().includes(activeQuery) ||
        String(t.location || "").toLowerCase().includes(activeQuery)
      );
    });
  }, [tenants, statusFilter, activeQuery]);

  return (
    <div className="bg-surface rounded-2xl shadow-xs border border-border overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-[#123628] dark:text-fg-main">
                সাম্প্রতিক নিবন্ধিত মাদ্রাসাসমূহ
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#e8f5f0] text-[#123628] dark:bg-[#1C7D5A]/25 dark:text-[#6ee7b7]">
                {formatBnNumber(filteredTenants.length)}টি
              </span>
            </div>
            <p className="text-xs text-fg-muted mt-0.5">
              নতুন যুক্ত হওয়া প্রতিষ্ঠান, শিক্ষার্থী ব্যবহার ও সাবস্ক্রিপশন অবস্থা
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Pills */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-background border border-border">
            {[
              { key: "All", label: "সব" },
              { key: "Active", label: "সক্রিয়" },
              { key: "Suspended", label: "স্থগিত" },
              { key: "Blocked", label: "ব্লকড" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-[#123628] text-white shadow-xs dark:bg-[#1C7D5A]"
                    : "text-fg-muted hover:text-fg-main"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-fg-muted" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="নাম, কোড বা অ্যাডমিন..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all w-44 sm:w-52"
            />
          </div>

          <Link
            to="/super-admin/madrasas"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1C7D5A] dark:text-[#EAB33C] hover:underline px-2 py-1"
          >
            সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50/80 dark:bg-background/60 border-b border-border">
            <tr>
              <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-fg-muted uppercase tracking-wider">
                মাদ্রাসা ও কোড
              </th>
              <th className="whitespace-nowrap py-3.5 px-4 text-[11px] font-bold text-fg-muted uppercase tracking-wider">
                অ্যাডমিন
              </th>
              <th className="whitespace-nowrap py-3.5 px-4 text-[11px] font-bold text-fg-muted uppercase tracking-wider">
                শিক্ষার্থী সীমা
              </th>
              <th className="whitespace-nowrap py-3.5 px-4 text-[11px] font-bold text-fg-muted uppercase tracking-wider text-center">
                প্ল্যান
              </th>
              <th className="whitespace-nowrap py-3.5 px-4 text-[11px] font-bold text-fg-muted uppercase tracking-wider text-center">
                অবস্থা
              </th>
              <th className="whitespace-nowrap py-3.5 px-5 text-[11px] font-bold text-fg-muted uppercase tracking-wider text-right">
                নিবন্ধন ও অ্যাকশন
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="py-4 px-5" colSpan={6}>
                    <div className="h-10 bg-slate-100 dark:bg-slate-800/70 rounded-xl animate-pulse" />
                  </td>
                </tr>
              ))
            ) : filteredTenants.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 px-6 text-center">
                  <div className="flex flex-col items-center gap-2 text-fg-muted">
                    <Building2 className="w-8 h-8 opacity-35" />
                    <p className="text-xs font-semibold">
                      কোনো মাদ্রাসা পাওয়া যায়নি
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredTenants.map((tenant) => {
                const limit = Math.max(1, Number(tenant.studentLimit || 150));
                const count = Number(tenant.students || 0);
                const usagePct = Math.min(100, Math.round((count / limit) * 100));
                const statusCfg = STATUS_BADGE[tenant.status] || STATUS_BADGE.Active;
                const StatusIcon = statusCfg.icon;

                return (
                  <tr
                    key={tenant._id || tenant.madrasa_code}
                    className="hover:bg-[#e8f5f0]/35 dark:hover:bg-[#1C7D5A]/10 transition-colors group"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#123628] to-[#1C7D5A] text-white flex items-center justify-center font-extrabold text-sm shadow-xs shrink-0">
                          {String(tenant.name || "M").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-fg-main group-hover:text-[#1C7D5A] dark:group-hover:text-[#EAB33C] transition-colors truncate max-w-[200px]">
                              {tenant.name}
                            </p>
                            {tenant.madrasa_code && (
                              <CopyableMadrasaId code={tenant.madrasa_code} />
                            )}
                          </div>
                          <p className="text-[11px] text-fg-muted truncate max-w-[230px] mt-0.5">
                            {tenant.location || "N/A"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="text-xs font-bold text-fg-main">{tenant.admin || "N/A"}</p>
                      <p className="text-[11px] text-fg-muted">
                        {tenant.phone && tenant.phone !== "N/A"
                          ? tenant.phone
                          : tenant.email || "—"}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="w-32 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-fg-main">
                            {formatBnNumber(count)}
                          </span>
                          <span className="text-fg-muted">/ {formatBnNumber(limit)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              usagePct > 90
                                ? "bg-rose-500"
                                : usagePct > 75
                                  ? "bg-[#EAB33C]"
                                  : "bg-[#1C7D5A]"
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border ${getPlanBadgeClass(
                          tenant.plan
                        )}`}
                      >
                        {tenant.plan || "Basic"}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusCfg.cls}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </span>
                    </td>

                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-[11px] text-fg-muted">
                          {formatBnDate(tenant.created_at)}
                        </span>
                        {onViewMadrasa && (
                          <button
                            type="button"
                            onClick={() => onViewMadrasa(tenant)}
                            title="বিস্তারিত দেখুন"
                            className="p-1.5 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] hover:bg-[#1C7D5A] hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7] dark:hover:bg-[#1C7D5A] dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RecentTenants;
