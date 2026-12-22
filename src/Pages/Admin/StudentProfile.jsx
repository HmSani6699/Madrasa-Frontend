import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  User,
  BookOpen,
  DollarSign,
  FileText,
  Phone,
  Mail,
  MapPin,
  ChevronLeft,
  Printer,
  Pencil,
  QrCode,
  CheckCircle2,
  Clock,
  AlertCircle,
  GraduationCap,
  Users,
  Download,
  Eye,
  X,
  Loader2,
  Building2,
  Utensils,
  Bus,
  Receipt,
} from "lucide-react";
import { toast } from "react-hot-toast";
import portalService from "../../services/portalService";
import PrintLetterhead from "../../components/PrintLetterhead";
import ServerPagination from "../../components/ServerPagination";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
  STUDENT_STATUS_META,
} from "../../utils/admissionHelpers";

const formatBDT = (amount) => `৳ ${Number(amount || 0).toLocaleString("en-US")}`;

const formatDateBn = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString("bn-BD", { year: "numeric", month: "short", day: "numeric" });
};

const INVOICE_STATUS_META = {
  paid: { label: "পরিশোধিত", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  partial: { label: "আংশিক", cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  unpaid: { label: "বকেয়া", cls: "bg-rose-50 text-rose-700 border border-rose-200" },
  waived: { label: "মওকুফ", cls: "bg-sky-50 text-sky-700 border border-sky-200" },
};

const StudentProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("personal");
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);

  // Lazy server-paginated financial ledger (only fetched when financial tab opens!)
  const [finTab, setFinTab] = useState("transactions"); // "transactions" | "invoices"
  const [finDays, setFinDays] = useState("all");
  const [finInvoiceStatus, setFinInvoiceStatus] = useState("all");
  const [finPage, setFinPage] = useState(1);
  const [finLimit, setFinLimit] = useState(10);
  const [finRows, setFinRows] = useState([]);
  const [finTotal, setFinTotal] = useState(0);
  const [finTotalPages, setFinTotalPages] = useState(1);
  const [finLoading, setFinLoading] = useState(false);

  const profileReqRef = useRef(0);
  const finReqRef = useRef(0);

  // Load main profile + indexed aggregates
  const fetchStudentProfile = useCallback(async () => {
    if (!id) return;
    const seq = ++profileReqRef.current;
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await portalService.getStudentPortalData(id);
      if (seq !== profileReqRef.current) return;
      if (res?.success && res.data) {
        setStudent(res.data);
      } else {
        setStudent(null);
        setErrorMsg(res?.message || "শিক্ষার্থীর তথ্য পাওয়া যায়নি");
      }
    } catch (err) {
      if (seq !== profileReqRef.current) return;
      console.error("Failed to fetch student profile:", err);
      setStudent(null);
      setErrorMsg(err.response?.data?.message || "শিক্ষার্থীর প্রোফাইল লোড করা যায়নি");
    } finally {
      if (seq === profileReqRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStudentProfile();
  }, [fetchStudentProfile]);

  // Load server-paginated financial history lazily when Financial tab is active
  const fetchFinancialHistory = useCallback(async () => {
    if (!id || activeTab !== "financial") return;
    const seq = ++finReqRef.current;
    setFinLoading(true);
    try {
      const params = {
        tab: finTab,
        page: finPage,
        limit: finLimit,
        ...(finTab === "transactions" && finDays !== "all" ? { days: finDays } : {}),
        ...(finTab === "invoices" && finInvoiceStatus !== "all" ? { status: finInvoiceStatus } : {}),
      };
      const res = await portalService.getStudentFinancialHistory(id, params);
      if (seq !== finReqRef.current) return;
      if (res?.success) {
        setFinRows(res.data || []);
        setFinTotal(Number(res.total || 0));
        setFinTotalPages(Math.max(1, Number(res.totalPages || 1)));
      }
    } catch (err) {
      if (seq !== finReqRef.current) return;
      console.error("Failed to load financial history:", err);
      toast.error("আর্থিক লেজার লোড করা যায়নি");
    } finally {
      if (seq === finReqRef.current) setFinLoading(false);
    }
  }, [id, activeTab, finTab, finPage, finLimit, finDays, finInvoiceStatus]);

  useEffect(() => {
    fetchFinancialHistory();
  }, [fetchFinancialHistory]);

  const handleDownloadDoc = (dataUrl, filename) => {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="w-9 h-9 animate-spin text-[#1C7D5A]" />
        <p className="text-sm font-bold text-slate-500">শিক্ষার্থীর প্রোফাইল লোড হচ্ছে...</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4 text-center p-6">
        <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-800">শিক্ষার্থীর প্রোফাইল পাওয়া যায়নি</h2>
          <p className="text-sm text-slate-500 mt-1">{errorMsg || "অনুগ্রহ করে আবার চেষ্টা করুন।"}</p>
        </div>
        <Link
          to="/admin/student/list"
          className="px-5 py-2.5 rounded-lg bg-[#1C7D5A] text-white text-sm font-bold hover:bg-[#166649] transition-colors"
        >
          শিক্ষার্থী তালিকায় ফিরুন
        </Link>
      </div>
    );
  }

  // Safe normalized accessors (zero undefined crashes)
  const sid = student.id || student._id;
  const displayName =
    student.fullName || `${student.firstName || ""} ${student.lastName || ""}`.trim() || "শিক্ষার্থী";
  const className = student.className || student.classInfo?.name || "—";
  const sectionName = student.sectionName || student.sectionInfo?.name || "";
  const rollNumber = student.roll_number || student.rollNo || "—";
  const statusMeta =
    STUDENT_STATUS_META[student.admissionStatus] || STUDENT_STATUS_META.Active;
  const genderBn =
    student.gender === "Male" ? "ছাত্র" : student.gender === "Female" ? "ছাত্রী" : "অন্যান্য";
  const residentialLabel =
    student.residentialType === "Residential"
      ? "আবাসিক"
      : student.residentialType === "Lillah"
        ? "লিল্লাহ / ফ্রি"
        : "অনাবাসিক";

  const academic = {
    attendance: Number(student.academic?.attendance || 0),
    totalDays: Number(student.academic?.totalDays || 0),
    present: Number(student.academic?.present || 0),
    absent: Number(student.academic?.absent || 0),
    late: Number(student.academic?.late || 0),
    leaves: Number(student.academic?.leaves || 0),
    lastExam: student.academic?.lastExam || "",
    lastGPA: student.academic?.lastGPA || "—",
    avgGrade: student.academic?.avgGrade || "—",
    marks: Array.isArray(student.academic?.marks) ? student.academic.marks : [],
  };

  const financial = {
    totalFees: Number(student.financial?.totalFees || 0),
    paidFees: Number(student.financial?.paidFees || 0),
    totalDiscount: Number(student.financial?.totalDiscount || 0),
    pendingFees: Number(student.financial?.pendingFees || 0),
    unpaidCount: Number(student.financial?.unpaidCount || 0),
  };

  const guardian = student.guardian || {};
  const documents = [
    { key: "fatherPhoto", label: "পিতার এনআইডি কার্ড", url: guardian.fatherPhoto || "" },
    { key: "motherPhoto", label: "মাতার এনআইডি কার্ড", url: guardian.motherPhoto || "" },
    { key: "guardianNID", label: "অভিভাবকের এনআইডি কার্ড", url: guardian.guardianNID || "" },
  ].filter((d) => Boolean(d.url));

  const tabs = [
    { id: "personal", label: "ব্যক্তিগত ও অভিভাবক", icon: User },
    { id: "academic", label: "একাডেমিক ও উপস্থিতি", icon: BookOpen },
    { id: "financial", label: "আর্থিক হিসাব", icon: DollarSign },
    { id: "documents", label: "ডকুমেন্টস", icon: FileText },
  ];

  const ringRadius = 72;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - Math.min(100, Math.max(0, academic.attendance)) / 100);

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-8">
      {/* Institutional Header Banner when printed */}
      <PrintLetterhead
        title={`শিক্ষার্থীর প্রোফাইল — ${displayName}`}
        metaItems={[
          { label: "আইডি", value: student.student_id || sid },
          { label: "ক্লাস", value: sectionName ? `${className} (${sectionName})` : className },
          { label: "রোল", value: rollNumber },
          { label: "সেশন", value: student.academicYear || "—" },
        ]}
      />

      {/* Top Navigation & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => navigate("/admin/student/list")}
          className="inline-flex items-center gap-2 text-slate-700 hover:text-[#1C7D5A] font-extrabold text-sm sm:text-base transition-colors cursor-pointer"
        >
          <span className="p-2 rounded-lg bg-white border border-slate-200 shadow-xs">
            <ChevronLeft className="w-4 h-4 text-[#1C7D5A]" />
          </span>
          শিক্ষার্থীর প্রোফাইল
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4 text-[#1C7D5A]" />
            প্রিন্ট
          </button>
          <button
            type="button"
            onClick={() => navigate(`/admin/card/student?studentId=${sid}`)}
            className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <QrCode className="w-4 h-4 text-[#1C7D5A]" />
            ID কার্ড
          </button>
          <button
            type="button"
            onClick={() => navigate(`/admin/admission/create?edit=true&id=${sid}`)}
            className="px-4 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Pencil className="w-4 h-4" />
            এডিট
          </button>
        </div>
      </div>

      {/* Hero Profile Card */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] p-6 sm:p-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.45)]">
        <div className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-white/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#EAB33C]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row items-center lg:items-start gap-6">
          <div className="shrink-0">
            {student.photo ? (
              <img
                src={student.photo}
                alt={displayName}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover border-4 border-white/25 shadow-xl bg-white"
              />
            ) : (
              <div
                className={`w-28 h-28 sm:w-32 sm:h-32 rounded-2xl flex items-center justify-center text-3xl font-black border-4 border-white/25 shadow-xl ${getAvatarTone(sid)}`}
              >
                {getStudentInitials(displayName)}
              </div>
            )}
          </div>

          <div className="flex-1 w-full text-center lg:text-left space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 mb-1.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {displayName}
                </h1>
                <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${statusMeta.badgeClass}`}>
                  {statusMeta.label}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-emerald-50/90 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#EAB33C]" />
                  {className}
                  {sectionName ? ` (${sectionName})` : ""}
                </span>
                <span>• রোল: {rollNumber}</span>
                <span>• আইডি: {student.student_id || sid}</span>
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
                  {residentialLabel}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-4 py-3">
                <p className="text-[11px] font-bold text-emerald-50/75">উপস্থিতি</p>
                <p className="text-xl font-black text-white mt-0.5">
                  {toBnNumber(academic.attendance)}%
                </p>
              </div>
              <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-4 py-3">
                <p className="text-[11px] font-bold text-emerald-50/75">সর্বশেষ GPA</p>
                <p className="text-xl font-black text-[#EAB33C] mt-0.5">{academic.lastGPA}</p>
              </div>
              <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-4 py-3">
                <p className="text-[11px] font-bold text-emerald-50/75">মোট পরিশোধ</p>
                <p className="text-xl font-black text-white mt-0.5">
                  {formatBDT(financial.paidFees)}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-4 py-3">
                <p className="text-[11px] font-bold text-emerald-50/75">মোট বকেয়া</p>
                <p
                  className={`text-xl font-black mt-0.5 ${
                    financial.pendingFees > 0 ? "text-amber-300" : "text-emerald-200"
                  }`}
                >
                  {formatBDT(financial.pendingFees)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-1.5 bg-[#e8f5f0] p-1.5 rounded-xl w-fit mx-auto lg:mx-0 no-print">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                active
                  ? "bg-[#1C7D5A] text-white shadow-sm"
                  : "text-[#123628]/80 hover:bg-white/70"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Personal & Guardian */}
      {activeTab === "personal" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-[#123628] flex items-center gap-2 pb-3 border-b border-slate-100">
              <User className="w-4.5 h-4.5 text-[#1C7D5A]" />
              ব্যক্তিগত ও ভর্তির তথ্য
            </h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[11px] font-bold text-slate-400">পূর্ণ নাম</p>
                <p className="font-bold text-slate-800 mt-0.5">{displayName}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400">লিঙ্গ</p>
                <p className="font-bold text-slate-800 mt-0.5">{genderBn}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400">জন্ম তারিখ</p>
                <p className="font-bold text-slate-800 mt-0.5">{formatDateBn(student.dateOfBirth)}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400">রক্তের গ্রুপ</p>
                <p className="font-bold text-rose-600 mt-0.5">{student.bloodGroup || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400">শিক্ষাবর্ষ / সেশন</p>
                <p className="font-bold text-slate-800 mt-0.5">{student.academicYear || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400">ভর্তির তারিখ</p>
                <p className="font-bold text-slate-800 mt-0.5">{formatDateBn(student.admissionDate)}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" /> বর্তমান ঠিকানা
                </p>
                <p className="font-semibold text-slate-700 mt-0.5">
                  {student.presentAddress || guardian.presentAddress || guardian.address || "—"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> স্থায়ী ঠিকানা
                </p>
                <p className="font-semibold text-slate-700 mt-0.5">
                  {student.permanentAddress || guardian.permanentAddress || guardian.address || "—"}
                </p>
              </div>
              {(student.previousInstitution || student.previousClass) && (
                <div className="col-span-2 pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#1C7D5A]" /> পূর্ববর্তী প্রতিষ্ঠান
                  </p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {student.previousInstitution || "—"}
                    {student.previousClass ? ` (${student.previousClass})` : ""}
                  </p>
                </div>
              )}
              {student.note && (
                <div className="col-span-2 pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-400">মন্তব্য / নোট</p>
                  <p className="font-medium text-slate-600 mt-0.5">{student.note}</p>
                </div>
              )}
            </div>

            {(student.boarding?.enrolled || student.transport?.required) && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                {student.boarding?.enrolled && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e8f5f0] text-[#123628] text-xs font-bold">
                    <Utensils className="w-3.5 h-3.5 text-[#1C7D5A]" />
                    বোর্ডিং: {residentialLabel}
                    {student.boarding.monthly_fee > 0
                      ? ` (${formatBDT(student.boarding.monthly_fee)}/মাস)`
                      : ""}
                  </span>
                )}
                {student.transport?.required && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold">
                    <Bus className="w-3.5 h-3.5" />
                    পরিবহন: {student.transport.stoppage || "সক্রিয়"}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-4">
            <h2 className="text-base font-extrabold text-[#123628] flex items-center gap-2 pb-3 border-b border-slate-100">
              <Users className="w-4.5 h-4.5 text-[#1C7D5A]" />
              অভিভাবকের তথ্য
            </h2>

            {!guardian.fatherName && !guardian.motherName && !guardian.contact ? (
              <p className="text-sm text-slate-400 font-semibold py-6 text-center">
                অভিভাবকের তথ্য যুক্ত করা হয়নি।
              </p>
            ) : (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-[#f8fbf9] border border-slate-100 flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[#1C7D5A] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                    {getStudentInitials(guardian.fatherName || "পিতা")}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">পিতার তথ্য</p>
                    <p className="text-sm font-extrabold text-slate-800 truncate">
                      {guardian.fatherName || "—"}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                      {guardian.contact && (
                        <span className="inline-flex items-center gap-1 font-outfit">
                          <Phone className="w-3 h-3 text-[#1C7D5A]" />
                          {guardian.contact}
                        </span>
                      )}
                      {guardian.fatherOccupation && <span>• {guardian.fatherOccupation}</span>}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#f8fbf9] border border-slate-100 flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-[#EAB33C] text-[#3d2b05] flex items-center justify-center font-extrabold text-sm shrink-0">
                    {getStudentInitials(guardian.motherName || "মাতা")}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">মাতার তথ্য</p>
                    <p className="text-sm font-extrabold text-slate-800 truncate">
                      {guardian.motherName || "—"}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                      {guardian.motherContact && (
                        <span className="inline-flex items-center gap-1 font-outfit">
                          <Phone className="w-3 h-3 text-[#1C7D5A]" />
                          {guardian.motherContact}
                        </span>
                      )}
                      {guardian.motherOccupation && <span>• {guardian.motherOccupation}</span>}
                    </p>
                  </div>
                </div>

                {(guardian.email || guardian.localGuardianName) && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2 text-xs font-semibold text-slate-600">
                    {guardian.email && (
                      <p className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {guardian.email}
                      </p>
                    )}
                    {guardian.localGuardianName && (
                      <p>
                        স্থানীয় অভিভাবক:{" "}
                        <strong className="text-slate-800">{guardian.localGuardianName}</strong>
                        {guardian.localGuardianRelation ? ` (${guardian.localGuardianRelation})` : ""}
                        {guardian.localGuardianOccupation ? ` • ${guardian.localGuardianOccupation}` : ""}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Academic & Attendance */}
      {activeTab === "academic" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-4">
            <h2 className="text-base font-extrabold text-[#123628] flex items-center gap-2 pb-3 border-b border-slate-100">
              <BookOpen className="w-4.5 h-4.5 text-[#1C7D5A]" />
              সর্বশেষ পরীক্ষার ফলাফল
            </h2>

            {academic.marks.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-700">কোনো পরীক্ষার ফলাফল পাওয়া যায়নি</p>
                <p className="text-xs text-slate-400">নম্বর এন্ট্রি সম্পন্ন হলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/20 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-extrabold text-[#123628]">{academic.lastExam}</p>
                    <p className="text-xs font-semibold text-[#1C7D5A]">সর্বশেষ প্রকাশিত ফলাফল</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black text-[#123628]">GPA {academic.lastGPA}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {academic.marks.map((m, idx) => (
                    <div
                      key={m.subjectId || idx}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#f8fbf9] border border-slate-100"
                    >
                      <span className="text-sm font-bold text-slate-700">{m.subject}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-500">
                          {m.isAbsent ? "অনুপস্থিত" : `${m.marks}/${m.totalMarks}`}
                        </span>
                        <span className="min-w-[36px] text-center px-2 py-0.5 rounded bg-white border border-slate-200 text-xs font-black text-[#1C7D5A]">
                          {m.grade}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-[#123628] flex items-center gap-2 pb-3 border-b border-slate-100">
              <Clock className="w-4.5 h-4.5 text-[#1C7D5A]" />
              উপস্থিতির সারাংশ
            </h2>

            <div className="flex flex-col items-center py-4">
              <div className="relative w-44 h-44 mb-5">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 180 180">
                  <circle cx="90" cy="90" r={ringRadius} stroke="#e2e8f0" strokeWidth="12" fill="none" />
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    stroke="#1C7D5A"
                    strokeWidth="12"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <p className="text-3xl font-black text-[#123628]">
                    {toBnNumber(academic.attendance)}%
                  </p>
                  <p className="text-[11px] font-bold text-slate-400">
                    মোট {toBnNumber(academic.totalDays)} দিন
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 w-full text-center">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-lg font-black text-emerald-700">{toBnNumber(academic.present)}</p>
                  <p className="text-[11px] font-bold text-emerald-600">উপস্থিত</p>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                  <p className="text-lg font-black text-rose-600">{toBnNumber(academic.absent)}</p>
                  <p className="text-[11px] font-bold text-rose-500">অনুপস্থিত</p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                  <p className="text-lg font-black text-amber-700">{toBnNumber(academic.late)}</p>
                  <p className="text-[11px] font-bold text-amber-600">বিলম্ব</p>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-100">
                  <p className="text-lg font-black text-sky-700">{toBnNumber(academic.leaves)}</p>
                  <p className="text-[11px] font-bold text-sky-600">ছুটি</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Financial Ledger (Server-Side Paginated) */}
      {activeTab === "financial" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-100 border-t-[3px] border-t-[#123628] shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">মোট ধার্যকৃত ফি</p>
                <p className="text-2xl font-black text-slate-800 mt-1">{formatBDT(financial.totalFees)}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#e7f3ee] text-[#123628] flex items-center justify-center">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 border-t-[3px] border-t-[#1C7D5A] shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">মোট পরিশোধিত</p>
                <p className="text-2xl font-black text-emerald-700 mt-1">{formatBDT(financial.paidFees)}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-100 border-t-[3px] border-t-rose-500 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">
                  মোট বকেয়া ({toBnNumber(financial.unpaidCount)}টি ইনভয়েস)
                </p>
                <p className="text-2xl font-black text-rose-600 mt-1">{formatBDT(financial.pendingFees)}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-[#f4f7f5] border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setFinTab("transactions");
                    setFinPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-extrabold transition-all cursor-pointer ${
                    finTab === "transactions" ? "bg-[#1C7D5A] text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  লেনদেন ইতিহাস
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFinTab("invoices");
                    setFinPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-extrabold transition-all cursor-pointer ${
                    finTab === "invoices" ? "bg-[#1C7D5A] text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  ফি ইনভয়েস
                </button>
              </div>

              {finTab === "transactions" ? (
                <select
                  value={finDays}
                  onChange={(e) => {
                    setFinDays(e.target.value);
                    setFinPage(1);
                  }}
                  className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সব সময়</option>
                  <option value="7">গত ৭ দিন</option>
                  <option value="30">গত ৩০ দিন</option>
                  <option value="90">গত ৯০ দিন</option>
                  <option value="180">গত ১৮০ দিন</option>
                  <option value="365">গত ১ বছর</option>
                </select>
              ) : (
                <select
                  value={finInvoiceStatus}
                  onChange={(e) => {
                    setFinInvoiceStatus(e.target.value);
                    setFinPage(1);
                  }}
                  className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="unpaid">বকেয়া</option>
                  <option value="partial">আংশিক</option>
                  <option value="paid">পরিশোধিত</option>
                  <option value="waived">মওকুফ</option>
                </select>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead>
                  {finTab === "transactions" ? (
                    <tr className="bg-slate-50 border-b border-slate-100 text-xs font-extrabold text-slate-600">
                      <th className="px-5 py-3 text-left">রিসিট নং</th>
                      <th className="px-5 py-3 text-left">তারিখ</th>
                      <th className="px-5 py-3 text-left">বিবরণ</th>
                      <th className="px-5 py-3 text-center">মাধ্যম</th>
                      <th className="px-5 py-3 text-right">ছাড়</th>
                      <th className="px-5 py-3 text-right">পরিশোধিত</th>
                    </tr>
                  ) : (
                    <tr className="bg-slate-50 border-b border-slate-100 text-xs font-extrabold text-slate-600">
                      <th className="px-5 py-3 text-left">ফি খাত</th>
                      <th className="px-5 py-3 text-left">সময়কাল</th>
                      <th className="px-5 py-3 text-right">ধার্য</th>
                      <th className="px-5 py-3 text-right">ছাড়</th>
                      <th className="px-5 py-3 text-right">পরিশোধ</th>
                      <th className="px-5 py-3 text-right">বকেয়া</th>
                      <th className="px-5 py-3 text-center">স্ট্যাটাস</th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {finLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto" />
                      </td>
                    </tr>
                  ) : finRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs font-bold text-slate-400">
                        কোনো রেকর্ড পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : finTab === "transactions" ? (
                    finRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#f7faf8] transition-colors">
                        <td className="px-5 py-3 font-extrabold text-[#1C7D5A] font-outfit">
                          {row.receiptNo}
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold text-slate-500">
                          {formatDateBn(row.date)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-700">{row.description}</td>
                        <td className="px-5 py-3 text-center text-xs font-bold text-slate-500">
                          {row.paymentMethod}
                        </td>
                        <td className="px-5 py-3 text-right text-xs font-bold text-amber-600">
                          {formatBDT(row.discount)}
                        </td>
                        <td className="px-5 py-3 text-right font-extrabold text-emerald-700">
                          {formatBDT(row.amount)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    finRows.map((row) => {
                      const sm = INVOICE_STATUS_META[row.status] || INVOICE_STATUS_META.unpaid;
                      return (
                        <tr key={row.id} className="hover:bg-[#f7faf8] transition-colors">
                          <td className="px-5 py-3 font-bold text-slate-800">{row.headName}</td>
                          <td className="px-5 py-3 text-xs font-semibold text-slate-500">
                            {row.period}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-slate-700">
                            {formatBDT(row.amount)}
                          </td>
                          <td className="px-5 py-3 text-right text-xs font-bold text-amber-600">
                            {formatBDT(row.discount)}
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-emerald-700">
                            {formatBDT(row.paidAmount)}
                          </td>
                          <td className="px-5 py-3 text-right font-extrabold text-rose-600">
                            {formatBDT(row.dueAmount)}
                          </td>
                          <td className="px-5 py-3 text-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${sm.cls}`}>
                              {sm.label}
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
              page={finPage}
              limit={finLimit}
              total={finTotal}
              totalPages={finTotalPages}
              onPageChange={setFinPage}
              onLimitChange={(nextLimit) => {
                setFinLimit(nextLimit);
                setFinPage(1);
              }}
              itemLabel={finTab === "transactions" ? "টি লেনদেন" : "টি ইনভয়েস"}
            />
          </div>
        </div>
      )}

      {/* Tab 4: Real Attached Documents */}
      {activeTab === "documents" && (
        <div className="space-y-4">
          {documents.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-100 shadow-xs py-14 px-6 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-700">কোনো ডকুমেন্ট সংযুক্ত নেই</p>
              <p className="text-xs text-slate-400">
                এডিট অপশন থেকে অভিভাবকের এনআইডি কার্ড আপলোড করলে এখানে দেখাবে।
              </p>
              <button
                type="button"
                onClick={() => navigate(`/admin/admission/create?edit=true&id=${sid}`)}
                className="mt-2 px-4 py-2 rounded-lg bg-[#1C7D5A] text-white text-xs font-extrabold cursor-pointer"
              >
                ডকুমেন্ট যুক্ত করুন
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map((doc) => (
                <div
                  key={doc.key}
                  className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden flex flex-col"
                >
                  <img
                    src={doc.url}
                    alt={doc.label}
                    className="w-full h-44 object-cover bg-slate-50 border-b border-slate-100"
                  />
                  <div className="p-4 flex items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
                      {doc.label}
                    </h4>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="p-2 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] hover:bg-[#d5eee3] cursor-pointer"
                        title="দেখুন"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(doc.url, `${doc.key}-${student.student_id || sid}.jpg`)}
                        className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                        title="ডাউনলোড"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Document Lightbox */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[200] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#123628]">{previewDoc.label}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center">
              <img
                src={previewDoc.url}
                alt={previewDoc.label}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
        }
      `}</style>
    </div>
  );
};

export default StudentProfile;
