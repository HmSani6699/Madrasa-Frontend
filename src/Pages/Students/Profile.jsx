import { useEffect, useState } from "react";
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  Edit3,
  Save,
  X,
  Key,
  Eye,
  EyeOff,
  Building2,
  Upload,
  Loader2,
  LogOut,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import authService from "../../services/authService";
import SignatureField from "../../components/SignatureField";
import { compressImageFile } from "../../utils/imageUpload";

const StudentProfile = () => {
  const { user, currentMadrasa, refreshUserSession, logout } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingSignature, setSavingSignature] = useState(false);
  const [activeTab, setActiveTab] = useState("bio");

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
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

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

  const handleSaveSignature = async (nextSig) => {
    try {
      setSavingSignature(true);
      const res = await authService.updateProfile({ signature: nextSig });
      if (res?.success) {
        await refreshUserSession?.();
        toast.success(nextSig ? "স্বাক্ষর সংরক্ষণ করা হয়েছে" : "স্বাক্ষর মুছে ফেলা হয়েছে");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "স্বাক্ষর সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSavingSignature(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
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
        setIsEditing(false);
        toast.success(res.message || "প্রোফাইল ও স্বাক্ষর সংরক্ষণ হয়েছে");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "প্রোফাইল আপডেট ব্যর্থ হয়েছে");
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
        toast.success(res.message || "পাসওয়ার্ড পরিবর্তন হয়েছে");
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি");
    } finally {
      setChangingPassword(false);
    }
  };

  const displayName = formData.name || user?.username || "শিক্ষার্থী";

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#123628] via-[#175740] to-[#1C7D5A] px-6 py-6 md:px-8 text-white">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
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
                  শিক্ষার্থী প্রোফাইল
                </span>
                <h1 className="text-xl md:text-2xl font-bold truncate">{displayName}</h1>
                <p className="text-xs text-emerald-100/85 mt-0.5 flex flex-wrap items-center gap-3">
                  {currentMadrasa?.name && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-[#EAB33C]" />
                      {currentMadrasa.name}
                    </span>
                  )}
                  {user?.username && <span>ইউজারনেম: {user.username}</span>}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("bio");
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAB33C] hover:bg-[#d9a22e] text-[#123628] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  তথ্য ও স্বাক্ষর সম্পাদনা
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setFormData({
                        name: user?.name || user?.username || "",
                        phone: user?.phone || "",
                        email: user?.email || "",
                        photo: user?.photo || user?.avatar || "",
                        signature: user?.signature || "",
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    বাতিল
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAB33C] hover:bg-[#d9a22e] text-[#123628] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    সংরক্ষণ করুন
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("bio")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
            activeTab === "bio"
              ? "bg-[#1C7D5A] text-white"
              : "bg-surface border border-border text-fg-muted hover:text-fg-main"
          }`}
        >
          <User className="w-4 h-4" />
          ব্যক্তিগত তথ্য ও স্বাক্ষর
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
            activeTab === "security"
              ? "bg-[#1C7D5A] text-white"
              : "bg-surface border border-border text-fg-muted hover:text-fg-main"
          }`}
        >
          <Key className="w-4 h-4" />
          নিরাপত্তা ও পাসওয়ার্ড
        </button>
        <button
          type="button"
          onClick={logout}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
          সাইন আউট
        </button>
      </div>

      {activeTab === "bio" && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-surface border border-border rounded-2xl p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div>
              <h2 className="text-base font-bold text-fg-main">শিক্ষার্থীর ব্যক্তিগত তথ্য ও স্বাক্ষর</h2>
              <p className="text-xs text-fg-muted">
                আপনার নাম, যোগাযোগের তথ্য, ছবি ও ডিজিটাল স্বাক্ষর সংরক্ষণ করুন
              </p>
            </div>
            {isEditing && (
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                ছবি পরিবর্তন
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
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">পূর্ণ নাম</label>
              <div className="relative">
                <User className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="text"
                  readOnly={!isEditing}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none ${
                    isEditing
                      ? "bg-background border-border text-fg-main focus:border-[#1C7D5A]"
                      : "bg-background/50 border-border/60 text-fg-main"
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">মোবাইল নম্বর</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="text"
                  readOnly={!isEditing}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none ${
                    isEditing
                      ? "bg-background border-border text-fg-main focus:border-[#1C7D5A]"
                      : "bg-background/50 border-border/60 text-fg-main"
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">ইমেইল</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
                <input
                  type="email"
                  readOnly={!isEditing}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none ${
                    isEditing
                      ? "bg-background border-border text-fg-main focus:border-[#1C7D5A]"
                      : "bg-background/50 border-border/60 text-fg-main"
                  }`}
                />
              </div>
            </div>
          </div>

          <SignatureField
            saving={savingSignature}
            label="শিক্ষার্থীর স্বাক্ষর (Student Signature)"
            description="ভর্তি ফরম, অ্যাডমিট কার্ড ও একাডেমিক আবেদনে ব্যবহারের জন্য আপনার স্বাক্ষর আঁকুন বা আপলোড করুন (সাথে সাথেই সংরক্ষণ হবে)।"
            value={formData.signature}
            onChange={(sig) => setFormData((prev) => ({ ...prev, signature: sig }))}
            onSave={handleSaveSignature}
          />

          {isEditing && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                পরিবর্তন সংরক্ষণ করুন
              </button>
            </div>
          )}
        </form>
      )}

      {activeTab === "security" && (
        <form
          onSubmit={handlePasswordSubmit}
          className="bg-surface border border-border rounded-2xl p-6 shadow-xs space-y-4 max-w-xl"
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
              {showPasswords ? "লুকান" : "দেখুন"}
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
            <label className="text-xs font-semibold text-fg-muted block mb-1">নতুন পাসওয়ার্ড নিশ্চিত করুন</label>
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
            className="px-5 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {changingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            পাসওয়ার্ড পরিবর্তন করুন
          </button>
        </form>
      )}
    </div>
  );
};

export default StudentProfile;
