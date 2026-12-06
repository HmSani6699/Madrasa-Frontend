import { useState, useEffect, useCallback } from "react";
import {
  User,
  Lock,
  Save,
  Globe,
  ShieldCheck,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  AlertCircle,
  Mail,
  Phone,
  AtSign,
  Camera,
  Link as LinkIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import adminService from "../../services/adminService";
import { useAuth } from "../../context/AuthContext";
import { compressImageFile } from "../../utils/imageUpload";
import SignatureField from "../../components/SignatureField";

const readFileFallback = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("ছবি পড়া সম্ভব হয়নি।"));
    reader.readAsDataURL(file);
  });

const Settings = () => {
  const { user, refreshUserSession } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState("");
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [profileData, setProfileData] = useState({
    name: user?.name || user?.username || "",
    username: user?.username || "",
    email: user?.email || "",
    phone: user?.phone || "",
    avatar: user?.avatar || user?.photo || "",
    signature: user?.signature || "",
    role: user?.role || "super_admin",
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [systemData, setSystemData] = useState({
    siteName: "মাদ্রাসা সেবা (Madrasa Sheba)",
    supportEmail: "support@madrasasheba.com",
    supportPhone: "+8801700000000",
    maintenanceMode: false,
    registrationOpen: true,
    defaultTrialDays: 14,
  });

  const fetchSettings = useCallback(async () => {
    try {
      setInitialLoading(true);
      setErrorMsg("");
      const res = await adminService.getSettings();
      if (res?.success && res?.data) {
        const { profile, system } = res.data;
        if (profile) {
          setAvatarLoadError(false);
          setProfileData({
            name: profile.name || "",
            username: profile.username || "",
            email: profile.email || "",
            phone: profile.phone || "",
            avatar: profile.avatar || "",
            signature: profile.signature || "",
            role: profile.role || "super_admin",
          });
        }
        if (system) {
          setSystemData({
            siteName: system.siteName || "মাদ্রাসা সেবা (Madrasa Sheba)",
            supportEmail: system.supportEmail || "",
            supportPhone: system.supportPhone || "",
            maintenanceMode: Boolean(system.maintenanceMode),
            registrationOpen: system.registrationOpen !== false,
            defaultTrialDays: Number(system.defaultTrialDays ?? 14),
          });
        }
      } else {
        setErrorMsg(res?.message || "সেটিংস তথ্য লোড করা যায়নি।");
      }
    } catch (err) {
      console.error("Failed to fetch super admin settings:", err);
      setErrorMsg(
        err?.response?.data?.message || "সেটিংস তথ্য লোড করতে সমস্যা হয়েছে।"
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const persistProfileAvatar = async (nextAvatar, successText) => {
    const effectiveName = (profileData.name || profileData.username || "Super Admin").trim();
    const res = await adminService.updateSuperAdminProfile({
      name: effectiveName,
      username: (profileData.username || "").trim(),
      phone: (profileData.phone || "").trim(),
      avatar: nextAvatar,
      signature: profileData.signature || "",
    });
    if (!res?.success) {
      throw new Error(res?.message || "প্রোফাইল ছবি আপডেট করা যায়নি।");
    }
    if (res.data) {
      setProfileData((prev) => ({ ...prev, ...res.data }));
    }
    await refreshUserSession();
    toast.success(successText || res.message || "প্রোফাইল ছবি আপডেট হয়েছে।");
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previousAvatar = profileData.avatar;

    try {
      setUploadingAvatar(true);
      setAvatarLoadError(false);

      let dataUrl = "";
      try {
        dataUrl = await compressImageFile(file, {
          maxWidth: 400,
          maxHeight: 400,
          quality: 0.85,
          maxBytes: 150 * 1024,
        });
      } catch (compressErr) {
        if (file.type && !file.type.startsWith("image/")) {
          throw compressErr;
        }
        if (file.size > 2 * 1024 * 1024) {
          throw new Error("ছবির সাইজ ২ মেগাবাইটের কম হতে হবে।");
        }
        dataUrl = await readFileFallback(file);
      }

      if (!dataUrl || !String(dataUrl).startsWith("data:image/")) {
        throw new Error("অনুগ্রহ করে একটি বৈধ ইমেজ ফাইল নির্বাচন করুন।");
      }

      setProfileData((prev) => ({ ...prev, avatar: dataUrl }));
      await persistProfileAvatar(dataUrl, "প্রোফাইল ছবি সফলভাবে সেট করা হয়েছে।");
    } catch (err) {
      setProfileData((prev) => ({ ...prev, avatar: previousAvatar }));
      toast.error(
        err?.response?.data?.message || err?.message || "ছবি সেট করতে সমস্যা হয়েছে।"
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleApplyAvatarUrl = async () => {
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) {
      toast.error("অনুগ্রহ করে একটি বৈধ ছবির লিংক দিন।");
      return;
    }

    const isValidUrl =
      /^https?:\/\/.+/i.test(trimmed) ||
      trimmed.startsWith("/") ||
      trimmed.startsWith("data:image/");

    if (!isValidUrl) {
      toast.error("ছবির লিংক http:// বা https:// দিয়ে শুরু হতে হবে।");
      return;
    }

    const previousAvatar = profileData.avatar;

    try {
      setUploadingAvatar(true);
      setAvatarLoadError(false);
      setProfileData((prev) => ({ ...prev, avatar: trimmed }));
      await persistProfileAvatar(trimmed, "প্রোফাইল ছবি সফলভাবে সেট করা হয়েছে।");
      setShowUrlInput(false);
      setAvatarUrlInput("");
    } catch (err) {
      setProfileData((prev) => ({ ...prev, avatar: previousAvatar }));
      toast.error(
        err?.response?.data?.message || err?.message || "ছবির লিংক সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    const previousAvatar = profileData.avatar;

    try {
      setUploadingAvatar(true);
      setAvatarLoadError(false);
      setProfileData((prev) => ({ ...prev, avatar: "" }));
      await persistProfileAvatar("", "প্রোফাইল ছবি সরানো হয়েছে।");
    } catch (err) {
      setProfileData((prev) => ({ ...prev, avatar: previousAvatar }));
      toast.error(
        err?.response?.data?.message || err?.message || "ছবি মুছতে সমস্যা হয়েছে।"
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!String(profileData.name || "").trim()) {
      toast.error("অনুগ্রহ করে আপনার নাম লিখুন।");
      return;
    }

    try {
      setSaving(true);
      const res = await adminService.updateSuperAdminProfile({
        name: String(profileData.name || "").trim(),
        username: String(profileData.username || "").trim(),
        phone: String(profileData.phone || "").trim(),
        avatar: profileData.avatar,
        signature: profileData.signature || "",
      });

      if (!res?.success) {
        toast.error(res?.message || "প্রোফাইল আপডেট করতে সমস্যা হয়েছে।");
        return;
      }

      if (res.data) {
        setProfileData((prev) => ({ ...prev, ...res.data }));
      }
      await refreshUserSession();
      toast.success(res.message || "প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে।");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "প্রোফাইল আপডেট করতে সমস্যা হয়েছে।"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordData.currentPassword || !passwordData.newPassword) {
      toast.error("বর্তমান ও নতুন পাসওয়ার্ড দিন।");
      return;
    }
    if (passwordData.newPassword.length < 6) {
      toast.error("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মেলেনি।");
      return;
    }

    try {
      setSaving(true);
      const res = await adminService.changeSuperAdminPassword(passwordData);
      if (res?.success) {
        setPasswordData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        toast.success(res.message || "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSystem = async (e) => {
    e.preventDefault();
    if (!systemData.siteName.trim()) {
      toast.error("সাইটের নাম আবশ্যক।");
      return;
    }

    try {
      setSaving(true);
      const res = await adminService.updateSystemSettings({
        ...systemData,
        siteName: systemData.siteName.trim(),
      });
      if (res?.success) {
        toast.success(res.message || "সিস্টেম সেটিংস সংরক্ষণ করা হয়েছে।");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "সিস্টেম সেটিংস সংরক্ষণ ব্যর্থ হয়েছে।"
      );
    } finally {
      setSaving(false);
    }
  };

  const avatarInitial = (profileData.name || profileData.username || "S")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface border border-border rounded-2xl p-5 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#123628] dark:text-[#6ee7b7] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1C7D5A] dark:text-[#EAB33C]" />
            সুপার অ্যাডমিন কনফিগারেশন
          </div>
          <h1 className="text-2xl font-extrabold text-[#123628] dark:text-fg-main">
            অ্যাকাউন্ট ও সিস্টেম সেটিংস
          </h1>
          <p className="text-fg-muted text-sm mt-0.5">
            আপনার ব্যক্তিগত প্রোফাইল, পাসওয়ার্ড নিরাপত্তা এবং গ্লোবাল SaaS প্ল্যাটফর্ম সেটিংস পরিচালনা করুন।
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSettings}
          disabled={initialLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-background hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-fg-main transition-colors cursor-pointer self-start md:self-center disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${initialLoading ? "animate-spin" : ""}`} />
          রিফ্রেশ
        </button>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/50 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchSettings}
            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden flex flex-col md:flex-row min-h-[560px]">
        {/* Sidebar Tabs */}
        <div className="w-full md:w-68 bg-slate-50/70 dark:bg-background/60 border-b md:border-b-0 md:border-r border-border p-4 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === "profile"
                ? "bg-[#123628] text-white shadow-sm dark:bg-[#1C7D5A]"
                : "text-fg-muted hover:bg-surface hover:text-fg-main"
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            প্রোফাইল সেটিংস
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === "security"
                ? "bg-[#123628] text-white shadow-sm dark:bg-[#1C7D5A]"
                : "text-fg-muted hover:bg-surface hover:text-fg-main"
            }`}
          >
            <Lock className="w-4 h-4 shrink-0" />
            পাসওয়ার্ড ও নিরাপত্তা
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === "system"
                ? "bg-[#123628] text-white shadow-sm dark:bg-[#1C7D5A]"
                : "text-fg-muted hover:bg-surface hover:text-fg-main"
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" />
            সিস্টেম প্রেফারেন্স
          </button>

          {/* Account Badge Card */}
          <div className="hidden md:block mt-6 pt-5 border-t border-border">
            <div className="rounded-xl bg-[#e8f5f0]/70 dark:bg-[#1C7D5A]/15 border border-[#1C7D5A]/20 p-3.5 space-y-1.5">
              <p className="text-[11px] font-bold text-[#1C7D5A] dark:text-[#EAB33C] uppercase tracking-wider">
                অ্যাক্সেস লেভেল
              </p>
              <p className="text-sm font-extrabold text-[#123628] dark:text-fg-main">
                {profileData.role === "super_admin" ? "Super Admin" : profileData.role}
              </p>
              <p className="text-[11px] text-fg-muted truncate">
                {profileData.email || profileData.username || "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-6 md:p-8">
          {initialLoading ? (
            <div className="max-w-xl space-y-5">
              <div className="h-7 w-48 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
              <div className="h-20 w-full bg-slate-100 dark:bg-slate-800/70 rounded-2xl animate-pulse" />
              <div className="h-11 w-full bg-slate-100 dark:bg-slate-800/70 rounded-xl animate-pulse" />
              <div className="h-11 w-full bg-slate-100 dark:bg-slate-800/70 rounded-xl animate-pulse" />
              <div className="h-11 w-full bg-slate-100 dark:bg-slate-800/70 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {/* Profile Tab */}
              {activeTab === "profile" && (
                <form
                  onSubmit={handleSaveProfile}
                  className="max-w-xl space-y-6 animate-fade-in"
                >
                  <div>
                    <h3 className="text-lg font-extrabold text-[#123628] dark:text-fg-main">
                      প্রোফাইল তথ্য
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5">
                      আপনার নাম, ইউজারনেম, মোবাইল নম্বর এবং প্রোফাইল ছবি আপডেট করুন।
                    </p>
                  </div>

                  {/* Avatar Upload */}
                  <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-background/60 border border-border space-y-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <input
                        id="superadmin-avatar-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        disabled={uploadingAvatar}
                        className="sr-only"
                      />

                      <label
                        htmlFor="superadmin-avatar-upload"
                        title="ছবি পরিবর্তন করতে ক্লিক করুন"
                        className="relative w-20 h-20 rounded-2xl overflow-hidden cursor-pointer group shrink-0 border-2 border-[#1C7D5A]/30 shadow-sm"
                      >
                        {profileData.avatar && !avatarLoadError ? (
                          <img
                            src={profileData.avatar}
                            alt={profileData.name || "Avatar"}
                            onError={() => setAvatarLoadError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#123628] to-[#1C7D5A] flex items-center justify-center text-white text-2xl font-extrabold">
                            {avatarInitial}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          {uploadingAvatar ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <Camera className="w-5 h-5" />
                          )}
                        </div>
                      </label>

                      <div className="space-y-2 flex-1 min-w-[200px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor="superadmin-avatar-upload"
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#e8f5f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7] dark:hover:bg-[#1C7D5A] dark:hover:text-white text-xs font-bold transition-colors cursor-pointer ${
                              uploadingAvatar ? "opacity-60 pointer-events-none" : ""
                            }`}
                          >
                            {uploadingAvatar ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            {uploadingAvatar ? "আপলোড হচ্ছে..." : "ছবি পরিবর্তন করুন"}
                          </label>

                          <button
                            type="button"
                            onClick={() => setShowUrlInput((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-slate-100 dark:hover:bg-slate-800 text-fg-main text-xs font-bold transition-colors cursor-pointer"
                          >
                            <LinkIcon className="w-3.5 h-3.5" />
                            URL দিয়ে সেট করুন
                          </button>

                          {profileData.avatar && (
                            <button
                              type="button"
                              disabled={uploadingAvatar}
                              onClick={handleRemoveAvatar}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              মুছুন
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-fg-muted">
                          PNG, JPG বা WebP ছবি নির্বাচন করলেই স্বয়ংক্রিয়ভাবে সেভ হবে।
                        </p>
                        {avatarLoadError && profileData.avatar && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                            প্রদত্ত ছবির লিংকটি লোড করা যায়নি; অনুগ্রহ করে বৈধ ইমেজ ফাইল বা সরাসরি ইমেজ URL দিন।
                          </p>
                        )}
                      </div>
                    </div>

                    {showUrlInput && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                        <input
                          type="url"
                          value={avatarUrlInput}
                          onChange={(e) => setAvatarUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleApplyAvatarUrl();
                            }
                          }}
                          placeholder="https://example.com/avatar.jpg"
                          className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-border bg-surface text-fg-main outline-none focus:border-[#1C7D5A]"
                        />
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={handleApplyAvatarUrl}
                          className="px-4 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          সেট করুন
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-main mb-1.5">
                        পূর্ণ নাম <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                          placeholder="আপনার পূর্ণ নাম"
                          value={profileData.name}
                          onChange={(e) =>
                            setProfileData({ ...profileData, name: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-fg-main mb-1.5">
                          ইউজারনেম
                        </label>
                        <div className="relative">
                          <AtSign className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                            placeholder="username"
                            value={profileData.username}
                            onChange={(e) =>
                              setProfileData({
                                ...profileData,
                                username: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-fg-main mb-1.5">
                          মোবাইল নম্বর
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                            placeholder="+88017XXXXXXXX"
                            value={profileData.phone}
                            onChange={(e) =>
                              setProfileData({ ...profileData, phone: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-fg-main mb-1.5">
                        ইমেইল ঠিকানা
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-border bg-slate-100/80 dark:bg-slate-800/60 text-fg-muted outline-none cursor-not-allowed"
                          value={profileData.email}
                          disabled
                        />
                      </div>
                      <p className="text-[11px] text-fg-muted mt-1">
                        নিরাপত্তার স্বার্থে ইমেইল ঠিকানা এখান থেকে পরিবর্তন করা যায় না।
                      </p>
                    </div>

                    <SignatureField
                      compact
                      isAdmin
                      label="সুপার অ্যাডমিন স্বাক্ষর (Super Admin Signature)"
                      description="সিস্টেম অনুমোদন ও অফিসিয়াল ডকুমেন্টের জন্য স্বাক্ষর যুক্ত করুন।"
                      value={profileData.signature}
                      onChange={(sig) =>
                        setProfileData((prev) => ({ ...prev, signature: sig }))
                      }
                    />
                  </div>

                  <div className="pt-5 border-t border-border flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || uploadingAvatar}
                      className="bg-[#1C7D5A] hover:bg-[#123628] text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-[#1C7D5A]/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          সংরক্ষণ হচ্ছে...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          প্রোফাইল সংরক্ষণ করুন
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Security Tab */}
              {activeTab === "security" && (
                <form
                  onSubmit={handleChangePassword}
                  className="max-w-xl space-y-6 animate-fade-in"
                >
                  <div>
                    <h3 className="text-lg font-extrabold text-[#123628] dark:text-fg-main">
                      পাসওয়ার্ড ও নিরাপত্তা
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5">
                      আপনার সুপার অ্যাডমিন অ্যাকাউন্ট সুরক্ষিত রাখতে শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।
                    </p>
                  </div>

                  <div className="space-y-4">
                    {[
                      {
                        key: "currentPassword",
                        showKey: "current",
                        label: "বর্তমান পাসওয়ার্ড",
                        placeholder: "বর্তমান পাসওয়ার্ড লিখুন",
                      },
                      {
                        key: "newPassword",
                        showKey: "new",
                        label: "নতুন পাসওয়ার্ড",
                        placeholder: "কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড",
                      },
                      {
                        key: "confirmPassword",
                        showKey: "confirm",
                        label: "নতুন পাসওয়ার্ড নিশ্চিত করুন",
                        placeholder: "নতুন পাসওয়ার্ডটি পুনরায় লিখুন",
                      },
                    ].map((field) => (
                      <div key={field.key}>
                        <label className="block text-xs font-bold text-fg-main mb-1.5">
                          {field.label}
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPasswords[field.showKey] ? "text" : "password"}
                            required
                            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                            placeholder={field.placeholder}
                            value={passwordData[field.key]}
                            onChange={(e) =>
                              setPasswordData({
                                ...passwordData,
                                [field.key]: e.target.value,
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setShowPasswords((prev) => ({
                                ...prev,
                                [field.showKey]: !prev[field.showKey],
                              }))
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg-main cursor-pointer"
                          >
                            {showPasswords[field.showKey] ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-5 border-t border-border flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || uploadingAvatar}
                      className="bg-[#1C7D5A] hover:bg-[#123628] text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-[#1C7D5A]/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          আপডেট হচ্ছে...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          পাসওয়ার্ড পরিবর্তন করুন
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* System Preferences Tab */}
              {activeTab === "system" && (
                <form
                  onSubmit={handleSaveSystem}
                  className="max-w-xl space-y-6 animate-fade-in"
                >
                  <div>
                    <h3 className="text-lg font-extrabold text-[#123628] dark:text-fg-main">
                      সিস্টেম প্রেফারেন্স
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5">
                      গ্লোবাল প্ল্যাটফর্মের নাম, সাপোর্ট যোগাযোগ এবং রেজিস্ট্রেশন নিয়ন্ত্রণ করুন।
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-main mb-1.5">
                        সাইটের নাম (Site Title)
                      </label>
                      <input
                        type="text"
                        required
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                        value={systemData.siteName}
                        onChange={(e) =>
                          setSystemData({ ...systemData, siteName: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-fg-main mb-1.5">
                          সাপোর্ট ইমেইল
                        </label>
                        <input
                          type="email"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                          value={systemData.supportEmail}
                          onChange={(e) =>
                            setSystemData({
                              ...systemData,
                              supportEmail: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-fg-main mb-1.5">
                          সাপোর্ট হটলাইন
                        </label>
                        <input
                          type="text"
                          className="w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                          value={systemData.supportPhone}
                          onChange={(e) =>
                            setSystemData({
                              ...systemData,
                              supportPhone: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-fg-main mb-1.5">
                        ডিফল্ট ট্রায়াল সময়কাল (দিন)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        className="w-full sm:w-48 px-4 py-2.5 text-sm rounded-xl border border-border bg-background text-fg-main outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
                        value={systemData.defaultTrialDays}
                        onChange={(e) =>
                          setSystemData({
                            ...systemData,
                            defaultTrialDays: Number(e.target.value),
                          })
                        }
                      />
                    </div>

                    <hr className="border-border" />

                    <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-border bg-background/50">
                      <div>
                        <p className="text-sm font-bold text-fg-main">
                          মেইনটেন্যান্স মোড (Maintenance Mode)
                        </p>
                        <p className="text-xs text-fg-muted">
                          চালু করলে নন-অ্যাডমিন ব্যবহারকারীদের অ্যাক্সেস সাময়িকভাবে সীমিত থাকবে।
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={systemData.maintenanceMode}
                          onChange={(e) =>
                            setSystemData({
                              ...systemData,
                              maintenanceMode: e.target.checked,
                            })
                          }
                        />
                        <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1C7D5A]" />
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-border bg-background/50">
                      <div>
                        <p className="text-sm font-bold text-fg-main">
                          নতুন মাদ্রাসা নিবন্ধন অনুমোদন
                        </p>
                        <p className="text-xs text-fg-muted">
                          পাবলিক ডেমো/নতুন টেন্যান্ট নিবন্ধন চালু বা বন্ধ রাখুন।
                        </p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={systemData.registrationOpen}
                          onChange={(e) =>
                            setSystemData({
                              ...systemData,
                              registrationOpen: e.target.checked,
                            })
                          }
                        />
                        <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1C7D5A]" />
                      </label>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-border flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || uploadingAvatar}
                      className="bg-[#1C7D5A] hover:bg-[#123628] text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-[#1C7D5A]/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          সংরক্ষণ হচ্ছে...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          সিস্টেম সেটিংস সংরক্ষণ করুন
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
