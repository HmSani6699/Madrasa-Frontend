import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { compressImageFile } from "../../utils/imageUpload";
import {
  User,
  Users,
  Briefcase,
  GraduationCap,
  Building2,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Map,
  Lock,
  Facebook,
  Twitter,
  Linkedin,
  CreditCard,
  ShieldCheck,
  ShieldAlert,
  Heart,
  Droplets,
  Plus,
  ArrowLeft,
  ArrowRight,
  Save,
  CheckCircle2,
  ChevronDown,
  FileText,
  Upload,
  Image as ImageIcon,
  DollarSign,
} from "lucide-react";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import SelectInputField from "../../components/SelectInputField";
import InputField from "../../components/InputField";
import { useAuth } from "../../context/AuthContext";

const EMPLOYEE_TABS = [
  {
    id: "personal",
    step: 1,
    label: "Employee Info",
    subLabel: "Personal Details & Login",
  },
  {
    id: "academic",
    step: 2,
    label: "Academic & Social",
    subLabel: "Role, Qualification & Links",
  },
  {
    id: "payment",
    step: 3,
    label: "Payment & Salary",
    subLabel: "Payment Method & Compensation",
  },
];

/**
 * CreateEmployee Component
 * Multi-tab Staff/Employee registration and editing form.
 * Matches the institutional dark green theme and CreateAdmission tab flow.
 */
const CreateEmployee = () => {
  const navigate = useNavigate();
  const { user, refreshUserSession } = useAuth();
  const [activeTab, setActiveTab] = useState("personal");
  const [sameAsPresentAddress, setSameAsPresentAddress] = useState(false);
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const desigsRes = await axiosInstance.get("/v1/designations")
        if (desigsRes?.data?.success) setDesignations(desigsRes?.data?.data);
      } catch (err) {
        console.error("Error fetching dynamic data:", err);
      }
    };
    fetchData();
  }, []);
  // useEffect(() => {
  //   const fetchData = async () => {
  //     try {
  //       const [deptsRes, desigsRes] = await Promise.all([
  //         // axiosInstance.get("/v1/departments"),
  //         axiosInstance.get("/v1/designations")
  //       ]);

  //       console.log(desigsRes);


  //       // if (deptsRes.data.success) setDepartments(deptsRes.data.data);
  //       if (desigsRes?.data?.success) setDesignations(desigsRes?.data?.data);
  //     } catch (err) {
  //       console.error("Error fetching dynamic data:", err);
  //     }
  //   };
  //   fetchData();
  // }, []);

  const [formData, setFormData] = useState({
    // Academic Details
    role: "",
    joinDate: new Date().toISOString().split("T")[0],
    designation: "",
    department: "",
    qualification: "",
    totalExperience: "",

    // Employee Details
    employeeID: "",
    name: "",
    gender: "",
    bloodGroup: "",
    dob: "",
    phone: "",
    email: "",
    address: "",
    presentAddress: "",
    permanentAddress: "",
    photo: null,

    // Login Details
    password: "",
    confirmPassword: "",

    // Social Links
    facebook: "",
    twitter: "",
    linkedin: "",

    // Bank Details
    paymentMethod: "Mobile Banking", // Options: "Bank", "Mobile Banking", "None"
    bankName: "",
    holderName: "",
    bankBranch: "",
    bankAddress: "",
    ifscCode: "",
    accountNo: "",
    mobileMethods: ["Bkash"], // Options: "Bkash", "Nagad", "Rocket"
    mobileNumber: "",

    // Salary Details (Optional at Creation)
    basic_salary: "",
    house_rent: "",
    medical_allowance: "",
    transport_allowance: "",
    other_allowance: "",
  });

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 900,
        maxHeight: 900,
        quality: 0.82,
        maxBytes: 350 * 1024,
      });
      handleInputChange("photo", compressed);
    } catch (err) {
      toast.error(err?.message || "ছবি আপলোড করতে সমস্যা হয়েছে");
    }
  };

  const [searchParams] = useSearchParams();
  const editId = searchParams.get("id");

  const formatDateInput = (value) => {
    if (!value) return "";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().split("T")[0];
  };

  useEffect(() => {
    const fetchEmployee = async () => {
      if (!editId) return;
      setLoading(true);
      try {
        const response = await axiosInstance.get(`/v1/staff/${editId}`);
        if (response.data.success) {
          const emp = response.data.data;
          const resolvedRole =
            emp.role ||
            (emp.userId?.role
              ? emp.userId.role.charAt(0).toUpperCase() + emp.userId.role.slice(1)
              : "Staff");

          setFormData({
            role: resolvedRole,
            joinDate: formatDateInput(emp.joinDate),
            designation: emp.designation || "",
            department: emp.department || "",
            qualification: emp.qualification || "",
            totalExperience: emp.totalExperience || "",
            employeeID: emp.employeeID || "",
            name: emp.name || "",
            gender: emp.gender || "",
            bloodGroup: emp.bloodGroup || "",
            dob: formatDateInput(emp.dob),
            phone: emp.phone || "",
            email: emp.userId?.email || emp.email || "",
            address: emp.address || emp.presentAddress || emp.permanentAddress || "",
            presentAddress: emp.presentAddress || emp.address || "",
            permanentAddress: emp.permanentAddress || emp.address || "",
            photo: emp.photo || null,
            password: "", // Don't pre-fill password
            confirmPassword: "",
            facebook: emp.socialLinks?.facebook || "",
            twitter: emp.socialLinks?.twitter || "",
            linkedin: emp.socialLinks?.linkedin || "",
            paymentMethod: emp.paymentDetails?.method || emp.paymentDetails?.paymentMethod || "None",
            bankName: emp.paymentDetails?.bankName || "",
            holderName: emp.paymentDetails?.holderName || "",
            bankBranch: emp.paymentDetails?.branch || emp.paymentDetails?.bankBranch || "",
            bankAddress: emp.paymentDetails?.address || emp.paymentDetails?.bankAddress || "",
            ifscCode: emp.paymentDetails?.ifsc || emp.paymentDetails?.ifscCode || "",
            accountNo: emp.paymentDetails?.accountNo || "",
            mobileMethods: emp.paymentDetails?.mobileMethods || [],
            mobileNumber: emp.paymentDetails?.mobileNumber || "",
            basic_salary: emp.salarySetup?.basic_salary ?? "",
            house_rent: emp.salarySetup?.house_rent ?? "",
            medical_allowance: emp.salarySetup?.medical_allowance ?? "",
            transport_allowance: emp.salarySetup?.transport_allowance ?? "",
            other_allowance: emp.salarySetup?.other_allowance ?? ""
          });
        }
      } catch (err) {
        console.error(err);
        toast.error(err.response?.data?.message || "Failed to fetch employee details");
      } finally {
        setLoading(false);
      }
    };
    fetchEmployee();
  }, [editId]);

  const validateTab = (tabId) => {
    if (tabId === "personal") {
      if (!formData.name?.trim()) {
        return { valid: false, message: "Please enter staff name" };
      }
      if (!formData.gender) {
        return { valid: false, message: "Please select gender" };
      }
      if (!String(formData.phone || "").trim()) {
        return { valid: false, message: "Please enter mobile number" };
      }
      if (!formData.presentAddress?.trim()) {
        return { valid: false, message: "Please enter present address" };
      }
      if (!formData.permanentAddress?.trim()) {
        return { valid: false, message: "Please enter permanent address" };
      }
      if (!editId && (!formData.password || formData.password.length < 6)) {
        return { valid: false, message: "Password must be at least 6 characters" };
      }
      if (formData.password && formData.password.length < 6) {
        return { valid: false, message: "Password must be at least 6 characters" };
      }
      if (formData.password && formData.password !== formData.confirmPassword) {
        return { valid: false, message: "Passwords do not match" };
      }
      return { valid: true };
    }

    if (tabId === "academic") {
      if (!formData.employeeID?.trim()) {
        return { valid: false, message: "Please enter Employee ID" };
      }
      if (!formData.role) {
        return { valid: false, message: "Please select Role" };
      }
      if (!formData.joinDate) {
        return { valid: false, message: "Please select Joining Date" };
      }
      if (!formData.designation) {
        return { valid: false, message: "Please select Designation" };
      }
      return { valid: true };
    }

    if (tabId === "payment") {
      if (!formData.paymentMethod) {
        return { valid: false, message: "Please select Payment Method" };
      }
      if (formData.paymentMethod === "Bank") {
        if (!formData.bankName?.trim()) {
          return { valid: false, message: "Please enter Bank Name" };
        }
        if (!formData.holderName?.trim()) {
          return { valid: false, message: "Please enter Account Holder Name" };
        }
        if (!formData.bankBranch?.trim()) {
          return { valid: false, message: "Please enter Bank Branch" };
        }
        if (!formData.accountNo?.trim()) {
          return { valid: false, message: "Please enter Account Number" };
        }
      }
      if (formData.paymentMethod === "Mobile Banking") {
        if (!formData.mobileMethods || formData.mobileMethods.length === 0) {
          return { valid: false, message: "Please select at least one Mobile Banking method" };
        }
        if (!String(formData.mobileNumber || "").trim()) {
          return { valid: false, message: "Please enter Mobile Banking number" };
        }
      }
      return { valid: true };
    }

    return { valid: true };
  };

  const tabCompletion = {
    personal: validateTab("personal").valid,
    academic: validateTab("academic").valid,
    payment: validateTab("payment").valid,
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNextTab = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    const check = validateTab(activeTab);
    if (!check.valid) {
      toast.error(check.message);
      return;
    }
    const currentIndex = EMPLOYEE_TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex < EMPLOYEE_TABS.length - 1) {
      handleTabChange(EMPLOYEE_TABS[currentIndex + 1].id);
    }
  };

  const handlePrevTab = () => {
    const currentIndex = EMPLOYEE_TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex > 0) {
      handleTabChange(EMPLOYEE_TABS[currentIndex - 1].id);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    for (const tab of EMPLOYEE_TABS) {
      const check = validateTab(tab.id);
      if (!check.valid) {
        setActiveTab(tab.id);
        toast.error(check.message);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    setLoading(true);

    try {
      const resolvedAddress =
        formData.presentAddress?.trim() ||
        formData.permanentAddress?.trim() ||
        formData.address?.trim() ||
        "";
      const payload = {
        ...formData,
        address: resolvedAddress,
        presentAddress: formData.presentAddress?.trim() || "",
        permanentAddress: formData.permanentAddress?.trim() || "",
        paymentMethod: formData.paymentMethod,
        bankDetails: {
          bankName: formData.bankName,
          holderName: formData.holderName,
          bankBranch: formData.bankBranch,
          bankAddress: formData.bankAddress,
          ifscCode: formData.ifscCode,
          accountNo: formData.accountNo
        }
      };

      if (editId && !payload.password) {
        delete payload.password;
        delete payload.confirmPassword;
      }

      let response;
      if (editId) {
        response = await axiosInstance.put(`/v1/staff/${editId}`, payload);
      } else {
        response = await axiosInstance.post("/v1/staff", payload);
      }

      if (response.data.success) {
        if (editId && String(user?.staff_id || "") === String(editId)) {
          await refreshUserSession?.();
        }
        toast.success(editId ? "Employee updated successfully!" : "Employee created successfully!");
        navigate("/admin/employee/list");
      }
    } catch (err) {
      console.error("Employee save error:", err);
      toast.error(err.response?.data?.message || err.response?.data?.error || "Failed to save employee");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-4 animate-in fade-in duration-700">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 w-full">
        <button
          type="button"
          onClick={() => navigate("/admin/employee/list")}
          className="flex items-center gap-2 text-[18px] font-semibold cursor-pointer self-start lg:self-auto"
        >
          <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            {editId ? "Edit Staff" : "New Staff"}
          </h1>
        </button>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 w-full lg:w-auto">
          {/* Pill Tab Navigation */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 bg-white p-1.5 rounded-full border border-slate-200/80 shadow-sm w-full lg:w-auto">
            {EMPLOYEE_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const isDone = tabCompletion[tab.id];
              const TabIcon =
                tab.id === "personal"
                  ? User
                  : tab.id === "academic"
                    ? GraduationCap
                    : CreditCard;

              return (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.subLabel}
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex-1 lg:flex-initial flex items-center justify-center sm:justify-start gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${isActive
                      ? "bg-[#1C7D5A] text-white shadow-sm"
                      : isDone
                        ? "bg-[#1C7D5A12] text-[#1C7D5A] hover:bg-[#1C7D5A20]"
                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                >
                  <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navigate("/admin/employee/list")}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-[#1C7D5A] text-white rounded-full hover:bg-[#166548] transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <User className="w-4 h-4" /> All Staff List
          </button>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && activeTab !== "payment") {
            e.preventDefault();
          }
        }}
        className="max-w-7xl mx-auto space-y-6 pb-20"
      >
        {/* Tab 1: Employee Details & Login Details */}
        {activeTab === "personal" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Employee Details Section */}
            <SectionContainer id="personal" title="Employee Details" icon={User}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <FormInput
                  label="Name"
                  field="name"
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={User}
                  placeholder={"Enter Your Name"}
                />
                <FormSelect
                  label="Gender"
                  field="gender"
                  options={["Select", "Male", "Female"]}
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Users}
                />
                <FormSelect
                  label="Blood group"
                  field="bloodGroup"
                  options={[
                    "Select",
                    "A+",
                    "A-",
                    "B+",
                    "B-",
                    "O+",
                    "O-",
                    "AB+",
                    "AB-",
                  ]}
                  data={formData}
                  setter={handleInputChange}
                  icon={Droplets}
                />
                <FormInput
                  label="Date Of Birth"
                  field="dob"
                  type="date"
                  data={formData}
                  setter={handleInputChange}
                  icon={Calendar}
                />
                <FormInput
                  label="Mobile No"
                  field="phone"
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Phone}
                  placeholder={"019XXXXXXXX"}
                />
                <FormInput
                  label="Email"
                  field="email"
                  type="email"
                  data={formData}
                  setter={handleInputChange}
                  icon={Mail}
                  placeholder={"Enter Email (Optional)"}
                />
                <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <FormTextarea
                      label="Present Address"
                      field="presentAddress"
                      data={formData}
                      setter={(_, val) => {
                        setFormData((prev) => ({
                          ...prev,
                          presentAddress: val,
                          ...(sameAsPresentAddress ? { permanentAddress: val } : {}),
                          address: val || prev.permanentAddress,
                        }));
                      }}
                      required
                      icon={MapPin}
                      placeholder={"Enter Present Address"}
                    />
                  </div>
                  <div>
                    <FormTextarea
                      label="Permanent Address"
                      field="permanentAddress"
                      data={formData}
                      setter={(_, val) => {
                        if (sameAsPresentAddress) setSameAsPresentAddress(false);
                        setFormData((prev) => ({
                          ...prev,
                          permanentAddress: val,
                          address: prev.presentAddress || val,
                        }));
                      }}
                      required
                      icon={MapPin}
                      placeholder={"Enter Permanent Address"}
                    />
                    <label className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={sameAsPresentAddress}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSameAsPresentAddress(checked);
                          if (checked) {
                            setFormData((prev) => ({
                              ...prev,
                              permanentAddress: prev.presentAddress,
                              address: prev.presentAddress || prev.permanentAddress,
                            }));
                          }
                        }}
                        className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                      />
                      Same as Present Address
                    </label>
                  </div>
                </div>

                {/* Profile Picture Upload - Full Width Span */}
                <div className="md:col-span-2 lg:col-span-3 mt-4">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-4 block">
                    Profile Picture
                  </label>
                  <div
                    className="relative group border-2 border-dashed border-slate-200 rounded-lg bg-[#1C7D5A18] hover:bg-[#1C7D5A33] hover:border-[#1C7D5A] transition-all p-12 text-center cursor-pointer"
                    onClick={() => document.getElementById("photo-upload").click()}
                  >
                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e.target.files?.[0])}
                      className="hidden"
                    />

                    {formData.photo ? (
                      <div className="flex flex-col items-center gap-4">
                        <img
                          src={formData.photo}
                          alt="Preview"
                          className="w-32 h-32 rounded-3xl object-cover border-4 border-white shadow-2xl"
                        />
                        <p className="text-slate-800 font-black text-sm">
                          Image Captured Successfully
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInputChange("photo", null);
                          }}
                          className="text-slate-400 hover:text-rose-500 transition-colors text-xs underline"
                        >
                          Remove Photo
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-4">
                        <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                          <Upload className="w-10 h-10 text-[#1C7D5A]" />
                        </div>
                        <div>
                          <h4 className="text-xl font-black text-slate-800 mb-1">
                            Drag and drop a file here or click
                          </h4>
                          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">
                            Supports JPG, PNG (Max 5MB)
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Decorative Icon */}
                    <div className="absolute top-1/2 right-12 -translate-y-1/2 opacity-[0.03] hidden lg:block">
                      <ImageIcon className="w-48 h-48 text-slate-800 rotate-12" />
                    </div>
                  </div>
                </div>
              </div>
            </SectionContainer>

            {/* Login Details Section */}
            <SectionContainer id="login" title="Login Details" icon={Lock}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
                <FormInput
                  label={editId ? "New Password (Optional)" : "Password"}
                  field="password"
                  type="password"
                  data={formData}
                  setter={handleInputChange}
                  required={!editId}
                  icon={Lock}
                  placeholder={"......"}
                />
                <FormInput
                  label={editId ? "Retype New Password" : "Retype Password"}
                  field="confirmPassword"
                  type="password"
                  data={formData}
                  setter={handleInputChange}
                  required={!editId || Boolean(formData.password)}
                  icon={Lock}
                  placeholder={"......"}
                />
              </div>
            </SectionContainer>
          </div>
        )}

        {/* Tab 2: Academic Details & Social Links */}
        {activeTab === "academic" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Academic Details Section */}
            <SectionContainer
              id="academic"
              title="Academic Details"
              icon={GraduationCap}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <FormInput
                  label="Employee ID"
                  field="employeeID"
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Briefcase}
                  placeholder="e.g., EMP-101"
                />
                <FormSelect
                  label="Role"
                  field="role"
                  options={["Select", "Teacher", "Talimat", "Accountant", "Staff"]}
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Briefcase}
                />

                <FormInput
                  label="Joining Date"
                  field="joinDate"
                  type="date"
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Calendar}
                />

                <FormSelect
                  label="Designation"
                  field="designation"
                  options={["Select", ...designations.map(d => d.title || d.name || d._id)]}
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={Briefcase}
                />

                <FormSelect
                  label="Department"
                  field="department"
                  // options={["Select", ...departments.map(d => d.name || d.title || d._id)]}
                  options={["Select", "Academic", "Boading", " IT "]}
                  data={formData}
                  setter={handleInputChange}
                  icon={Building2}
                />

                <FormInput
                  label="Qualification"
                  field="qualification"
                  data={formData}
                  setter={handleInputChange}
                  icon={GraduationCap}
                  placeholder="Enter Qualification"
                />

                <FormInput
                  label="Total Experience"
                  field="totalExperience"
                  data={formData}
                  setter={handleInputChange}
                  icon={Briefcase}
                  placeholder="e.g., 5 years"
                />
              </div>
            </SectionContainer>

            {/* Social Links Section */}
            <SectionContainer id="social" title="Social Links" icon={Facebook}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <FormInput
                  label="Facebook"
                  field="facebook"
                  placeholder="eg: https://www.facebook.com/username"
                  data={formData}
                  setter={handleInputChange}
                  icon={Facebook}
                />
                <FormInput
                  label="Twitter"
                  field="twitter"
                  placeholder="eg: https://www.twitter.com/username"
                  data={formData}
                  setter={handleInputChange}
                  icon={Twitter}
                />
                <FormInput
                  label="Linkedin"
                  field="linkedin"
                  placeholder="eg: https://www.linkedin.com/username"
                  data={formData}
                  setter={handleInputChange}
                  icon={Linkedin}
                />
              </div>
            </SectionContainer>
          </div>
        )}

        {/* Tab 3: Payment Details & Salary Setup */}
        {activeTab === "payment" && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Bank & Payment Details Section */}
            <SectionContainer id="bank" title="Payment Details" icon={CreditCard}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-8">
                <FormSelect
                  label="Payment Method"
                  field="paymentMethod"
                  options={["Bank", "Mobile Banking", "None"]}
                  data={formData}
                  setter={handleInputChange}
                  required
                  icon={ShieldCheck}
                />
              </div>

              {formData.paymentMethod === "Bank" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 animate-in slide-in-from-top-4 duration-500">
                  <FormInput
                    label="Bank Name"
                    field="bankName"
                    data={formData}
                    setter={handleInputChange}
                    required
                    icon={Building2}
                    placeholder="Enter Bank Name"
                  />
                  <FormInput
                    label="Holder Name"
                    field="holderName"
                    data={formData}
                    setter={handleInputChange}
                    required
                    icon={User}
                    placeholder="Enter Account Holder Name"
                  />
                  <FormInput
                    label="Bank Branch"
                    field="bankBranch"
                    data={formData}
                    setter={handleInputChange}
                    required
                    icon={MapPin}
                    placeholder="Enter Branch Name"
                  />
                  <FormInput
                    label="Bank Address"
                    field="bankAddress"
                    data={formData}
                    setter={handleInputChange}
                    icon={Map}
                    placeholder="Enter Bank Address"
                  />
                  <FormInput
                    label="IFSC Code"
                    field="ifscCode"
                    data={formData}
                    setter={handleInputChange}
                    icon={ShieldCheck}
                    placeholder="Enter IFSC/Routing Code"
                  />
                  <FormInput
                    label="Account No"
                    field="accountNo"
                    data={formData}
                    setter={handleInputChange}
                    required
                    icon={CreditCard}
                    placeholder="Enter Account Number"
                  />
                </div>
              )}

              {formData.paymentMethod === "Mobile Banking" && (
                <div className="space-y-8 animate-in slide-in-from-top-4 duration-500">
                  <div className="space-y-4">
                    <label className="text-slate-500 text-[14px] font-black tracking-widest flex items-center gap-3 transition-colors">
                      Mobile Banking Methods{" "}
                      <span className="text-[#1C7D5A]">*</span>
                    </label>
                    <div className="flex flex-wrap gap-4">
                      {["Bkash", "Nagad", "Rocket"].map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => {
                            const currentMethods = formData.mobileMethods || [];
                            const newMethods = currentMethods.includes(method)
                              ? currentMethods.filter((m) => m !== method)
                              : [...currentMethods, method];
                            handleInputChange("mobileMethods", newMethods);
                          }}
                          className={`px-6 py-3 rounded-lg font-bold text-sm transition-all flex items-center gap-2 border-2 ${formData.mobileMethods?.includes(method)
                            ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-lg "
                            : "bg-[#1C7D5A18] border-transparent text-slate-600 hover:border-slate-300"
                            }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-md border-2 flex items-center justify-center ${formData.mobileMethods?.includes(method)
                              ? "bg-white border-white"
                              : "bg-white border-slate-200"
                              }`}
                          >
                            {formData.mobileMethods?.includes(method) && (
                              <ShieldCheck className="w-3 h-3 text-[#1C7D5A]" />
                            )}
                          </div>
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    <FormInput
                      label="Mobile Number"
                      field="mobileNumber"
                      data={formData}
                      setter={handleInputChange}
                      required
                      icon={Phone}
                      placeholder="01XXXXXXXXX"
                    />
                  </div>
                </div>
              )}

              {formData.paymentMethod === "None" && (
                <div className="p-6 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-center">
                  <p className="text-slate-500 font-bold italic">
                    No payment details provided. Staff will be paid in cash or
                    through other manual methods.
                  </p>
                </div>
              )}
            </SectionContainer>

            {/* Salary & Compensation Section (Optional) */}
            <SectionContainer id="salary" title="Salary & Compensation (ঐচ্ছিক বেতন কাঠামো)" icon={DollarSign}>
              <p className="text-xs font-bold text-slate-500 mb-6 bg-[#1C7D5A18] p-3 rounded-lg">
                💡 <span className="font-black text-[#1C7D5A]">নোট:</span> নিয়োগের সময়ই বেতন চূড়ান্ত হয়ে থাকলে নিচের ফিল্ডগুলো পূরণ করুন। অন্যথায় এটি খালি রাখতে পারেন এবং পরবর্তীতে <span className="font-black text-[#1C7D5A]">"Salary Setup"</span> মেনু থেকে নির্ধারণ করতে পারবেন।
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <FormInput
                  label="Basic Salary (মূল বেতন)"
                  field="basic_salary"
                  type="number"
                  placeholder="0.00"
                  data={formData}
                  setter={handleInputChange}
                  icon={DollarSign}
                />
                <FormInput
                  label="House Rent (বাড়ি ভাড়া ভাতা)"
                  field="house_rent"
                  type="number"
                  placeholder="0.00"
                  data={formData}
                  setter={handleInputChange}
                  icon={Building2}
                />
                <FormInput
                  label="Medical Allowance (চিকিৎসা ভাতা)"
                  field="medical_allowance"
                  type="number"
                  placeholder="0.00"
                  data={formData}
                  setter={handleInputChange}
                  icon={Droplets}
                />
                <FormInput
                  label="Transport Allowance (যাতায়াত ভাতা)"
                  field="transport_allowance"
                  type="number"
                  placeholder="0.00"
                  data={formData}
                  setter={handleInputChange}
                  icon={Briefcase}
                />
                <FormInput
                  label="Other Allowance (অন্যান্য ভাতা)"
                  field="other_allowance"
                  type="number"
                  placeholder="0.00"
                  data={formData}
                  setter={handleInputChange}
                  icon={Plus}
                />
              </div>
            </SectionContainer>
          </div>
        )}

        {/* Navigation & Submit Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t-2 border-slate-100">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => navigate("/admin/employee/list")}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              Cancel
            </button>
            {activeTab !== "personal" && (
              <button
                type="button"
                onClick={handlePrevTab}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-all shadow-sm cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Previous
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {editId && activeTab !== "payment" && (
              <button
                key="edit-save-btn"
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-emerald-50 text-[#1C7D5A] border border-[#1C7D5A]/30 rounded-lg hover:bg-emerald-100 transition-all shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                {loading ? "Saving..." : "Update"}
              </button>
            )}

            {activeTab !== "payment" ? (
              <button
                key="next-tab-btn"
                type="button"
                onClick={handleNextTab}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#1C7D5A] text-white rounded-lg hover:bg-[#166548] transition-all shadow-sm cursor-pointer"
              >
                {activeTab === "personal" ? "Next: Academic & Social" : "Next: Payment & Salary"}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                key="submit-btn"
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#1C7D5A] text-white rounded-lg hover:bg-[#166548] transition-all shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4" />
                {loading ? "Saving..." : editId ? "Update" : "Save"}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};

/**
 * Reusable Section Container
 */
const SectionContainer = ({ title, icon: Icon, children }) => (
  <div className="bg-white dark:bg-white rounded-lg p-4 sm:p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow mb-6">
    <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-slate-200 dark:border-slate-200">
      <div className="w-10 h-10 rounded-xl bg-[#1C7D5A18] flex items-center justify-center">
        <Icon className="w-5 h-5 text-[#1C7D5A]" />
      </div>
      <h2 className="text-xl font-black text-[#1C7D5A]">
        {title}
      </h2>
    </div>
    {children}
  </div>
);

/**
 * Reusable Control Elements
 */
const FormInput = ({
  label,
  field,
  type = "text",
  data,
  setter,
  required,
  icon: Icon,
  placeholder,
}) => (
  <div className="w-full">
    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <div className="relative">
      <input
        type={type}
        value={data[field] ?? ""}
        onChange={(e) => setter(field, e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-4 py-2 bg-[#1C7D5A18] dark:bg-[#1C7D5A18] border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-lg outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
      />
    </div>
  </div>
);

const FormSelect = ({
  label,
  field,
  options,
  data,
  setter,
  required,
  icon: Icon,
}) => (
  <div className="w-full">
    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <div className="relative">
      <select
        value={data[field] ?? ""}
        onChange={(e) => setter(field, e.target.value)}
        required={required}
        className="w-full px-4 py-2 bg-[#1C7D5A18] dark:bg-[#1C7D5A18] border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-lg outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all appearance-none cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt} value={opt === "Select" ? "" : opt}>
            {opt}
          </option>
        ))}
      </select>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
        <ChevronDown className="w-4 h-4 text-slate-400" />
      </div>
    </div>
  </div>
);

const FormTextarea = ({
  label,
  field,
  data,
  setter,
  required,
  icon: Icon,
  placeholder,
}) => (
  <div className="w-full">
    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <div className="relative">
      <textarea
        value={data[field] ?? ""}
        onChange={(e) => setter(field, e.target.value)}
        placeholder={placeholder}
        required={required}
        rows={2}
        className="w-full px-4 py-2 bg-[#1C7D5A18] dark:bg-[#1C7D5A18] border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-lg outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all resize-none"
      />
    </div>
  </div>
);

export default CreateEmployee;
