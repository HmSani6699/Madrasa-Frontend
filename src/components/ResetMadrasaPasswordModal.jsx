import { useState, useEffect } from "react";
import Modal from "./Modal";
import {
  KeyRound,
  Eye,
  EyeOff,
  Wand2,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  Mail,
} from "lucide-react";
import adminService from "../services/adminService";
import toast from "react-hot-toast";

const generateRandomPassword = (length = 10) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const ResetMadrasaPasswordModal = ({ isOpen, onClose, madrasa }) => {
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetResult, setResetResult] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setNewPassword("");
      setShowPassword(true);
      setCopied(false);
      setResetResult(null);
    }
  }, [isOpen, madrasa]);

  const adminEmail =
    madrasa?.admin?.email || madrasa?.contact_email || madrasa?.admin?.username || "";

  const handleGenerate = () => {
    const generated = generateRandomPassword(10);
    setNewPassword(generated);
    setShowPassword(true);
    setCopied(false);
  };

  const handleCopy = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("কপি করা হয়েছে!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("কপি করা যায়নি।");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!madrasa) return;

    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      toast.error("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }

    setLoading(true);
    try {
      const res = await adminService.resetMadrasaPassword(
        madrasa._id || madrasa.id,
        trimmed
      );
      setResetResult({
        ...(res?.data || {}),
        password: trimmed,
      });
      toast.success("পাসওয়ার্ড সফলভাবে রিসেট হয়েছে!");
    } catch (err) {
      toast.error(err.response?.data?.message || "পাসওয়ার্ড রিসেট করতে সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="মাদ্রাসা অ্যাডমিন পাসওয়ার্ড রিসেট"
    >
      {resetResult ? (
        <div className="space-y-5 px-1">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#1C7D5A] shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-extrabold text-emerald-900">
                পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!
              </p>
              <p className="text-xs text-emerald-700 mt-1">
                নিচের তথ্যগুলো কপি করে মাদ্রাসা কর্তৃপক্ষকে পাঠিয়ে দিন।
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-semibold">মাদ্রাসা:</span>
              <span className="font-bold text-slate-900">
                {resetResult.madrasaName || madrasa?.name}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-semibold">ইমেইল / ইউজারনেম:</span>
              <span className="font-bold text-slate-900">
                {resetResult.email || resetResult.username || adminEmail}
              </span>
            </div>
            <div className="flex justify-between gap-2 items-center pt-1 border-t border-slate-200">
              <span className="text-slate-500 font-semibold">নতুন পাসওয়ার্ড:</span>
              <span className="font-mono font-extrabold text-[#1C7D5A] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                {resetResult.password}
              </span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `মাদ্রাসা: ${resetResult.madrasaName || madrasa?.name}\nইমেইল: ${resetResult.email || resetResult.username || adminEmail
                  }\nনতুন পাসওয়ার্ড: ${resetResult.password}`
                )
              }
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#1C7D5A] hover:bg-[#166448] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "কপি হয়েছে" : "লগইন তথ্য কপি করুন"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-sm transition-colors cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 px-1">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
            <p className="text-sm font-extrabold text-slate-900">
              {madrasa?.name || "মাদ্রাসা"}
            </p>
            {adminEmail && (
              <p className="text-xs text-slate-600 font-medium flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#1C7D5A]" />
                অ্যাডমিন আইডি: <span className="font-bold text-slate-800">{adminEmail}</span>
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-bold text-slate-800">
                নতুন পাসওয়ার্ড
              </label>
              <button
                type="button"
                onClick={handleGenerate}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1C7D5A] hover:text-[#123628] cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                অটো-জেনারেট
              </button>
            </div>
            <div className="relative flex items-center">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5" />
              <input
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড লিখুন"
                className="w-full pl-10 pr-20 py-2.5 rounded-[8px] border border-slate-200 focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/20 outline-none text-sm font-mono"
                required
                minLength={6}
              />
              <div className="absolute right-2 flex items-center gap-1">
                {newPassword && (
                  <button
                    type="button"
                    onClick={() => handleCopy(newPassword)}
                    className="p-1.5 rounded-[8px] text-slate-500 hover:bg-slate-100 cursor-pointer"
                    title="কপি করুন"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  title={showPassword ? "লুকান" : "দেখুন"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              রিসেট করলে এই অ্যাডমিনের আগের সব লগইন সেশন বাতিল হয়ে যাবে।
            </p>
          </div>

          <div className="pt-3 flex gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-[8px] border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={loading || newPassword.trim().length < 6}
              className="flex-1 px-4 py-2.5 whitespace-nowrap rounded-[8px] bg-[#1C7D5A] hover:bg-[#166448] disabled:opacity-50 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  রিসেট হচ্ছে...
                </>
              ) : (
                "পাসওয়ার্ড রিসেট করুন"
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ResetMadrasaPasswordModal;
