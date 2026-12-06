import { useState, useEffect, useCallback, useRef } from "react";
import {
  User,
  Users,
  MapPin,
  Home,
  Calendar,
  Phone,
  Mail,
  BookOpen,
  Save,
  X,
  Upload,
  ImageIcon,
  Search,
  UserPlus,
  Smartphone,
  UserCheck,
  Lock,
  Calculator,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Bus,
  QrCode,
  Globe,
  Utensils,
  ArrowLeft,
  ArrowRight,
  Check,
  MoveLeft,
  Download,
} from "lucide-react";
import { useSearchParams, useNavigate, useLocation } from "react-router";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import InputField from "../../components/InputField";
import TextareaField from "../../components/TextareaField";
import SelectInputField from "../../components/SelectInputField";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import AdmissionFormPdfTemplate from "../../components/AdmissionFormPdfTemplate";

import VoucherModal from "../../components/VoucherModal/VoucherModal";
import { MEAL_PLANS, formatCurrency } from "./Boarding/boardingConstants";

const DEFAULT_TRANSPORT = {
  required: false,
  route_id: "",
  route: "",
  stoppage: "",
  trip_type: "Both",
  monthly_fee: 0,
  waiver_percent: 0,
};

const computeTransportNetFee = (transport) => {
  if (!transport?.required) return 0;
  const fee = Math.max(0, Number(transport.monthly_fee) || 0);
  const waiver = Math.min(100, Math.max(0, Number(transport.waiver_percent) || 0));
  return Math.max(0, Math.round(fee * (1 - waiver / 100)));
};

const DEFAULT_BOARDING = {
  enrolled: false,
  residential_type: "Residential",
  meal_plan_id: "full_3_meals",
  monthly_fee: 3500,
  waiver_percent: 0,
  billing_mode: "Fixed",
};

const isBoardingFeeName = (name) =>
  /boarding|hostel|বোর্ডিং|খোরাকি|হোস্টেল|আবাসিক/i.test(name || "");

const computeBoardingNetFee = (boarding) => {
  if (!boarding?.enrolled || boarding.residential_type === "Lillah" || boarding.meal_plan_id === "lillah_free") {
    return 0;
  }
  const fee = Math.max(0, Number(boarding.monthly_fee) || 0);
  const waiver = Math.min(100, Math.max(0, Number(boarding.waiver_percent) || 0));
  return Math.max(0, Math.round(fee * (1 - waiver / 100)));
};

const ADMISSION_TABS = [
  { id: "student", step: 1, label: "শিক্ষার্থীর তথ্য", subLabel: "তথ্য, বোর্ডিং ও ফি" },
  { id: "parent", step: 2, label: "অভিভাবকের তথ্য", subLabel: "পিতা-মাতা ও এনআইডি" },
  { id: "academic", step: 3, label: "একাডেমিক তথ্য", subLabel: "শিক্ষাবর্ষ ও তারিখ" },
];

const CreateAdmission = () => {
  const { currentMadrasa } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEdit = searchParams.get("edit") === "true";
  const editId = searchParams.get("id");
  const guardianIdParam = searchParams.get("guardianId");

  const [activeTab, setActiveTab] = useState("student");
  const [useExistingGuardian, setUseExistingGuardian] = useState(false);
  const [guardianSearchTerm, setGuardianSearchTerm] = useState("");
  const [sameAsPresentAddress, setSameAsPresentAddress] = useState(false);

  const [showVoucher, setShowVoucher] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloadingForm, setDownloadingForm] = useState(false);
  const admissionFormRef = useRef(null);
  const [guardians, setGuardians] = useState([]);
  const [subscriptionLimitError, setSubscriptionLimitError] = useState(null);
  const [classes, setClasses] = useState([]);
  const [allSections, setAllSections] = useState([]);
  const [feeTypes, setFeeTypes] = useState([]);
  const [transportRoutes, setTransportRoutes] = useState([]);

  const fetchData = useCallback(async () => {
    try {
      const [parentsRes, classesRes, sectionsRes, feeTypesRes, routesRes] = await Promise.all([
        axiosInstance.get("/v1/parents"),
        axiosInstance.get("/v1/classes"),
        axiosInstance.get("/v1/sections"),
        axiosInstance.get("/fee-type/v1"),
        axiosInstance.get("/transport/v1/routes").catch(() => ({ data: { success: false } })),
      ]);

      if (parentsRes.data.success) {
        console.log("Fetched guardians:", parentsRes.data.data);
        setGuardians(parentsRes.data.data);
      }
      if (classesRes.data.success) setClasses(classesRes.data.data);
      if (sectionsRes.data.success) setAllSections(sectionsRes.data.data);
      if (feeTypesRes.data.success) setFeeTypes(feeTypesRes.data.data);
      if (routesRes.data?.success) setTransportRoutes(routesRes.data.data || []);
    } catch (err) {
      console.error("Error fetching admission data:", err);
    }
  }, []);

  const fetchEditData = useCallback(async () => {
    if (!isEdit || !editId) return;
    setLoading(true);
    try {
      const res = await axiosInstance.get(`/v1/students/${editId}`);
      if (res.data.success) {
        const studentData = res.data.data;
        const guardianData = studentData.guardian;

        setFormData({
          academicYear: studentData.academicYear || "2026",
          admissionDate: studentData.admissionDate ? new Date(studentData.admissionDate).toISOString().split("T")[0] : "",
          position: "Existing", // Assuming existing if editing
          admissionExamName: studentData.admissionExamName || "",
          admissionExamResult: studentData.admissionExamResult || "",
          students: [{
            _id: studentData._id,
            firstName: studentData.firstName,
            gender: studentData.gender,
            dateOfBirth: studentData.dateOfBirth ? new Date(studentData.dateOfBirth).toISOString().split("T")[0] : "",
            bloodGroup: studentData.bloodGroup,
            class_id: studentData.class_id,
            section_id: studentData.section_id,
            photo: studentData.photo,
            transport: studentData.transport
              ? { ...DEFAULT_TRANSPORT, ...studentData.transport }
              : { ...DEFAULT_TRANSPORT },
            hostel: studentData.hostel || { required: false, roomType: "" },
            boarding: studentData.boarding || {
              ...DEFAULT_BOARDING,
              enrolled: Boolean(studentData.hostel?.required),
            },
            fees: studentData.fees || {},
            note: studentData.note || "",
            student_id: studentData.student_id
          }],
          guardian: {
            fatherName: guardianData?.fatherName || "",
            motherName: guardianData?.motherName || "",
            fatherOccupation: guardianData?.fatherOccupation || "",
            motherOccupation: guardianData?.motherOccupation || "",
            contact: guardianData?.contact || "",
            motherContact: guardianData?.motherContact || "",
            email: guardianData?.email || "",
            address: guardianData?.address || guardianData?.presentAddress || guardianData?.permanentAddress || "",
            presentAddress: guardianData?.presentAddress || guardianData?.address || "",
            permanentAddress: guardianData?.permanentAddress || guardianData?.address || "",
            localGuardianName: guardianData?.localGuardianName || "",
            localGuardianOccupation: guardianData?.localGuardianOccupation || "",
            localGuardianRelation: guardianData?.localGuardianRelation || "",
            fatherPhoto: guardianData?.fatherPhoto || "",
            motherPhoto: guardianData?.motherPhoto || "",
            guardianNID: guardianData?.guardianNID || "",
          }
        });
      }
    } catch (err) {
      console.error("Error fetching edit data:", err);
      toast.error("সম্পাদনার জন্য ভর্তির তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [isEdit, editId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (isEdit) fetchEditData();
  }, [isEdit, fetchEditData]);

  // Handle Pre-fill from Online Admission
  useEffect(() => {
    if (location.state?.preFill && location.state?.applicationData) {
      const app = location.state.applicationData;
      const prefillPresent =
        app.guardian?.presentAddress ||
        app.guardian?.address?.present ||
        (typeof app.guardian?.address === "string" ? app.guardian.address : "") ||
        "";
      const prefillPermanent =
        app.guardian?.permanentAddress ||
        app.guardian?.address?.permanent ||
        (typeof app.guardian?.address === "string" ? app.guardian.address : "") ||
        "";
      setFormData(prev => ({
        ...prev,
        guardian: {
          ...prev.guardian,
          fatherName: app.guardian?.fatherName || "",
          motherName: app.guardian?.motherName || "",
          fatherOccupation: app.guardian?.fatherOccupation || "",
          motherOccupation: app.guardian?.motherOccupation || "",
          // fatherContact: app.guardian?.fatherContact || app.guardian?.fatherContact || "",
          contact: app.guardian?.fatherContact || "",
          motherContact: app.guardian?.motherContact || app.guardian?.motherContact || "",
          email: app.guardian?.email || "",
          address: prefillPresent || prefillPermanent,
          presentAddress: prefillPresent,
          permanentAddress: prefillPermanent,
          localGuardianName: app.guardian?.localGuardianName || "",
          localGuardianOccupation: app.guardian?.localGuardianOccupation || "",
          localGuardianRelation: app.guardian?.localGuardianRelation || "",
          fatherPhoto: app.guardian?.fatherPhoto || app.guardian?.fatherNID || "",
          motherPhoto: app.guardian?.motherPhoto || app.guardian?.motherNID || "",
          guardianNID: app.guardian?.guardianNID || "",
        },
        students: app.students?.map((s, idx) => ({
          firstName: s.name || s.firstName || "",
          gender: s.gender === "male" ? "Male" : s.gender === "female" ? "Female" : (s.gender || "Male"),
          dateOfBirth: s.dob || s.dateOfBirth || "",
          bloodGroup: s.bloodGroup || "",
          class_id: s.appliedClass || s.class_id || "",
          section_id: s.section || s.section_id || "",
          photo: s.photo || "",
          password: "password",
          transport: { ...DEFAULT_TRANSPORT },
          hostel: { required: false, roomType: "" },
          boarding: { ...DEFAULT_BOARDING },
          fees: {},
          note: s.note || "",
          student_id: `TS${Math.random().toString(10).slice(2, 6)}`,
          id: Date.now() + idx
        })) || prev.students
      }));
      toast.success("আবেদন থেকে তথ্যগুলো লোড করা হয়েছে");
    }
  }, [location.state]);

  const initialStudent = {
    firstName: "",
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "",
    class_id: "",
    section_id: "",
    photo: "",
    password: "password",
    transport: { ...DEFAULT_TRANSPORT },
    hostel: {
      required: false,
      roomType: "",
    },
    boarding: { ...DEFAULT_BOARDING },
    fees: {}, // To store { "Fee Name": "Amount" }
    note: "",
    student_id: `TS${Math.random().toString(10).slice(2, 6)}`
  };

  const [formData, setFormData] = useState({
    academicYear: "2025-2026",
    admissionDate: new Date().toISOString().split("T")[0],
    position: "New",
    admissionExamName: "",
    admissionExamResult: "",
    students: [{ ...initialStudent }],
    guardian: {
      fatherName: "",
      motherName: "",
      fatherOccupation: "",
      motherOccupation: "",
      contact: "",
      email: "",
      address: "",
      presentAddress: "",
      permanentAddress: "",
      localGuardianName: "",
      localGuardianOccupation: "",
      localGuardianRelation: "",
      fatherPhoto: "",
      motherPhoto: "",
      guardianNID: "",
    },
    guardian_id: null,
  });

  const handleInputChange = (section, field, value) => {
    if (section) {
      setFormData((prev) => ({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const handleStudentChange = (index, field, value, subSection = null) => {
    const updatedStudents = [...formData.students];
    if (subSection) {
      updatedStudents[index][subSection] = {
        ...updatedStudents[index][subSection],
        [field]: value,
      };
    } else {
      updatedStudents[index][field] = value;
    }
    setFormData((prev) => ({ ...prev, students: updatedStudents }));
  };

  const handleBoardingPreset = (index, presetKey) => {
    setFormData((prev) => {
      const updatedStudents = [...prev.students];
      const current = updatedStudents[index];
      let nextBoarding;
      let hostelRequired = false;

      if (presetKey === "none") {
        nextBoarding = { ...DEFAULT_BOARDING, enrolled: false };
      } else if (presetKey === "Lillah") {
        nextBoarding = {
          ...DEFAULT_BOARDING,
          enrolled: true,
          residential_type: "Lillah",
          meal_plan_id: "lillah_free",
          monthly_fee: 0,
          waiver_percent: 100,
        };
        hostelRequired = true;
      } else if (presetKey === "Non-Residential") {
        nextBoarding = {
          ...DEFAULT_BOARDING,
          enrolled: true,
          residential_type: "Non-Residential",
          meal_plan_id: "daycare_lunch",
          monthly_fee: 1500,
          waiver_percent: 0,
        };
      } else {
        nextBoarding = {
          ...DEFAULT_BOARDING,
          enrolled: true,
          residential_type: "Residential",
          meal_plan_id: "full_3_meals",
          monthly_fee: 3500,
          waiver_percent: 0,
        };
        hostelRequired = true;
      }

      updatedStudents[index] = {
        ...current,
        boarding: nextBoarding,
        hostel: { ...(current.hostel || {}), required: hostelRequired },
      };
      return { ...prev, students: updatedStudents };
    });
  };

  const handleBoardingPlanChange = (index, planId) => {
    const plan = MEAL_PLANS.find((p) => p.id === planId) || MEAL_PLANS[0];
    setFormData((prev) => {
      const updatedStudents = [...prev.students];
      const current = updatedStudents[index];
      const isLillah = planId === "lillah_free";
      const nextResidential = isLillah
        ? "Lillah"
        : current.boarding?.residential_type === "Lillah"
          ? "Residential"
          : current.boarding?.residential_type || "Residential";

      updatedStudents[index] = {
        ...current,
        boarding: {
          ...(current.boarding || DEFAULT_BOARDING),
          enrolled: true,
          residential_type: nextResidential,
          meal_plan_id: planId,
          monthly_fee: plan.default_fee,
          waiver_percent: isLillah ? 100 : current.boarding?.waiver_percent || 0,
        },
        hostel: {
          ...(current.hostel || {}),
          required: nextResidential !== "Non-Residential",
        },
      };
      return { ...prev, students: updatedStudents };
    });
  };

  const addStudent = () => {
    if (isEdit) {
      toast.error("একক শিক্ষার্থী সম্পাদনা মোডে নতুন শিক্ষার্থী যোগ করা যাবে না");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      students: [...prev.students, { ...initialStudent, id: Date.now() }],
    }));
  };

  const removeStudent = (indexToRemove) => {
    if (formData.students.length > 1) {
      setFormData((prev) => ({
        ...prev,
        students: prev.students.filter((_, idx) => idx !== indexToRemove),
      }));
    }
  };

  const validateTab = (tabId) => {
    if (tabId === "academic") {
      if (!formData.academicYear) {
        return { valid: false, message: "অনুগ্রহ করে শিক্ষাবর্ষ নির্বাচন করুন" };
      }
      if (!formData.admissionDate) {
        return { valid: false, message: "অনুগ্রহ করে ভর্তির তারিখ নির্বাচন করুন" };
      }
      if (!formData.position) {
        return { valid: false, message: "অনুগ্রহ করে শিক্ষার্থীর ধরন নির্বাচন করুন" };
      }
      if (!formData.admissionExamName?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে ভর্তি পরীক্ষার নাম লিখুন" };
      }
      if (!formData.admissionExamResult?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে ভর্তি পরীক্ষার ফলাফল লিখুন" };
      }
      return { valid: true };
    }

    if (tabId === "student") {
      if (!formData.students || formData.students.length === 0) {
        return { valid: false, message: "অনুগ্রহ করে অন্তত একজন শিক্ষার্থী যোগ করুন" };
      }
      for (let i = 0; i < formData.students.length; i++) {
        const s = formData.students[i];
        const prefix = formData.students.length > 1 ? `শিক্ষার্থী ${i + 1}: ` : "";
        if (!s.firstName?.trim()) {
          return { valid: false, message: `${prefix}শিক্ষার্থীর পূর্ণ নাম লিখুন` };
        }
        if (!s.gender) {
          return { valid: false, message: `${prefix}লিঙ্গ নির্বাচন করুন` };
        }
        if (!s.dateOfBirth) {
          return { valid: false, message: `${prefix}জন্ম তারিখ দিন` };
        }
        if (!s.class_id) {
          return { valid: false, message: `${prefix}ভর্তিকৃত শ্রেণি নির্বাচন করুন` };
        }
      }
      return { valid: true };
    }

    if (tabId === "parent") {
      if (formData.guardian_id && !useExistingGuardian) {
        return { valid: true };
      }
      if (!formData.guardian?.fatherName?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে পিতার নাম লিখুন" };
      }
      if (!formData.guardian?.motherName?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে মাতার নাম লিখুন" };
      }
      if (!String(formData.guardian?.contact || "").trim()) {
        return { valid: false, message: "অনুগ্রহ করে পিতার মোবাইল নম্বর লিখুন" };
      }
      if (!formData.guardian?.presentAddress?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে অভিভাবকের বর্তমান ঠিকানা লিখুন" };
      }
      if (!formData.guardian?.permanentAddress?.trim()) {
        return { valid: false, message: "অনুগ্রহ করে অভিভাবকের স্থায়ী ঠিকানা লিখুন" };
      }
      return { valid: true };
    }

    return { valid: true };
  };

  const tabCompletion = {
    academic: validateTab("academic").valid,
    student: validateTab("student").valid,
    parent: validateTab("parent").valid,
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
    const currentIndex = ADMISSION_TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex < ADMISSION_TABS.length - 1) {
      handleTabChange(ADMISSION_TABS[currentIndex + 1].id);
    }
  };

  const handlePrevTab = () => {
    const currentIndex = ADMISSION_TABS.findIndex((t) => t.id === activeTab);
    if (currentIndex > 0) {
      handleTabChange(ADMISSION_TABS[currentIndex - 1].id);
    }
  };

  const handleImageUpload = (file, section, field, index = null) => {
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (index !== null) {
          handleStudentChange(index, field, reader.result);
        } else {
          handleInputChange(section, field, reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const selectGuardian = (guardian) => {
    setFormData((prev) => ({
      ...prev,
      guardian: {
        fatherName: guardian.fatherName || "",
        motherName: guardian.motherName || "",
        fatherOccupation: guardian.fatherOccupation || "",
        motherOccupation: guardian.motherOccupation || "",
        contact: guardian.contact || "",
        motherContact: guardian.motherContact || "",
        email: guardian.email || "",
        address: guardian.address || guardian.presentAddress || guardian.permanentAddress || "",
        presentAddress: guardian.presentAddress || guardian.address || "",
        permanentAddress: guardian.permanentAddress || guardian.address || "",
        localGuardianName: guardian.localGuardianName || "",
        localGuardianOccupation: guardian.localGuardianOccupation || "",
        localGuardianRelation: guardian.localGuardianRelation || "",
        fatherPhoto: guardian.fatherPhoto || "",
        motherPhoto: guardian.motherPhoto || "",
        guardianNID: guardian.guardianNID || "",
      },
      guardian_id: guardian._id,
    }));
    setUseExistingGuardian(false);
    setGuardianSearchTerm("");
    toast.success("অভিভাবকের তথ্য লোড করা হয়েছে!");
  };

  const filteredGuardians = guardians.filter(
    (g) => {
      const search = guardianSearchTerm.toLowerCase();
      const fatherName = g.fatherName?.toLowerCase() || "";
      const motherName = g.motherName?.toLowerCase() || "";
      const contact = g.contact || "";
      const email = g.email?.toLowerCase() || "";

      return fatherName.includes(search) ||
        motherName.includes(search) ||
        contact.includes(search) ||
        email.includes(search);
    }
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    for (const tab of ADMISSION_TABS) {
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
      const normalizedPayload = {
        ...formData,
        guardian: {
          ...formData.guardian,
          address:
            formData.guardian.presentAddress?.trim() ||
            formData.guardian.permanentAddress?.trim() ||
            formData.guardian.address?.trim() ||
            "",
        },
      };
      let response;
      if (isEdit) {
        const payload = {
          ...normalizedPayload,
          guardianId: guardianIdParam
        };
        response = await axiosInstance.put("/v1/admission", payload);
      } else {
        response = await axiosInstance.post("/v1/admission", normalizedPayload);
      }

      if (response.data.success) {
        toast.success(isEdit ? "ভর্তির তথ্য সফলভাবে আপডেট হয়েছে!" : "ভর্তি সফলভাবে সম্পন্ন হয়েছে!");

        // If this was a pre-filled admission from an online application
        if (!isEdit && location.state?.preFill && location.state?.applicationData?._id) {
          try {
            await axiosInstance.put(`/v1/online-admission/${location.state.applicationData._id}/status`, {
              status: "approved"
            });
          } catch (statusErr) {
            console.error("Failed to update original application status:", statusErr);
          }
        }

        if (isEdit) {
          navigate("/admin/admission/report");
        } else {
          setShowVoucher(true);
        }
      }
    } catch (err) {
      console.error("Admission error:", err);
      if (err.response?.status === 403 && err.response?.data?.message?.includes("capacity")) {
        // Parse numbers from the message for a beautiful modal
        const msg = err.response.data.message;
        const limitMatch = msg.match(/allows up to (\d+)/);
        const currentMatch = msg.match(/currently have (\d+)/);
        const addMatch = msg.match(/tried to add (\d+)/);
        setSubscriptionLimitError({
          limit: limitMatch ? limitMatch[1] : "?",
          current: currentMatch ? currentMatch[1] : "?",
          adding: addMatch ? addMatch[1] : "?",
        });
      } else {
        toast.error(err.response?.data?.message || err.response?.data?.error || "ভর্তি প্রক্রিয়া সম্পন্ন করা যায়নি");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (confirm("আপনি কি নিশ্চিতভাবে ফর্মটি রিসেট করতে চান?")) {
      setFormData({
        academicYear: "2025-2026",
        admissionDate: new Date().toISOString().split("T")[0],
        position: "New",
        admissionExamName: "",
        admissionExamResult: "",
        students: [{ ...initialStudent, id: Date.now() }],
        guardian: {
          fatherName: "Md Sadiq",
          motherName: "Mis Adiba",
          fatherOccupation: "Fermer",
          motherOccupation: "Home Meker",
          contact: "01996359111",
          email: "sadiq@gmail.com",
          address: "Pakunda",
          presentAddress: "Pakunda",
          permanentAddress: "Pakunda",
          localGuardianName: "",
          localGuardianOccupation: "",
          localGuardianRelation: "",
          fatherPhoto: "",
          motherPhoto: "",
          guardianNID: "",
        },
        guardian_id: null,
      });
      setSameAsPresentAddress(false);
      setUseExistingGuardian(false);
      setGuardianSearchTerm("");
      setActiveTab("student");
    }
  };

  const handleDownloadForm = async () => {
    if (downloadingForm || !admissionFormRef.current) return;
    setDownloadingForm(true);
    try {
      const a4WidthPx = 794;
      const a4HeightPx = 1123;
      const dataUrl = await toPng(admissionFormRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        width: a4WidthPx,
        height: a4HeightPx,
        style: {
          transform: "none",
        },
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "px",
        format: [a4WidthPx, a4HeightPx],
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, a4WidthPx, a4HeightPx);

      const studentName = formData?.students?.[0]?.firstName?.trim();
      const fileName = studentName
        ? `${studentName.replace(/\s+/g, "_")}_Admission_Form.pdf`
        : `Admission_Form_${formData.academicYear || "2025-2026"}.pdf`;
      pdf.save(fileName);
      toast.success("ভর্তি ফর্ম ডাউনলোড সম্পন্ন হয়েছে");
    } catch (err) {
      console.error("Admission form download error:", err);
      toast.error("ভর্তি ফর্ম ডাউনলোড করা যায়নি");
    } finally {
      setDownloadingForm(false);
    }
  };

  return (
    <div className="space-y-6  animate-in fade-in duration-500  ">

      {/* ── Subscription Limit Exceeded Modal ── */}
      {subscriptionLimitError && (
        <div
          className="fixed inset-0 z-999 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
          onClick={() => setSubscriptionLimitError(null)}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden p-4"
            onClick={(e) => e.stopPropagation()}
            style={{ animation: "modalPop 0.3s cubic-bezier(0.34,1.56,0.64,1)" }}
          >
            {/* Red top bar */}
            <div className="flex items-center justify-center ">
              <svg width="100" height="100" viewBox="0 0 24 24" fill="red">
                <path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            {/* Body */}
            <div >
              <p style={{ color: "#374151", fontSize: "15px", lineHeight: 1.7, marginBottom: "20px", textAlign: "center" }}>
                আপনার বর্তমান প্ল্যানে সর্বোচ্চ{" "}
                <strong style={{ color: "#ff4d4d" }}>{subscriptionLimitError.limit} জন</strong> শিক্ষার্থী যোগ করা যাবে।
                এই মুহূর্তে{" "}
                <strong style={{ color: "#374151" }}>{subscriptionLimitError.current} জন</strong> শিক্ষার্থী নিবন্ধিত আছে।
                আর নতুন শিক্ষার্থী যোগ করার সুযোগ নেই।
              </p>

              {/* Stats row */}
              {/* <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr",
                  gap: "12px",
                  marginBottom: "20px",
                }}
              >
                {[
                  { label: "প্ল্যান সীমা", value: subscriptionLimitError.limit + " জন", color: "#6366f1" },
                  { label: "নিবন্ধিত", value: subscriptionLimitError.current + " জন", color: "#f59e0b" },
                  { label: "যোগ করতে চান", value: subscriptionLimitError.adding + " জন", color: "#ef4444" },
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      textAlign: "center",
                      background: "#f8fafc",
                      borderRadius: "10px",
                      padding: "12px 8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ fontSize: "20px", fontWeight: 900, color: s.color }}>{s.value}</div>
                    <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "3px" }}>{s.label}</div>
                  </div>
                ))}
              </div> */}

              {/* Upgrade tip */}
              <div
                style={{
                  background: "linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  border: "1px solid #bfdbfe",
                  marginBottom: "20px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0, marginTop: "2px" }}>
                  <path d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20A10 10 0 0012 2z" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <p style={{ color: "#1e40af", fontSize: "13px", lineHeight: 1.6, margin: 0 }}>
                  আরও শিক্ষার্থী যোগ করতে <strong>সুপার অ্যাডমিনের</strong> সাথে যোগাযোগ করুন এবং
                  আপনার প্ল্যান আপগ্রেড করুন।
                </p>
              </div>

              {/* Buttons */}
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  onClick={() => setSubscriptionLimitError(null)}
                  style={{
                    flex: 1,
                    padding: "11px 0",
                    borderRadius: "10px",
                    border: "2px solid #e2e8f0",
                    background: "white",
                    color: "#374151",
                    fontWeight: 700,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  ঠিক আছে
                </button>
                <button
                  onClick={() => { setSubscriptionLimitError(null); window.location.href = "/admin/support"; }}
                  style={{
                    flex: 1,
                    padding: "11px 0",
                    borderRadius: "10px",
                    border: "none",
                    background: "linear-gradient(135deg, #1C7D5A 0%, #1C7D5A18 100%)",
                    color: "white",
                    fontWeight: 700,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  আপগ্রেড করুন →
                </button>
              </div>
            </div>
          </div>

          <style>{`
            @keyframes modalPop {
              from { transform: scale(0.85); opacity: 0; }
              to   { transform: scale(1);    opacity: 1; }
            }
          `}</style>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 w-full">
        <div>
          <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
            <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
            {isEdit ? "শিক্ষার্থীর তথ্য সম্পাদনা" : "নতুন শিক্ষার্থী ভর্তি"}
          </h1>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 w-full lg:w-auto">


          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 bg-white p-1.5 rounded-full border border-slate-200/80 shadow-sm w-full lg:w-auto">
            {ADMISSION_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const isDone = tabCompletion[tab.id];
              const TabIcon =
                tab.id === "academic"
                  ? Calendar
                  : tab.id === "student"
                    ? User
                    : Users;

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
                  {/* <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 ${isActive
                    ? "bg-white/20 text-white"
                    : isDone
                      ? "bg-[#1C7D5A] text-white"
                      : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}
                >
                  {isDone && !isActive ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    tab.step
                  )}
                </span> */}
                  <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {/* {tab.id === "student" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-black leading-none shrink-0 ${isActive
                      ? "bg-white/20 text-white"
                      : "bg-[#1C7D5A18] text-[#1C7D5A]"
                      }`}
                  >
                    {formData.students.length}
                  </span>
                )} */}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleDownloadForm}
            disabled={downloadingForm}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#eab33c] hover:bg-[#eab33c] text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{downloadingForm ? "ডাউনলোড হচ্ছে..." : "Download Form"}</span>
          </button>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && activeTab !== "academic") {
            e.preventDefault();
          }
        }}
        className="space-y-6"
      >

        {/* Academic Year & Admission Date */}
        {activeTab === "academic" && (
          <div className="bg-white dark:bg-white rounded-lg  p-4 sm:p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow animate-in fade-in duration-300">
            <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-slate-200 dark:border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-[#1C7D5A18] flex items-center justify-center">
                <Calendar className="w-5 h-5 text-[#1C7D5A]" />
              </div>
              <h2 className="text-xl font-black text-[#1C7D5A]">
                একাডেমিক তথ্য
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <SelectInputField
                title={"শিক্ষাবর্ষ"}
                value={formData.academicYear}
                setValue={(val) => handleInputChange(null, "academicYear", val)}
                options={[{ value: "2025-2026" }, { value: "2026-2027" }]}
                required={true}
                bgColor={"bg-[#1C7D5A18]"}
                placeholder={"--নির্বাচন করুন--"}
              />

              <InputField
                title={"ভর্তির তারিখ"}
                value={formData.admissionDate}
                setValue={(val) => handleInputChange(null, "admissionDate", val)}
                type={"date"}
                required={true}
                placeholder={"ভর্তির তারিখ"}
              />

              <SelectInputField
                title={"শিক্ষার্থীর ধরন"}
                value={formData.position}
                setValue={(val) => handleInputChange(null, "position", val)}
                options={[
                  { value: "Old", label: "পুরাতন" },
                  { value: "New", label: "নতুন" },
                ]}
                required={true}
                bgColor={"bg-[#1C7D5A18]"}
                placeholder={"--নির্বাচন করুন--"}
              />

              <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-6">
                <InputField
                  title={"ভর্তি পরীক্ষকের নাম "}
                  value={formData.admissionExamName}
                  setValue={(val) => handleInputChange(null, "admissionExamName", val)}
                  type={"text"}

                  placeholder={"ভর্তি পরীক্ষকের নাম  লিখুন"}
                />
                <InputField
                  title={"ভর্তি পরীক্ষার ফলাফল"}
                  value={formData.admissionExamResult}
                  setValue={(val) => handleInputChange(null, "admissionExamResult", val)}
                  type={"text"}

                  placeholder={"ভর্তি পরীক্ষার ফলাফল লিখুন"}
                />
              </div>
            </div>
          </div>
        )}

        {/* Guardian Information */}
        {activeTab === "parent" && (
          <div className="bg-white dark:bg-white rounded-lg  p-4 sm:p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b-2 border-slate-200 dark:border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1C7D5A18] flex items-center justify-center">
                  <Users className="w-5 h-5 text-[#1C7D5A]" />
                </div>
                <h2 className="text-xl font-black text-[#1C7D5A]">
                  অভিভাবকের তথ্য
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUseExistingGuardian(!useExistingGuardian)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg transition-all bg-[#1C7D5A] text-white shadow-lg cursor-pointer"
                >
                  {useExistingGuardian ? (
                    <>
                      <UserPlus className="w-4 h-4" />
                      নতুন অভিভাবক যোগ করুন
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      পূর্বের অভিভাবক নির্বাচন করুন
                    </>
                  )}
                </button>
                {!useExistingGuardian && formData.guardian_id && (
                  <button
                    type="button"
                    onClick={() => handleInputChange(null, "guardian_id", null)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-lg transition-all bg-red-100 text-red-600 hover:bg-red-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    নির্বাচিত অভিভাবক বাতিল করুন
                  </button>
                )}
              </div>
            </div>

            {/* Existing Guardian Selection */}
            {useExistingGuardian && (
              <div className="mb-6 p-6 bg-white dark:bg-white rounded-2xl border-2 border-slate-200 dark:border-slate-200 shadow-sm">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-3 block">
                  পূর্বের অভিভাবক খুঁজুন
                </label>
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={guardianSearchTerm}
                    onChange={(e) => setGuardianSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-50   dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-lg outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    placeholder="পিতার নাম, মাতার নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..."
                  />
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                  {filteredGuardians.length > 0 ? (
                    filteredGuardians.map((guardian) => (
                      <div
                        key={guardian._id}
                        onClick={() => selectGuardian(guardian)}
                        className="p-4 bg-slate-50 dark:bg-slate-50 rounded-lg border border-slate-200 dark:border-slate-200 hover:border-[#1C7D5A] hover:bg-[#1C7D5A18] cursor-pointer transition-all hover:shadow-md group relative overflow-hidden"
                      >
                        <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <UserCheck className="w-5 h-5 text-[#1C7D5A]" />
                        </div>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                              <div>
                                <p className="text-[11px] font-black text-slate-400 mb-1">
                                  পিতার নাম
                                </p>
                                <p className="font-bold text-slate-800">
                                  {guardian.fatherName}
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] font-black text-slate-400 mb-1">
                                  মাতার নাম
                                </p>
                                <p className="font-bold text-slate-800">
                                  {guardian.motherName}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-4 pt-3 border-t border-slate-200">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-[#1C7D5A18] flex items-center justify-center">
                                  <Phone className="w-3 h-3 text-[#1C7D5A]" />
                                </div>
                                <p className="text-xs font-bold text-slate-600">
                                  {guardian.contact}
                                </p>
                              </div>
                              {guardian.email && (
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                                    <Mail className="w-3 h-3 text-blue-500" />
                                  </div>
                                  <p className="text-xs font-bold text-slate-600">
                                    {guardian.email}
                                  </p>
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center">
                                  <MapPin className="w-3 h-3 text-orange-500" />
                                </div>
                                <p className="text-xs font-bold text-slate-600 truncate max-w-50">
                                  {guardian.presentAddress || guardian.address || guardian.permanentAddress}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-10 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                      <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-slate-500 font-bold">
                        {guardianSearchTerm ? "মিলে যায় এমন কোনো অভিভাবক পাওয়া যায়নি" : "অভিভাবক খুঁজতে নাম বা নম্বর টাইপ করুন"}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!useExistingGuardian && formData.guardian_id ? (
              <div className="p-6 bg-[#1C7D5A18] rounded-3xl border-2 border-[#1C7D5A18] shadow-sm relative overflow-hidden">
                {/* Read-only guardian template */}
                <div className="absolute top-0 right-0 p-4 opacity-50">
                  <UserCheck className="w-16 h-16 text-[#1C7D5A]" />
                </div>
                <h3 className="text-lg font-black text-[#1C7D5A] mb-6 flex items-center gap-2">
                  <UserCheck className="w-5 h-5" />
                  নির্বাচিত অভিভাবক
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                  <div>
                    <p className="text-[11px] font-black text-slate-400 mb-1">পিতার নাম</p>
                    <p className="font-bold text-slate-800">{formData.guardian.fatherName || "পাওয়া যায়নি"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-slate-400 mb-1">মাতার নাম</p>
                    <p className="font-bold text-slate-800">{formData.guardian.motherName || "পাওয়া যায়নি"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-slate-400 mb-1">মোবাইল নম্বর</p>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#1C7D5A]" />
                      <p className="font-bold text-slate-800">{formData.guardian.contact || "পাওয়া যায়নি"}</p>
                    </div>
                  </div>
                  {formData.guardian.email && (
                    <div>
                      <p className="text-[11px] font-black text-slate-400 mb-1">ইমেইল</p>
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[#1C7D5A]" />
                        <p className="font-bold text-slate-800">{formData.guardian.email}</p>
                      </div>
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] font-black text-slate-400 mb-1">বর্তমান ঠিকানা</p>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                      <p className="font-bold text-slate-800">{formData.guardian.presentAddress || formData.guardian.address || "পাওয়া যায়নি"}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-slate-400 mb-1">স্থায়ী ঠিকানা</p>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                      <p className="font-bold text-slate-800">{formData.guardian.permanentAddress || formData.guardian.address || "পাওয়া যায়নি"}</p>
                    </div>
                  </div>
                  {formData.guardian.localGuardianName && (
                    <div>
                      <p className="text-[11px] font-black text-slate-400 mb-1">স্থানীয় অভিভাবক</p>
                      <p className="font-bold text-slate-800">
                        {formData.guardian.localGuardianName}
                        {formData.guardian.localGuardianRelation ? ` (${formData.guardian.localGuardianRelation})` : ""}
                      </p>
                      {formData.guardian.localGuardianOccupation && (
                        <p className="text-xs font-semibold text-slate-500 mt-0.5">
                          পেশা: {formData.guardian.localGuardianOccupation}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Photos */}
                <div className="flex gap-4 pt-6 border-t border-[#1C7D5A18]">
                  {formData.guardian.fatherPhoto && (
                    <div className="flex items-center gap-3">
                      <img src={formData.guardian.fatherPhoto} alt="পিতার ছবি" className="w-12 h-12 rounded-xl object-cover border-2 border-[#1C7D5A18]" />
                      <div className="text-xs font-bold text-[#1C7D5A]">পিতার ছবি</div>
                    </div>
                  )}
                  {formData.guardian.motherPhoto && (
                    <div className="flex items-center gap-3">
                      <img src={formData.guardian.motherPhoto} alt="মাতার ছবি" className="w-12 h-12 rounded-xl object-cover border-2 border-[#1C7D5A18]" />
                      <div className="text-xs font-bold text-[#1C7D5A]">মাতার ছবি</div>
                    </div>
                  )}
                  {formData.guardian.guardianNID && (
                    <div className="flex items-center gap-3">
                      <img src={formData.guardian.guardianNID} alt="এনআইডি" className="w-12 h-12 rounded-xl object-cover border-2 border-[#1C7D5A18]" />
                      <div className="text-xs font-bold text-[#1C7D5A]">এনআইডি ডকুমেন্ট</div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  <InputField
                    title={"পিতার নাম"}
                    value={formData.guardian.fatherName}
                    setValue={(val) => handleInputChange("guardian", "fatherName", val)}
                    required={true}
                    placeholder={"পিতার নাম লিখুন"}
                  />
                  <InputField
                    title={"পিতার পেশা"}
                    value={formData.guardian.fatherOccupation}
                    setValue={(val) => handleInputChange("guardian", "fatherOccupation", val)}
                    placeholder={"পিতার পেশা লিখুন"}
                  />
                  <InputField
                    title={"মোবাইল নম্বর (পিতা)"}
                    value={formData.guardian.contact}
                    setValue={(val) => handleInputChange("guardian", "contact", val)}
                    required={true}
                    type={"number"}
                    placeholder={"019XXXXXXXX"}
                  />
                  <InputField
                    title={"মাতার নাম"}
                    value={formData.guardian.motherName}
                    setValue={(val) => handleInputChange("guardian", "motherName", val)}
                    required={true}
                    placeholder={"মাতার নাম লিখুন"}
                  />

                  <InputField
                    title={"মাতার পেশা"}
                    value={formData.guardian.motherOccupation}
                    setValue={(val) => handleInputChange("guardian", "motherOccupation", val)}
                    placeholder={"মাতার পেশা লিখুন"}
                  />

                  <InputField
                    title={"মোবাইল নম্বর (মাতা)"}
                    value={formData.guardian.motherContact || ""}
                    setValue={(val) => handleInputChange("guardian", "motherContact", val)}
                    type={"number"}
                    placeholder={"019XXXXXXXX"}
                  />
                  <InputField
                    title={"স্থানীয় অভিভাবক"}
                    value={formData.guardian.localGuardianName}
                    setValue={(val) => handleInputChange("guardian", "localGuardianName", val)}
                    placeholder={"স্থানীয় অভিভাবকের নাম লিখুন"}
                  />

                  <InputField
                    title={"স্থানীয় অভিভাবকের পেশা"}
                    value={formData.guardian.localGuardianOccupation}
                    setValue={(val) => handleInputChange("guardian", "localGuardianOccupation", val)}
                    placeholder={"স্থানীয় অভিভাবকের পেশা লিখুন"}
                  />

                  <InputField
                    title={"সম্পর্ক"}
                    value={formData.guardian.localGuardianRelation}
                    setValue={(val) => handleInputChange("guardian", "localGuardianRelation", val)}
                    type={"text"}
                    placeholder={"শিক্ষার্থীর সাথে সম্পর্ক"}
                  />




                  <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <TextareaField
                        title={"বর্তমান ঠিকানা"}
                        value={formData.guardian.presentAddress}
                        setValue={(val) => {
                          setFormData((prev) => ({
                            ...prev,
                            guardian: {
                              ...prev.guardian,
                              presentAddress: val,
                              ...(sameAsPresentAddress ? { permanentAddress: val } : {}),
                              address: val || prev.guardian.permanentAddress,
                            },
                          }));
                        }}
                        required={true}
                        placeholder={"বর্তমান ঠিকানা লিখুন"}
                      />
                    </div>
                    <div>
                      <TextareaField
                        title={"স্থায়ী ঠিকানা"}
                        value={formData.guardian.permanentAddress}
                        setValue={(val) => {
                          if (sameAsPresentAddress) setSameAsPresentAddress(false);
                          setFormData((prev) => ({
                            ...prev,
                            guardian: {
                              ...prev.guardian,
                              permanentAddress: val,
                              address: prev.guardian.presentAddress || val,
                            },
                          }));
                        }}
                        required={true}
                        placeholder={"স্থায়ী ঠিকানা লিখুন"}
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
                                guardian: {
                                  ...prev.guardian,
                                  permanentAddress: prev.guardian.presentAddress,
                                  address: prev.guardian.presentAddress || prev.guardian.permanentAddress,
                                },
                              }));
                            }
                          }}
                          className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                        />
                        বর্তমান ঠিকানার অনুরূপ
                      </label>
                    </div>
                  </div>
                </div>

                {/* Guardian Photos and NID */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6  ">
                  {/* Father's Photo */}
                  <div className="flex flex-col items-center gap-4 p-4 bg-white rounded-md border border-[#1C7D5A18] shadow-sm">
                    <div className="relative">
                      {formData.guardian.fatherPhoto ? (
                        <img
                          src={formData.guardian.fatherPhoto}
                          alt="পিতার এনআইডি"
                          className="w-24 h-24 rounded-2xl object-cover border-2 border-[#1C7D5A18] shadow-sm"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-2xl bg-[#1C7D5A18] flex items-center justify-center border-2 border-[#1C7D5A18] border-dashed">
                          <ImageIcon className="w-10 h-10 text-[#1C7D5A]" />
                        </div>
                      )}
                      <label className="absolute -bottom-2 -right-2 p-2 bg-[#1C7D5A] text-white rounded-xl shadow-lg cursor-pointer hover:bg-[#1C7D5A] transition-colors">
                        <Upload className="w-4 h-4" />
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(
                              e.target.files?.[0],
                              "guardian",
                              "fatherPhoto"
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-800 text-sm">পিতার এনআইডি কার্ড</p>
                      <p className="text-[11px] text-slate-500 font-bold mt-1">পরিচয়পত্রের জন্য প্রয়োজন</p>
                    </div>
                  </div>

                  {/* Mother's Photo */}
                  <div className="flex flex-col items-center gap-4 p-4 bg-white rounded-md border border-[#1C7D5A18] shadow-sm">
                    <div className="relative">
                      {formData.guardian.motherPhoto ? (
                        <img
                          src={formData.guardian.motherPhoto}
                          alt="মাতার এনআইডি"
                          className="w-24 h-24 rounded-2xl object-cover border-2 border-[#1C7D5A18] shadow-sm"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-2xl bg-[#1C7D5A18] flex items-center justify-center border-2 border-[#1C7D5A18] border-dashed">
                          <ImageIcon className="w-10 h-10 text-[#1C7D5A]" />
                        </div>
                      )}
                      <label className="absolute -bottom-2 -right-2 p-2 bg-[#1C7D5A] text-white rounded-xl shadow-lg cursor-pointer hover:bg-[#1C7D5A] transition-colors">
                        <Upload className="w-4 h-4" />
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(
                              e.target.files?.[0],
                              "guardian",
                              "motherPhoto"
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-800 text-sm">মাতার এনআইডি কার্ড</p>
                      <p className="text-[11px] text-slate-500 font-bold mt-1">পরিচয়পত্রের জন্য প্রয়োজন</p>
                    </div>
                  </div>

                  {/* Guardian NID */}
                  <div className="flex flex-col items-center gap-4 p-4 bg-white rounded-md border border-[#1C7D5A18] shadow-sm">
                    <div className="relative">
                      {formData.guardian.guardianNID ? (
                        <img
                          src={formData.guardian.guardianNID}
                          alt="এনআইডি"
                          className="w-24 h-24 rounded-2xl object-cover border-2 border-[#1C7D5A18] shadow-sm"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-2xl bg-[#1C7D5A18] flex items-center justify-center border-2 border-[#1C7D5A18] border-dashed">
                          <UserCheck className="w-10 h-10 text-[#1C7D5A]" />
                        </div>
                      )}
                      <label className="absolute -bottom-2 -right-2 p-2 bg-[#1C7D5A] text-white rounded-xl shadow-lg cursor-pointer hover:bg-[#1C7D5A] transition-colors">
                        <Upload className="w-4 h-4" />
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(
                              e.target.files?.[0],
                              "guardian",
                              "guardianNID"
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-800 text-sm">অভিভাবকের এনআইডি কার্ড</p>
                      <p className="text-[11px] text-slate-500 font-bold mt-1">অথবা জন্ম নিবন্ধন সনদ</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Students Section */}
        {activeTab === "student" && (
          <div className="space-y-8 animate-in fade-in duration-300">


            {formData.students.map((student, index) => (
              <div
                key={student.id || student._id || student.student_id || index}
                className="relative bg-white dark:bg-white rounded-[8px] p-4 sm:p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow animate-in slide-in-from-bottom duration-500"
              >
                {formData.students.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStudent(index)}
                    title="শিক্ষার্থী মুছে ফেলুন"
                    className="absolute -top-4 -right-4 p-3 bg-red-100 text-red-600 rounded-2xl hover:bg-red-200 transition-all shadow-sm border-2 border-red-200 group cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  </button>
                )}
                <div className="flex items-center justify-between gap-3 mb-8 pb-4 border-b-2 border-slate-100 dark:border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-[8px] bg-[#eab33c] flex items-center justify-center text-white font-black shadow-lg ">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-[#1C7D5A]">
                        শিক্ষার্থী {index + 1}-এর তথ্য
                      </h3>

                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={addStudent}
                    className="cursor-pointer flex items-center justify-center gap-2 px-6 py-2.5 bg-[#1C7D5A] text-white font-black rounded-lg hover:bg-[#166548] transition-all shadow-lg"
                  >
                    <Plus className="w-5 h-5" />
                    আরও শিক্ষার্থী যোগ করুন
                  </button>
                </div>
                {/* Student Bio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      পূর্ণ নাম <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={student.firstName}
                      onChange={(e) =>
                        handleStudentChange(index, "firstName", e.target.value)
                      }
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                      placeholder="শিক্ষার্থীর পূর্ণ নাম লিখুন"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      লিঙ্গ <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={student.gender}
                      onChange={(e) =>
                        handleStudentChange(index, "gender", e.target.value)
                      }
                      className="w-full px-4 py-1.5 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    >
                      <option value="Male">ছাত্র (পুরুষ)</option>
                      <option value="Female">ছাত্রী (মহিলা)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      জন্ম তারিখ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={student.dateOfBirth}
                      onChange={(e) =>
                        handleStudentChange(index, "dateOfBirth", e.target.value)
                      }
                      className="w-full px-4 py-1.5 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      রক্তের গ্রুপ
                    </label>
                    <select
                      value={student.bloodGroup}
                      onChange={(e) =>
                        handleStudentChange(index, "bloodGroup", e.target.value)
                      }
                      className="w-full px-4 py-1.5 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    >
                      <option value="">রক্তের গ্রুপ নির্বাচন করুন</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      ভর্তিকৃত শ্রেণি <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={student.class_id}
                      onChange={(e) =>
                        handleStudentChange(index, "class_id", e.target.value)
                      }
                      className="w-full px-4 py-1.5 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    >
                      <option value="">শ্রেণি নির্বাচন করুন</option>
                      {classes.map((cls) => (
                        <option key={cls._id} value={cls._id}>{cls.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                      শাখা / সেকশন
                    </label>
                    <select
                      value={student.section_id}
                      onChange={(e) =>
                        handleStudentChange(index, "section_id", e.target.value)
                      }
                      className="w-full px-4 py-1.5 bg-slate-50 dark:bg-slate-50 border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    >
                      <option value="">শাখা নির্বাচন করুন</option>
                      {allSections
                        .filter(sec =>
                          (sec.class_id?._id === student.class_id || sec.class_id === student.class_id) ||
                          (sec.classId?._id === student.class_id || sec.classId === student.class_id)
                        )
                        .map((sec) => (
                          <option key={sec._id} value={sec._id}>{sec.name}</option>
                        ))}
                    </select>
                  </div>

                  {/* Photo Upload for this student */}
                  <div className="col-span-full">
                    <div className="flex items-center gap-6 p-4 bg-[#1C7D5A18] rounded-[6px] ">
                      <div className="relative">
                        {student.photo ? (
                          <img
                            src={student.photo}
                            alt="শিক্ষার্থীর ছবি"
                            className="w-20 h-20 rounded-[6px] object-cover border-2 border-[#1C7D5A18] shadow-sm"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-xl bg-[#1C7D5A18] flex items-center justify-center border-1 border-[#1C7D5A18] border-dashed">
                            <ImageIcon className="w-8 h-8 text-[#1C7D5A]" />
                          </div>
                        )}
                        <label className="absolute -bottom-2 -right-2 p-1.5 bg-[#1C7D5A] text-white rounded-lg shadow-lg cursor-pointer hover:bg-[#1C7D5A] transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) =>
                              handleImageUpload(
                                e.target.files?.[0],
                                "student",
                                "photo",
                                index,
                              )
                            }
                          />
                        </label>
                      </div>
                      <div>
                        <p className="font-bold text-[#1C7D5A] text-sm">
                          শিক্ষার্থীর ছবি
                        </p>
                        <p className="text-xs text-[#1C7D5A] font-medium mt-0.5">
                          পাসপোর্ট সাইজের পরিষ্কার ছবি ব্যবহার করুন
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                {/* Boarding & Residential Setup (আবাসিক ও বোর্ডিং সেটআপ) */}
                <div className="mb-8 p-5 rounded-[8px] border border-emerald-200/80 bg-emerald-50/40">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2 text-[#1C7D5A]">
                      <Utensils className="w-5 h-5" />
                      <h4 className="font-black">আবাসিক ও বোর্ডিং সেটআপ</h4>
                    </div>
                    {student.boarding?.enrolled && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1C7D5A] text-white self-start sm:self-auto">
                        অটো বোর্ডিং যুক্ত হবে • নিট: {formatCurrency(computeBoardingNetFee(student.boarding))}/মাস
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
                    {[
                      {
                        key: "none",
                        label: "বোর্ডিং নয়",
                        sub: "শুধু একাডেমিক",
                        active: !student.boarding?.enrolled,
                      },
                      {
                        key: "Residential",
                        label: "আবাসিক",
                        sub: "পূর্ণ বোর্ডিং (৩ বেলা)",
                        active: student.boarding?.enrolled && student.boarding?.residential_type === "Residential",
                      },
                      {
                        key: "Lillah",
                        label: "লিল্লাহ / ফ্রি",
                        sub: "০৳ ফি (১০০% ছাড়)",
                        active: student.boarding?.enrolled && student.boarding?.residential_type === "Lillah",
                      },
                      {
                        key: "Non-Residential",
                        label: "অনাবাসিক মিল",
                        sub: "ডে-কেয়ার / শুধু দুপুর",
                        active: student.boarding?.enrolled && student.boarding?.residential_type === "Non-Residential",
                      },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleBoardingPreset(index, opt.key)}
                        className={`p-3 rounded-[6px] border text-left transition-all cursor-pointer ${opt.active
                          ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:border-[#1C7D5A]/50"
                          }`}
                      >
                        <div className="text-xs font-black">{opt.label}</div>
                        <div className={`text-[11px] mt-0.5 ${opt.active ? "text-white/80" : "text-slate-500"}`}>
                          {opt.sub}
                        </div>
                      </button>
                    ))}
                  </div>

                  {student.boarding?.enrolled && (
                    <div className="space-y-3 pt-3 border-t border-emerald-200/70">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                            মিল প্যাকেজ
                          </label>
                          <select
                            value={student.boarding?.meal_plan_id || "full_3_meals"}
                            onChange={(e) => handleBoardingPlanChange(index, e.target.value)}
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-semibold outline-none focus:border-[#1C7D5A]"
                          >
                            {MEAL_PLANS.map((plan) => (
                              <option key={plan.id} value={plan.id}>
                                {plan.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                            মাসিক বোর্ডিং ফি (৳)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={student.boarding?.residential_type === "Lillah"}
                            value={student.boarding?.monthly_fee ?? 0}
                            onChange={(e) =>
                              handleStudentChange(index, "monthly_fee", Number(e.target.value) || 0, "boarding")
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-bold outline-none focus:border-[#1C7D5A] disabled:bg-slate-100"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                            ছাড় (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={student.boarding?.residential_type === "Lillah"}
                            value={student.boarding?.waiver_percent ?? 0}
                            onChange={(e) =>
                              handleStudentChange(
                                index,
                                "waiver_percent",
                                Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                                "boarding"
                              )
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-bold outline-none focus:border-[#1C7D5A] disabled:bg-slate-100"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                            বিলিং মোড
                          </label>
                          <select
                            value={student.boarding?.billing_mode || "Fixed"}
                            onChange={(e) =>
                              handleStudentChange(index, "billing_mode", e.target.value, "boarding")
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-semibold outline-none focus:border-[#1C7D5A]"
                          >
                            <option value="Fixed">ফিক্সড মাসিক ফি</option>
                            <option value="MealRate">মিল-রেট অনুযায়ী</option>
                          </select>
                        </div>
                      </div>

                      <p className="text-[11px] font-medium text-emerald-800 bg-white/80 px-3 py-2 rounded-[6px] border border-emerald-200/60">
                        অ্যাডমিশন সেভ করার সাথে সাথেই ছাত্রটি বোর্ডিং প্যানেলে (ছাত্র তালিকা, ডেইলি মিল রোস্টার ও মাসিক বিলিং) অটোমেটিক যুক্ত হয়ে যাবে। মাসিক বোর্ডিং ফি বোর্ডিং বিলিং থেকেই আদায় করা যাবে (নিচের ফি সেটআপে ডুপ্লিকেট করার প্রয়োজন নেই)।
                      </p>
                    </div>
                  )}
                </div>

                {/* Transport Setup (ট্রান্সপোর্ট / গাড়ি সেটআপ) */}
                <div className="mb-8 p-5 rounded-[8px] border border-sky-200/80 bg-sky-50/40">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2 text-[#1C7D5A]">
                      <Bus className="w-5 h-5" />
                      <h4 className="font-black">ট্রান্সপোর্ট / গাড়ি সেটআপ</h4>
                    </div>
                    <div className="flex items-center gap-3">
                      {student.transport?.required && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1C7D5A] text-white">
                          অটো ট্রান্সপোর্ট যুক্ত হবে • নিট: {formatCurrency(computeTransportNetFee(student.transport))}/মাস
                        </span>
                      )}
                      <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(student.transport?.required)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            const firstRoute = transportRoutes.find((r) => r.status === "Active") || transportRoutes[0];
                            const firstStop = firstRoute?.stops?.[0];
                            const updatedStudents = [...formData.students];
                            updatedStudents[index].transport = checked
                              ? {
                                ...DEFAULT_TRANSPORT,
                                required: true,
                                route_id: student.transport?.route_id || firstRoute?._id || "",
                                route: student.transport?.route || firstRoute?.route_name || "",
                                stoppage: student.transport?.stoppage || firstStop?.stop_name || "",
                                monthly_fee:
                                  student.transport?.monthly_fee ||
                                  firstStop?.monthly_fee ||
                                  firstRoute?.default_fee ||
                                  0,
                              }
                              : { ...DEFAULT_TRANSPORT, required: false };
                            setFormData((prev) => ({ ...prev, students: updatedStudents }));
                          }}
                          className="w-4 h-4 accent-[#1C7D5A]"
                        />
                        পরিবহন সুবিধা প্রয়োজন
                      </label>
                    </div>
                  </div>

                  {student.transport?.required && (
                    <div className="space-y-3 pt-3 border-t border-sky-200/70">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">রুট নির্বাচন</label>
                          {transportRoutes.length > 0 ? (
                            <select
                              value={student.transport?.route_id || ""}
                              onChange={(e) => {
                                const r = transportRoutes.find((rt) => rt._id === e.target.value);
                                const firstStop = r?.stops?.[0];
                                const updatedStudents = [...formData.students];
                                updatedStudents[index].transport = {
                                  ...updatedStudents[index].transport,
                                  route_id: e.target.value,
                                  route: r?.route_name || "",
                                  stoppage: firstStop?.stop_name || "",
                                  monthly_fee: firstStop?.monthly_fee ?? r?.default_fee ?? 0,
                                };
                                setFormData((prev) => ({ ...prev, students: updatedStudents }));
                              }}
                              className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-semibold outline-none focus:border-[#1C7D5A]"
                            >
                              <option value="">রুট বেছে নিন</option>
                              {transportRoutes.map((r) => (
                                <option key={r._id} value={r._id}>
                                  {r.route_name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              value={student.transport?.route || ""}
                              onChange={(e) => handleStudentChange(index, "route", e.target.value, "transport")}
                              placeholder="রুটের নাম লিখুন"
                              className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm outline-none focus:border-[#1C7D5A]"
                            />
                          )}
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">স্টপেজ</label>
                          {(() => {
                            const matchedRoute = transportRoutes.find((r) => r._id === student.transport?.route_id);
                            if (matchedRoute?.stops?.length > 0) {
                              return (
                                <select
                                  value={student.transport?.stoppage || ""}
                                  onChange={(e) => {
                                    const st = matchedRoute.stops.find((s) => s.stop_name === e.target.value);
                                    const updatedStudents = [...formData.students];
                                    updatedStudents[index].transport = {
                                      ...updatedStudents[index].transport,
                                      stoppage: e.target.value,
                                      monthly_fee: st?.monthly_fee ?? matchedRoute.default_fee ?? 0,
                                    };
                                    setFormData((prev) => ({ ...prev, students: updatedStudents }));
                                  }}
                                  className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-semibold outline-none focus:border-[#1C7D5A]"
                                >
                                  <option value="">স্টপেজ বেছে নিন</option>
                                  {matchedRoute.stops.map((s, sIdx) => (
                                    <option key={sIdx} value={s.stop_name}>
                                      {s.stop_name} ({formatCurrency(s.monthly_fee)})
                                    </option>
                                  ))}
                                </select>
                              );
                            }
                            return (
                              <input
                                value={student.transport?.stoppage || ""}
                                onChange={(e) => handleStudentChange(index, "stoppage", e.target.value, "transport")}
                                placeholder="স্টপেজের নাম"
                                className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm outline-none focus:border-[#1C7D5A]"
                              />
                            );
                          })()}
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">ট্রিপের ধরন</label>
                          <select
                            value={student.transport?.trip_type || "Both"}
                            onChange={(e) => handleStudentChange(index, "trip_type", e.target.value, "transport")}
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-semibold outline-none focus:border-[#1C7D5A]"
                          >
                            <option value="Both">আসা + যাওয়া</option>
                            <option value="Pickup">শুধু আসা</option>
                            <option value="Drop">শুধু যাওয়া</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">মাসিক পরিবহন ফি (৳)</label>
                          <input
                            type="number"
                            min={0}
                            value={student.transport?.monthly_fee ?? 0}
                            onChange={(e) =>
                              handleStudentChange(index, "monthly_fee", Number(e.target.value) || 0, "transport")
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-bold outline-none focus:border-[#1C7D5A]"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 mb-1.5 block">ছাড় (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={student.transport?.waiver_percent ?? 0}
                            onChange={(e) =>
                              handleStudentChange(
                                index,
                                "waiver_percent",
                                Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                                "transport"
                              )
                            }
                            className="w-full px-3 py-2.5 bg-white border border-slate-200 text-slate-800 rounded-[6px] text-sm font-bold outline-none focus:border-[#1C7D5A]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Fee Setup (ফি সেটআপ) */}

                {feeTypes?.length > 0 && (<div><div className="flex items-center gap-2 mb-6 text-[#1C7D5A]">
                  <Calculator className="w-5 h-5" />
                  <h4 className="font-black">ফি সেটআপ</h4>
                </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {feeTypes?.map((type, i) => (
                      <div key={i} className="p-5 rounded-[6px]  bg-[#f2f2f3] shadow-sm hover:shadow-md transition-all duration-300">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3 text-[#1C7D5A]">
                            <div className="w-8 h-8 rounded-[8px] bg-[#1C7D5A18] flex items-center justify-center">
                              <Home className="w-4 h-4 text-[#1C7D5A]" />
                            </div>
                            <span className="font-bold text-slate-700">{type?.name}</span>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              className="sr-only peer"
                              checked={student.fees?.[type.name] !== undefined}
                              onChange={(e) => {
                                const currentFees = { ...(student.fees || {}) };
                                if (e.target.checked) {
                                  currentFees[type.name] = "0";
                                  if (isBoardingFeeName(type.name) && !student.boarding?.enrolled) {
                                    handleBoardingPreset(index, "Residential");
                                  }
                                } else {
                                  delete currentFees[type.name];
                                }
                                handleStudentChange(index, "fees", currentFees);
                              }}
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1C7D5A]"></div>
                          </label>
                        </div>

                        {/* Dynamic Amount Input */}
                        {student.fees?.[type.name] !== undefined && (
                          <div className="animate-in slide-in-from-top-2 duration-300">
                            <div className="relative group">
                              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold group-focus-within:text-[#1C7D5A] transition-colors">৳</div>
                              <input
                                type="number"
                                value={student.fees[type.name]}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const currentFees = { ...(student.fees || {}) };
                                  currentFees[type.name] = val;
                                  handleStudentChange(index, "fees", currentFees);
                                  if (
                                    isBoardingFeeName(type.name) &&
                                    student.boarding?.enrolled &&
                                    student.boarding?.residential_type !== "Lillah"
                                  ) {
                                    handleStudentChange(index, "monthly_fee", Number(val) || 0, "boarding");
                                  }
                                }}
                                placeholder="টাকার পরিমাণ লিখুন"
                                className="w-full pl-8 pr-4 py-2.5 bg-[#1C7D5A18] border-2 border-slate-100 rounded-[6px] outline-none focus:border-[#1C7D5A] focus:bg-white text-sm font-bold text-slate-700 transition-all placeholder:text-slate-300"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div></div>)}



                <div className="grid-cols-1 sm:col-span-2 lg:col-span-3 mt-[20px]">
                  <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block">
                    মন্তব্য / নোট
                  </label>
                  <textarea

                    rows="3"
                    value={student.note}
                    onChange={(e) => handleStudentChange(index, "note", e.target.value)}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-50 border-1 border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:ring-0.5 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all"
                    placeholder="শিক্ষার্থী সম্পর্কে বিস্তারিত তথ্য লিখুন..."
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Navigation & Submit Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t-2 border-slate-100">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleReset}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-red-500 text-white rounded-[8px] hover:bg-red-700 transition-all shadow-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
              ফর্ম রিসেট
            </button>
            {activeTab !== "student" && (
              <button
                type="button"
                onClick={handlePrevTab}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-slate-100 text-slate-700 rounded-[8px] hover:bg-slate-200 transition-all shadow-sm cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                পূর্ববর্তী
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            {isEdit && activeTab !== "academic" && (
              <button
                key="edit-save-btn"
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-emerald-50 text-[#1C7D5A] border border-[#1C7D5A]/30 rounded-[8px] hover:bg-emerald-100 transition-all shadow-sm cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-5 h-5" />
                {loading ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </button>
            )}

            {activeTab !== "academic" ? (
              <button
                key="next-tab-btn"
                type="button"
                onClick={handleNextTab}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#1C7D5A] text-white rounded-[8px] hover:bg-[#166548] transition-all shadow-sm cursor-pointer"
              >
                {activeTab === "student" ? "পরবর্তী: অভিভাবকের তথ্য" : "পরবর্তী: একাডেমিক তথ্য"}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                key="submit-btn"
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold bg-[#1C7D5A] text-white rounded-[8px] hover:bg-[#166548] transition-all shadow-sm cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-5 h-5" />
                {loading ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Voucher Modal */}
      {showVoucher && (
        <VoucherModal
          formData={formData}
          onClose={() => {
            setShowVoucher(false);
            handleReset();
          }}
        />
      )}

      {/* Off-screen Printable Admission Form Template for PDF Download */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-99999px",
          top: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <AdmissionFormPdfTemplate
          ref={admissionFormRef}
          formData={formData}
          madrasa={currentMadrasa}
          classes={classes}
          sections={allSections}
        />
      </div>
    </div>
  );
};

export default CreateAdmission;





