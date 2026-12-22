import {
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Users,
  Phone,
  Mail,
  User,
  Calendar,
  DollarSign,
  Award,
  GraduationCap,
  UserCheck,
} from "lucide-react";
import Modal from "./Modal";
import CopyableMadrasaId from "./CopyableMadrasaId";
import { formatLimitLabel, isUnlimitedLimit } from "../utils/planUtils";

const CapacityBar = ({ label, Icon, count, limit, baseLimit, addonCount }) => {
  const unlimited = isUnlimitedLimit(limit);
  const percent = unlimited
    ? 0
    : Math.min(100, Math.round((count / Math.max(1, Number(limit))) * 100));

  return (
    <div className="space-y-1.5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-gray-500 font-medium flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5 text-primary" /> {label}
          {Number(addonCount) > 0 && !unlimited && (
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
              {baseLimit} + {addonCount} Add-on
            </span>
          )}
        </span>
        <span className="font-semibold text-gray-800">
          {count} / {formatLimitLabel(limit)}
          {!unlimited && ` (${percent}%)`}
        </span>
      </div>
      <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            unlimited
              ? "bg-emerald-500 w-full opacity-30"
              : percent > 90
                ? "bg-rose-500"
                : percent > 75
                  ? "bg-amber-500"
                  : "bg-primary"
          }`}
          style={unlimited ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

const ViewMadrasaModal = ({ isOpen, onClose, madrasa }) => {
  if (!madrasa) return null;

  const sub = madrasa.subscription || {};
  const planName = sub.plan || madrasa.plan || "Basic";
  const billingCycle = sub.billingCycle
    ? sub.billingCycle.charAt(0).toUpperCase() + sub.billingCycle.slice(1)
    : "Monthly";
  const price = sub.price !== undefined ? sub.price : 999;
  const addonPrice = Number(sub.addonPrice || 0);

  const baseLimits = sub.baseLimits || {};
  const addons = sub.addons || {};

  const studentLimit =
    sub.studentLimit !== undefined ? sub.studentLimit : 150;
  const teacherLimit =
    sub.teacherLimit !== undefined ? sub.teacherLimit : 15;
  const staffLimit =
    sub.staffLimit !== undefined ? sub.staffLimit : 10;

  const studentCount = madrasa.students || 0;
  const statusLower = String(madrasa.status || "active").toLowerCase();
  const statusLabel = statusLower.charAt(0).toUpperCase() + statusLower.slice(1);
  const teacherCount = madrasa.teachers || 0;
  const staffCount = madrasa.staff || 0;

  const nextBillingDateFormatted = sub.nextBillingDate
    ? new Date(sub.nextBillingDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "N/A";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Madrasa Profile & Subscription Details"
    >
      <div className="space-y-6 max-h-[80vh] overflow-y-auto px-1">
        {/* Header Section */}
        <div className="flex items-start justify-between bg-gradient-to-r from-primary/5 to-transparent p-4 rounded-2xl border border-primary/10">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">
                {madrasa.name}
              </h2>
              <CopyableMadrasaId code={madrasa.madrasa_code} />
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  statusLower === "active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                    : statusLower === "trial"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                      : statusLower === "suspended"
                        ? "bg-amber-50 text-amber-700 border-amber-100"
                        : "bg-rose-50 text-rose-700 border-rose-100"
                }`}
              >
                {statusLower === "active" || statusLower === "trial" ? (
                  <ShieldCheck className="w-3 h-3" />
                ) : (
                  <ShieldAlert className="w-3 h-3" />
                )}
                {statusLabel}
              </span>
              <span className="text-gray-300">|</span>
              <span className="text-sm text-gray-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> {madrasa.location}
              </span>
            </div>
          </div>
          <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-lg border border-primary/20 shrink-0">
            {madrasa.name.charAt(0)}
          </div>
        </div>

        {/* Subscription Detail Card */}
        <div className="bg-white border border-gray-150 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-bold text-gray-800 flex items-center gap-1.5">
              <Award className="w-5 h-5 text-primary" /> Active SaaS Subscription
            </h3>
            <span className="bg-primary/10 text-primary text-xs font-bold px-3 py-1 rounded-full border border-primary/20">
              {planName} Plan
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-gray-400 flex items-center gap-1">
                <DollarSign className="w-3 h-3" /> Rate / Cycle
              </p>
              <p className="text-sm font-bold text-gray-800">
                {price} BDT{" "}
                <span className="text-xs font-normal text-gray-400">
                  ({billingCycle})
                </span>
              </p>
              {addonPrice > 0 && (
                <p className="text-[11px] text-emerald-700 font-medium">
                  Includes +{addonPrice} BDT add-on fee
                </p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xs text-gray-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Next Payment Due
              </p>
              <p className="text-sm font-bold text-gray-800">
                {nextBillingDateFormatted}
              </p>
            </div>
          </div>

          {/* Capacity Progress bars */}
          <div className="divide-y divide-gray-50 space-y-2">
            <CapacityBar
              label="Students"
              Icon={Users}
              count={studentCount}
              limit={studentLimit}
              baseLimit={baseLimits.students ?? studentLimit}
              addonCount={addons.students || 0}
            />
            <CapacityBar
              label="Teachers"
              Icon={GraduationCap}
              count={teacherCount}
              limit={teacherLimit}
              baseLimit={baseLimits.teachers ?? teacherLimit}
              addonCount={addons.teachers || 0}
            />
            <CapacityBar
              label="Staff"
              Icon={UserCheck}
              count={staffCount}
              limit={staffLimit}
              baseLimit={baseLimits.staff ?? staffLimit}
              addonCount={addons.staff || 0}
            />
          </div>
        </div>

        {/* Info Grid */}
        <div className="bg-gray-50/50 border border-gray-100 rounded-2xl p-4 space-y-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Administrator Contact
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
                <User className="w-3 h-3" /> Administrator
              </p>
              <p className="text-sm font-semibold text-gray-800">
                {madrasa.admin}
              </p>
            </div>

            <div className="p-3 bg-white rounded-xl border border-gray-100">
              <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3" /> Phone
              </p>
              <p className="text-sm font-semibold text-gray-800">
                {madrasa.phone}
              </p>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-gray-100">
            <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
              <Mail className="w-3 h-3" /> Email Address
            </p>
            <p className="text-sm font-semibold text-gray-800">
              {madrasa.email}
            </p>
          </div>

          <div className="p-3 bg-white rounded-xl border border-gray-100">
            <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Full Location Address
            </p>
            <p className="text-sm font-semibold text-gray-800">
              {madrasa.address || "N/A"}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ViewMadrasaModal;
