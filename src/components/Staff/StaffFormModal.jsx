import { useState, useEffect } from "react";
import {
  X,
  User,
  Upload,
  Check,
  Loader2,
  Plus,
  Info,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { compressImageFile } from "../../utils/admissionHelpers";

const ROLE_OPTIONS = [
  { value: "teacher", label: "শিক্ষক (Teacher)" },
  { value: "talimat", label: "তালিমাত (Talimat)" },
  { value: "accountant", label: "হিসাবরক্ষক (Accountant)" },
  { value: "mohtamim", label: "মুহতামিম (Mohtamim)" },
  { value: "staff", label: "স্টাফ (Staff)" },
];

const formatDateInput = (val) => {
  if (!val) return "";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};

const StaffFormModal = ({
  initialStaff = null,
  designations = [],
  onQuickAddDesignation,
  onClose,
  onSaved,
}) => {
  const editId = initialStaff?.id || initialStaff?._id || null;
  const isEdit = Boolean(editId);
  const [sameAddress, setSameAddress] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(isEdit);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [form, setForm] = useState({
    photo: "",
    name: "",
    gender: "Male",
    bloodGroup: "",
    phone: "",
    email: "",
    dob: "",
    role: "teacher",
    designation: "",
    designation_id: "",
    joinDate: new Date().toISOString().slice(0, 10),
    totalExperience: "",
    qualification: "",
    presentAddress: "",
    permanentAddress: "",
    // Preserved silently during edit so existing data stays intact
    employeeID: "",
    status: "Active",
  });

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    setLoadingDetail(true);
    axiosInstance
      .get(`/v1/staff/${editId}`)
      .then((res) => {
        if (!active || !res.data?.success) return;
        const emp = res.data.data;
        const present = emp.presentAddress || emp.address || "";
        const permanent = emp.permanentAddress || present;
        setForm({
          photo: emp.photo || "",
          name: emp.name || "",
          gender: emp.gender || "Male",
          bloodGroup: emp.bloodGroup || "",
          phone: emp.phone || "",
          email: emp.email || "",
          dob: formatDateInput(emp.dob),
          role: String(emp.role || "staff").toLowerCase(),
          designation: emp.designation || "",
          designation_id: emp.designation_id ? String(emp.designation_id) : "",
          joinDate: formatDateInput(emp.joinDate) || new Date().toISOString().slice(0, 10),
          totalExperience: emp.totalExperience || "",
          qualification: emp.qualification || "",
          presentAddress: present,
          permanentAddress: permanent,
          employeeID: emp.employeeID || "",
          status: String(emp.status || "Active").toLowerCase() === "inactive" ? "Inactive" : "Active",
        });
        if (present && present === permanent) {
          setSameAddress(true);
        }
      })
      .catch(() => {
        toast.error("স্টাফের বিস্তারিত তথ্য লোড করা যায়নি");
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [editId, isEdit]);

  const setField = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 420,
        maxHeight: 420,
        quality: 0.78,
      });
      setField("photo", compressed);
      toast.success("ছবি প্রস্তুত হয়েছে");
    } catch (err) {
      toast.error(err.message || "ছবি আপলোড ব্যর্থ হয়েছে");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleDesignationSelect = (value) => {
    const matched = designations.find(
      (d) => String(d.id || d._id) === String(value) || d.name === value
    );
    if (matched) {
      setForm((p) => ({
        ...p,
        designation_id: String(matched.id || matched._id),
        designation: matched.name || matched.title || "",
      }));
    } else {
      setForm((p) => ({ ...p, designation_id: "", designation: "" }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("পূর্ণ নাম লিখুন");
    if (!form.gender) return toast.error("লিঙ্গ নির্বাচন করুন");
    if (!form.phone.trim()) return toast.error("মোবাইল নম্বর লিখুন");
    if (!form.role) return toast.error("ভূমিকা (Role) নির্বাচন করুন");
    if (!form.designation.trim()) return toast.error("পদবী নির্বাচন করুন");
    if (!form.joinDate) return toast.error("যোগদানের তারিখ নির্বাচন করুন");

    setSaving(true);
    try {
      const cleanPresent = String(form.presentAddress || "").trim();
      const cleanPermanent = sameAddress
        ? cleanPresent
        : String(form.permanentAddress || cleanPresent).trim();

      const payload = {
        ...(form.employeeID ? { employeeID: form.employeeID.trim() } : {}),
        name: form.name.trim(),
        gender: form.gender,
        bloodGroup: String(form.bloodGroup || "").trim() || null,
        phone: form.phone.trim(),
        email: String(form.email || "").trim() || null,
        dob: form.dob || null,
        role: form.role,
        designation: form.designation.trim(),
        designation_id: form.designation_id ? Number(form.designation_id) || null : null,
        joinDate: form.joinDate,
        totalExperience: String(form.totalExperience || "").trim() || null,
        qualification: String(form.qualification || "").trim() || null,
        presentAddress: cleanPresent || null,
        permanentAddress: cleanPermanent || null,
        address: cleanPresent || cleanPermanent || null,
        photo: form.photo || null,
        status: form.status || "Active",
      };

      const res = isEdit
        ? await axiosInstance.put(`/v1/staff/${editId}`, payload)
        : await axiosInstance.post("/v1/staff", payload);

      if (res.data?.success) {
        toast.success(
          res.data.message ||
          (isEdit ? "স্টাফের তথ্য আপডেট হয়েছে!" : "নতুন স্টাফ সফলভাবে যুক্ত হয়েছে!")
        );
        onSaved();
      }
    } catch (err) {
      console.error("Staff save failed:", err.response?.data || err);
      toast.error(err.response?.data?.message || "তথ্য সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[125] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white rounded-[8px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] via-[#175c43] to-[#1C7D5A] flex items-center justify-between shrink-0">
          <div className="text-white">
            <h2 className="text-base sm:text-lg font-extrabold">
              {isEdit ? "স্টাফের তথ্য আপডেট করুন" : "নতুন শিক্ষক / স্টাফ যোগ করুন"}
            </h2>

          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single Clean Form Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {loadingDetail ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A]" />
              <p className="text-xs font-bold">তথ্য লোড হচ্ছে...</p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Profile Photo */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#f4f7f5] border border-slate-100">
                <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                  {form.photo ? (
                    <img src={form.photo} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-7 h-7 text-slate-300" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-extrabold text-[#123628]">প্রোফাইল ছবি (ঐচ্ছিক)</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    JPG, PNG বা WEBP ছবি আপলোড করলে স্বয়ংক্রিয়ভাবে কম্প্রেস হয়ে যাবে।
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <label className="px-3.5 py-1.5 rounded-lg bg-[#1C7D5A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#166649]">
                      {uploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      ছবি আপলোড
                      <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                    </label>
                    {form.photo && (
                      <button
                        type="button"
                        onClick={() => setField("photo", "")}
                        className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer hover:bg-rose-50"
                      >
                        সরান
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Core Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Field label="পূর্ণ নাম" required>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="স্টাফের পূর্ণ নাম"
                    className={inputCls}
                  />
                </Field>

                <Field label="লিঙ্গ" required>
                  <select
                    value={form.gender}
                    onChange={(e) => setField("gender", e.target.value)}
                    className={inputCls}
                  >
                    <option value="Male">পুরুষ (Male)</option>
                    <option value="Female">মহিলা (Female)</option>
                    <option value="Other">অন্যান্য (Other)</option>
                  </select>
                </Field>

                <Field label="রক্তের গ্রুপ">
                  <select
                    value={form.bloodGroup}
                    onChange={(e) => setField("bloodGroup", e.target.value)}
                    className={inputCls}
                  >
                    <option value="">নির্বাচন করুন</option>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="মোবাইল নম্বর" required>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setField("phone", e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className={inputCls}
                  />
                </Field>

                <Field label="ইমেইল (ঐচ্ছিক)">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setField("email", e.target.value)}
                    placeholder="example@mail.com"
                    className={inputCls}
                  />
                </Field>

                <Field label="জন্ম তারিখ">
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setField("dob", e.target.value)}
                    className={inputCls}
                  />
                </Field>

                <Field label="ভূমিকা (Role)" required>
                  <select
                    value={form.role}
                    onChange={(e) => setField("role", e.target.value)}
                    className={inputCls}
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="পদবী" required>
                  <div className="flex gap-2">
                    <select
                      value={form.designation_id || form.designation}
                      onChange={(e) => handleDesignationSelect(e.target.value)}
                      className={`${inputCls} flex-1 min-w-0`}
                    >
                      <option value="">পদবী নির্বাচন করুন</option>
                      {designations.map((d) => (
                        <option key={d.id || d._id} value={String(d.id || d._id)}>
                          {d.name || d.title}
                        </option>
                      ))}
                    </select>
                    {onQuickAddDesignation && (
                      <button
                        type="button"
                        onClick={onQuickAddDesignation}
                        title="নতুন পদবী যোগ করুন"
                        className="px-3 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] hover:bg-[#1C7D5A] hover:text-white border border-[#1C7D5A]/30 transition-colors cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </Field>

                <Field label="যোগদানের তারিখ" required>
                  <input
                    type="date"
                    value={form.joinDate}
                    onChange={(e) => setField("joinDate", e.target.value)}
                    className={inputCls}
                  />
                </Field>

                <Field label="অভিজ্ঞতা">
                  <input
                    type="text"
                    value={form.totalExperience}
                    onChange={(e) => setField("totalExperience", e.target.value)}
                    placeholder="যেমন: ৫ বছর"
                    className={inputCls}
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field label="শিক্ষাগত যোগ্যতা">
                    <input
                      type="text"
                      value={form.qualification}
                      onChange={(e) => setField("qualification", e.target.value)}
                      placeholder="যেমন: দাওরায়ে হাদিস / কামিল / এমএ"
                      className={inputCls}
                    />
                  </Field>
                </div>
              </div>

              {/* Addresses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="বর্তমান ঠিকানা">
                  <textarea
                    rows={2}
                    value={form.presentAddress}
                    onChange={(e) => {
                      const v = e.target.value;
                      setForm((p) => ({
                        ...p,
                        presentAddress: v,
                        ...(sameAddress ? { permanentAddress: v } : {}),
                      }));
                    }}
                    placeholder="বর্তমান ঠিকানা লিখুন"
                    className={`${inputCls} resize-none`}
                  />
                </Field>
                <div>
                  <Field label="স্থায়ী ঠিকানা">
                    <textarea
                      rows={2}
                      value={form.permanentAddress}
                      onChange={(e) => {
                        if (sameAddress) setSameAddress(false);
                        setField("permanentAddress", e.target.value);
                      }}
                      placeholder="স্থায়ী ঠিকানা লিখুন"
                      className={`${inputCls} resize-none`}
                    />
                  </Field>
                  <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAddress}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSameAddress(checked);
                        if (checked) setField("permanentAddress", form.presentAddress);
                      }}
                      className="accent-[#1C7D5A] rounded"
                    />
                    বর্তমান ঠিকানার অনুরূপ
                  </label>
                </div>
              </div>

              {/* Helpful default password / payroll notice */}
              {!isEdit && (
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-[11px] font-semibold text-[#123628]">
                  <Info className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                  <span>
                    এমপ্লয়ী আইডি স্বয়ংক্রিয়ভাবে তৈরি হবে এবং পোর্টাল লগইনের ডিফল্ট পাসওয়ার্ড{" "}
                    <strong className="font-black">123456</strong> সেট থাকবে। বেতন কাঠামো ও পেমেন্ট তথ্য{" "}
                    <strong className="font-black">“বেতন প্রদান”</strong> মেনু থেকে নির্ধারণ করতে পারবেন।
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={saving || loadingDetail}
            className="px-5 py-3 rounded-[8px] bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {isEdit ? "আপডেট করুন" : "স্টাফ সংরক্ষণ করুন"}
          </button>
        </div>
      </form>
    </div>
  );
};

const inputCls =
  "w-full px-3.5 py-2 text-sm font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all";

const Field = ({ label, required = false, children }) => (
  <div>
    <label className="block text-xs font-bold text-slate-600 mb-1.5">
      {label} {required && <span className="text-rose-500">*</span>}
    </label>
    {children}
  </div>
);

export default StaffFormModal;
