import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Printer,
  Trash2,
  X,
  Loader2,
  Award,
  RotateCcw,
  History,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import ServerPagination from "../ServerPagination";
import {
  CERTIFICATE_PRESETS,
  DEFAULT_CERTIFICATE_TEMPLATES,
  STUDENT_CERTIFICATE_TYPES,
  EMPLOYEE_CERTIFICATE_TYPES,
  formatDateDisplay,
} from "../PrintStudio/printPresets";
import { CertificateRenderer } from "../PrintStudio/CertificateRenderer";
import { printHtmlElement } from "../PrintStudio/printEngine";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

/**
 * Unified server-paginated ledger of all issued certificates (Student & Staff).
 */
const CertificateHistoryPanel = ({ madrasa, issuedTypes = [], onChanged }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  const [targetFilter, setTargetFilter] = useState("all"); // "all" | "student" | "employee"
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [previewCert, setPreviewCert] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const allCertTypes = useMemo(() => {
    const defaults = [
      ...STUDENT_CERTIFICATE_TYPES.map((t) => t.value),
      ...EMPLOYEE_CERTIFICATE_TYPES.map((t) => t.value),
    ];
    return Array.from(new Set([...issuedTypes, ...defaults]));
  }, [issuedTypes]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (targetFilter !== "all") params.target_type = targetFilter;
      if (typeFilter !== "all") params.cert_type = typeFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const res = await printStudioService.getCertificates(params);
      if (res?.success) {
        setRows(res.data || []);
        setPagination(res.pagination || { page, limit, total: (res.data || []).length, totalPages: 1 });
      }
    } catch (err) {
      console.error("Load certificate history error:", err);
      toast.error("ইস্যু রেজিস্টার লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [page, limit, targetFilter, typeFilter, debouncedSearch]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    setPage(1);
  }, [targetFilter, typeFilter, debouncedSearch]);

  const previewTemplate = useMemo(() => {
    if (!previewCert) return DEFAULT_CERTIFICATE_TEMPLATES[0];
    const isEmp = previewCert.target_type === "employee";
    const typeList = isEmp ? EMPLOYEE_CERTIFICATE_TYPES : STUDENT_CERTIFICATE_TYPES;
    const typeMeta = typeList.find((t) => t.value === (previewCert.type || previewCert.cert_type));
    const base =
      DEFAULT_CERTIFICATE_TEMPLATES.find((t) => t.target_type === previewCert.target_type) ||
      DEFAULT_CERTIFICATE_TEMPLATES[0];
    const presetKey = previewCert.preset_key || typeMeta?.presetKey || base.preset_key || "royal_gold";
    const preset = CERTIFICATE_PRESETS.find((p) => p.key === presetKey);

    return {
      ...base,
      certificate_type: previewCert.type || previewCert.cert_type,
      title: String(previewCert.type || previewCert.cert_type || "").split(" (")[0] || base.title,
      arabic_title: typeMeta?.arabicTitle || base.arabic_title,
      preset_key: presetKey,
      layout: preset?.orientation || base.layout || "landscape",
      primary_color: preset?.primaryColor || base.primary_color,
      secondary_color: preset?.secondaryColor || base.secondary_color,
      accent_color: preset?.accentColor || base.accent_color,
      paper_bg: preset?.paperBg || base.paper_bg,
      body_template: previewCert.body_text || typeMeta?.defaultBody || base.body_template,
    };
  }, [previewCert]);

  const handlePrint = () => {
    if (!previewCert) return;
    try {
      const orientation = previewTemplate.layout === "portrait" ? "portrait" : "landscape";
      printHtmlElement({
        elementId: "printable-reprint-certificate",
        title: `${previewCert.serial_no || "Certificate"} - ${madrasa.name}`,
        orientation,
        marginMm: 6,
      });
    } catch (err) {
      toast.error(err.message || "প্রিন্ট শুরু করা যায়নি");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await printStudioService.deleteCertificate(deleteTarget._id || deleteTarget.id);
      toast.success("সার্টিফিকেট রেকর্ড মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchHistory();
      if (onChanged) onChanged();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = targetFilter !== "all" || typeFilter !== "all" || searchInput.trim();

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="সার্টিফিকেট নং, নাম বা আইডি খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] max-w-[240px] cursor-pointer"
          >
            <option value="all">সকল ধরন</option>
            {allCertTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setTargetFilter("all");
                setTypeFilter("all");
                setSearchInput("");
              }}
              className="px-2.5 py-2 rounded-[8px] text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> রিসেট
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 w-fit">
          {[
            { id: "all", label: "সবগুলো" },
            { id: "student", label: "শিক্ষার্থী" },
            { id: "employee", label: "শিক্ষক ও কর্মী" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTargetFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                targetFilter === tab.id ? "bg-white text-[#123628] shadow-xs" : "text-slate-600 hover:text-[#123628]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
          <p className="text-xs font-bold text-slate-500">ইস্যু রেজিস্টার লোড হচ্ছে...</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#f4f8f6] border-b border-slate-100 text-[11px] font-extrabold text-slate-600">
                <th className="py-3 px-4">সার্টিফিকেট নং</th>
                <th className="py-3 px-4">প্রাপকের নাম</th>
                <th className="py-3 px-4">শ্রেণি / পদবী</th>
                <th className="py-3 px-4">সার্টিফিকেটের ধরন</th>
                <th className="py-3 px-4">প্রদানের তারিখ</th>
                <th className="py-3 px-4 text-right">একশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((cert) => {
                const isEmp = cert.target_type === "employee";
                const snap = cert.content_snapshot || {};
                const displayName = snap.name || cert.student_name || cert.staff_name || "—";
                const tone = getAvatarTone(cert._id || displayName);
                return (
                  <tr key={cert._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-[#f4f8f6] border border-slate-200/80 font-mono text-xs font-black text-[#123628]">
                        {cert.certificate_no || cert.serial_no}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {snap.photo ? (
                          <img src={snap.photo} alt="" className="w-8 h-8 rounded-full object-cover border border-slate-100 shrink-0" />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
                            style={{ backgroundColor: tone.bg, color: tone.text }}
                          >
                            {getStudentInitials(displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">{displayName}</p>
                          <p className="text-[10px] font-bold text-slate-400">
                            {isEmp ? "শিক্ষক ও কর্মী" : "শিক্ষার্থী"} •{" "}
                            <span className="font-mono">{snap.employeeID || snap.student_id || cert.employee_code || cert.student_code || "—"}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                      {isEmp
                        ? `${snap.designation || "—"}${snap.department ? ` • ${snap.department}` : ""}`
                        : `${snap.class || "—"}${snap.roll_number ? ` • রোল: ${toBnNumber(snap.roll_number)}` : ""}`}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-[#e7f8ef] text-[#123628] text-[11px] font-bold border border-emerald-200/70 inline-block">
                        {cert.type || cert.cert_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                      {formatDateDisplay(cert.issue_date, true)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewCert(cert)}
                          className="px-3 py-1.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> পুনঃপ্রিন্ট
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cert)}
                          title="রেকর্ড মুছুন"
                          className="p-1.5 rounded-[8px] text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <History className="w-8 h-8 opacity-40" />
                      <p className="text-sm font-bold">এখনো কোনো সার্টিফিকেট ইস্যু করা হয়নি</p>
                      <p className="text-xs font-medium">শিক্ষার্থী বা শিক্ষক-কর্মী ট্যাব থেকে নতুন সার্টিফিকেট তৈরি করুন</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <ServerPagination
        page={pagination.page}
        limit={pagination.limit}
        total={pagination.total}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        itemLabel="টি সার্টিফিকেট"
      />

      {/* ================= REPRINT MODAL ================= */}
      {previewCert && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[120] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#123628] text-[#F2B83B] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-800">
                    সার্টিফিকেট পুনঃপ্রিন্ট — {previewCert.certificate_no || previewCert.serial_no}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500">{previewCert.type || previewCert.cert_type}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> প্রিন্ট / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-[8px] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-slate-200/75">
              <div id="printable-reprint-certificate">
                <CertificateRenderer
                  template={previewTemplate}
                  recipient={previewCert.content_snapshot || {}}
                  targetType={previewCert.target_type === "employee" ? "employee" : "student"}
                  madrasa={madrasa}
                  certificateNo={previewCert.certificate_no || previewCert.serial_no}
                  issueDate={previewCert.issue_date}
                  customData={previewCert.custom_data || {}}
                  customBodyText={previewCert.body_text || ""}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION ================= */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[130] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-800">সার্টিফিকেট রেকর্ড মুছে ফেলবেন?</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              সার্টিফিকেট নং <strong className="font-mono text-slate-800">{deleteTarget.certificate_no || deleteTarget.serial_no}</strong> রেজিস্টার থেকে স্থায়ীভাবে মুছে যাবে।
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-[8px] bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CertificateHistoryPanel;
