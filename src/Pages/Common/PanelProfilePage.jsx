import { useEffect, useState } from "react";
import {
  User,
  Phone,
  Mail,
  ShieldCheck,
  Save,
  Key,
  Eye,
  EyeOff,
  Building2,
  Upload,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import authService from "../../services/authService";
import SignatureField from "../../components/SignatureField";
import { compressImageFile } from "../../utils/imageUpload";

const ROLE_LABELS = {
  accountant: "হিসাবরক্ষক (Accountant)",
  talimat: "নাজিমে তালিমাত (Talimat)",
  staff: "অফিস স্টাফ (Staff)",
  teacher: "শিক্ষক (Teacher)",
  admin: "অ্যাডমিন (Admin)",
  mohtamim: "মুহতামিম (Muhtamim)",
};

const PanelProfilePage = () => {
  const { user, currentMadrasa, refreshUserSession } = useAuth();
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || user?.username || "",
    phone: user?.phone || "",
    email: user?.email || "",
    photo: user?.photo || user?.avatar || "",
    signature: user?.signature || "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    setFormData({
      name: user?.name || user?.username || "",
      phone: user?.phone || "",
      email: user?.email || "",
      photo: user?.photo || user?.avatar || "",
      signature: user?.signature || "",
    });
  }, [user]);

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 500,
        maxHeight: 500,
        maxBytes: 200 * 1024,
      });
      if (compressed) {
        setFormData((prev) => ({ ...prev, photo: compressed }));
      }
    } catch (err) {
      toast.error(err?.message || "ছবি আপলোড করতে সমস্যা হয়েছে");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("নাম খালি রাখা যাবে না");
      return;
    }
    try {
      setSaving(true);
      const res = await authService.updateProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        photo: formData.photo,
        signature: formData.signature,
      });
      if (res?.success) {
        await refreshUserSession?.();
        toast.success(res.message || "প্রোফাইল ও স্বাক্ষর সংরক্ষণ হয়েছে");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "প্রোফাইল আপডেট করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 6) {
      toast.error("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("নতুন পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না");
      return;
    }
    try {
      setChangingPassword(true);
      const res = await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      if (res?.success) {
        toast.success(res.message || "পাসওয়ার্ড পরিবর্তন সম্পন্ন হয়েছে");
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি");
    } finally {
      setChangingPassword(false);
    }
  };

  const roleTitle = ROLE_LABELS[user?.role] || user?.designation || "প্যানেল প্রোফাইল";
  const displayName = formData.name || user?.username || "ব্যবহারকারী";

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6 pb-10 animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#123628] via-[#175740] to-[#1C7D5A] px-6 py-6 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-white p-1 shadow-lg shrink-0 overflow-hidden border-2 border-[#EAB33C]/60">
              {formData.photo ? (
                <img
                  src={formData.photo}
                  alt={displayName}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <div className="w-full h-full rounded-xl bg-[#e8f5f0] flex items-center justify-center text-[#123628] font-bold text-2xl">
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[#EAB33C] text-[11px] font-bold mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {roleTitle}
              </span>
              <h1 className="text-xl md:text-2xl font-bold truncate">{displayName}</h1>
              {currentMadrasa?.name && (
                <p className="text-xs text-emerald-100/85 mt-0.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#EAB33C]" />
                  {currentMadrasa.name}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile & Signature Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-8 bg-surface border border-border rounded-2xl p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-fg-main">প্রোফাইল ও ডিজিটাল স্বাক্ষর</h2>
              <p className="text-xs text-fg-muted">
                আপনার নাম, যোগাযোগের তথ্য এবং অফিসিয়াল ডকুমেন্টের স্বাক্ষর হালনাগাদ করুন
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#e8f5f0] hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white text-xs font-bold cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              ছবি আপলোড
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePhotoUpload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-fg-muted block mb-1">পূর্ণ নাম</label>
              <div className="relative">
                <User className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">মোবাইল নম্বর</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">ইমেইল</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
                />
              </div>
            </div>
          </div>

          <SignatureField
            label="অফিসিয়াল স্বাক্ষর (Personal Signature)"
            description="ভাউচার, পে-স্লিপ ও প্রশাসনিক রিপোর্টে ব্যবহারের জন্য আপনার স্বাক্ষর সংরক্ষণ করুন।"
            value={formData.signature}
            onChange={(sig) => setFormData((prev) => ({ ...prev, signature: sig }))}
          />

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              প্রোফাইল ও স্বাক্ষর সংরক্ষণ করুন
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className="lg:col-span-4 bg-surface border border-border rounded-2xl p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h2 className="text-base font-bold text-fg-main flex items-center gap-2">
              <Key className="w-4 h-4 text-[#1C7D5A]" />
              পাসওয়ার্ড পরিবর্তন
            </h2>
            <button
              type="button"
              onClick={() => setShowPasswords(!showPasswords)}
              className="text-xs font-semibold text-fg-muted hover:text-fg-main flex items-center gap-1 cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted block mb-1">বর্তমান পাসওয়ার্ড</label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={passwordForm.currentPassword}
              onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted block mb-1">নতুন পাসওয়ার্ড</label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              minLength={6}
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-fg-muted block mb-1">নিশ্চিত করুন</label>
            <input
              type={showPasswords ? "text" : "password"}
              required
              value={passwordForm.confirmPassword}
              onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>

          <button
            type="submit"
            disabled={changingPassword}
            className="w-full py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {changingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            পাসওয়ার্ড আপডেট করুন
          </button>
        </form>
      </div>
    </div>
  );
};

export default PanelProfilePage;
