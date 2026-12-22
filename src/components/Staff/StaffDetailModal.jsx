import {
  X,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Calendar,
  GraduationCap,
  Droplets,
  ShieldCheck,
  Pencil,
  QrCode,
  Banknote,
  Award,
  User,
} from "lucide-react";
import { getStudentInitials, getAvatarTone, toBnNumber } from "../../utils/admissionHelpers";

const ROLE_LABELS = {
  teacher: "শিক্ষক",
  talimat: "তালিমাত",
  accountant: "হিসাবরক্ষক",
  mohtamim: "মুহতামিম",
  admin: "অ্যাডমিন",
  staff: "স্টাফ",
};

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("bn-BD", { day: "2-digit", month: "long", year: "numeric" });
};

const formatMoney = (val) => `৳ ${toBnNumber(Math.round(Number(val || 0)).toLocaleString("en-US"))}`;

const StaffDetailModal = ({ staff, onClose, onEdit, onGoIdCard, onGoSalary }) => {
  if (!staff) return null;
  const sid = staff.id || staff._id;
  const isActive = String(staff.status || "").toLowerCase() === "active";
  const roleLabel = ROLE_LABELS[String(staff.role || "").toLowerCase()] || staff.role || "স্টাফ";
  const salary = staff.salarySetup;

  return (
    <div
      className="fixed inset-0 z-[125] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150"
      >
        {/* Banner Header */}
        <div className="relative px-6 py-5 bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            {staff.photo ? (
              <img
                src={staff.photo}
                alt={staff.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-white/40 shadow-md shrink-0"
              />
            ) : (
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black border-2 border-white/30 shadow-md shrink-0 ${getAvatarTone(sid)}`}
              >
                {getStudentInitials(staff.name)}
              </div>
            )}
            <div className="min-w-0 text-white">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold truncate">{staff.name}</h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isActive
                      ? "bg-emerald-400/20 text-emerald-100 border border-emerald-300/30"
                      : "bg-rose-400/20 text-rose-100 border border-rose-300/30"
                  }`}
                >
                  {isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-emerald-50/85 font-semibold mt-0.5 truncate">
                {staff.designation || "—"} · {roleLabel} · আইডি: {staff.employeeID || "—"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Contact & Personal Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { icon: Phone, label: "মোবাইল নম্বর", value: staff.phone || "—" },
              { icon: Mail, label: "ইমেইল", value: staff.email || "—" },
              { icon: Award, label: "পদবী", value: staff.designation || "—" },
              { icon: ShieldCheck, label: "ভূমিকা ও পোর্টাল", value: `${roleLabel} · ${staff.userId ? "লগইন সক্রিয়" : "লগইন নেই"}` },
              { icon: GraduationCap, label: "শিক্ষাগত যোগ্যতা", value: staff.qualification || "—" },
              { icon: Briefcase, label: "অভিজ্ঞতা", value: staff.totalExperience || "—" },
              { icon: Calendar, label: "যোগদানের তারিখ", value: formatDate(staff.joinDate) },
              {
                icon: User,
                label: "লিঙ্গ ও রক্তের গ্রুপ",
                value: `${staff.gender === "Male" ? "পুরুষ" : staff.gender === "Female" ? "মহিলা" : staff.gender || "—"} ${staff.bloodGroup ? `· ${staff.bloodGroup}` : ""}`,
              },
              { icon: Droplets, label: "জন্ম তারিখ", value: formatDate(staff.dob) },
            ].map((item, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-50/80 border border-slate-100"
              >
                <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <item.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-400">{item.label}</p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 break-words mt-0.5">
                    {item.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#f4f7f5] border border-slate-100">
              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 mb-1">
                <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" /> বর্তমান ঠিকানা
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
                {staff.presentAddress || staff.address || "—"}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#f4f7f5] border border-slate-100">
              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 mb-1">
                <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" /> স্থায়ী ঠিকানা
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-relaxed">
                {staff.permanentAddress || staff.presentAddress || "—"}
              </p>
            </div>
          </div>

          {/* Salary Setup Summary (managed under বেতন প্রদান) */}
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold text-[#123628] flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-[#1C7D5A]" /> বর্তমান বেতন কাঠামো
              </h3>
              {salary ? (
                <span className="text-sm font-black text-[#1C7D5A]">
                  মোট: {formatMoney(salary.gross_salary)}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                  নির্ধারিত হয়নি
                </span>
              )}
            </div>
            {salary ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                {[
                  { label: "মূল বেতন", val: salary.basic_salary },
                  { label: "বাড়ি ভাড়া", val: salary.house_rent },
                  { label: "চিকিৎসা", val: salary.medical_allowance },
                  { label: "যাতায়াত", val: salary.transport_allowance },
                  { label: "অন্যান্য", val: salary.other_allowance },
                ].map((c, idx) => (
                  <div key={idx} className="bg-white rounded-lg p-2 border border-emerald-100">
                    <p className="text-[10px] font-bold text-slate-400">{c.label}</p>
                    <p className="text-xs font-extrabold text-slate-800 mt-0.5">{formatMoney(c.val)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 font-medium">
                এই স্টাফের জন্য এখনো বেতন কাঠামো নির্ধারণ করা হয়নি। "বেতন প্রদান" মেনু থেকে সেটআপ করুন।
              </p>
            )}
          </div>
        </div>

        {/* Footer Quick Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onGoIdCard(staff)}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" /> ID কার্ড
            </button>
            <button
              type="button"
              onClick={() => onGoSalary(staff)}
              className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5" /> বেতন প্রদান
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              বন্ধ করুন
            </button>
            <button
              type="button"
              onClick={() => onEdit(staff)}
              className="px-4 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" /> তথ্য এডিট
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StaffDetailModal;
