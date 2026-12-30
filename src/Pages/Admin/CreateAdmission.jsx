import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ImagePlus,
  UserCheck,
  Search,
  Upload,
  Plus,
  Trash2,
  Loader2,
  Check,
  AlertTriangle,
  Users,
  Phone,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { useAuth } from "../../context/AuthContext";
import VoucherModal from "../../components/VoucherModal/VoucherModal";
import {
  compressImageFile,
  ACADEMIC_YEAR_OPTIONS,
  toBnNumber,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

const STEPS = [
  { id: 1, key: "student", label: "শিক্ষার্থীর তথ্য" },
  { id: 2, key: "parent", label: "অভিভাবকের তথ্য" },
  { id: 3, key: "academic", label: "একাডেমিক তথ্য" },
];

const DEFAULT_BOARDING = {
  enrolled: false,
  residential_type: "Non-Residential",
  meal_plan_id: "full_3_meals",
  monthly_fee: 0,
  waiver_percent: 0,
  billing_mode: "Fixed",
};

const DEFAULT_TRANSPORT = {
  required: false,
  route_id: "",
  route: "",
  stoppage: "",
  trip_type: "Both",
  monthly_fee: 0,
  waiver_percent: 0,
};

const createBlankStudent = () => ({
  firstName: "",
  gender: "Male",
  dateOfBirth: "",
  bloodGroup: "",
  class_id: "",
  section_id: "",
  roll_number: "",
  rollMode: "auto",
  photo: "",
  residentialType: "Residential",
  presentAddress: "",
  permanentAddress: "",
  previousInstitution: "",
  previousClass: "",
  note: "",
  boarding: {
    ...DEFAULT_BOARDING,
    enrolled: true,
    residential_type: "Residential",
    meal_plan_id: "full_3_meals",
    monthly_fee: 3500,
    waiver_percent: 0,
  },
  hostel: { required: true, roomType: "" },
  transport: { ...DEFAULT_TRANSPORT },
  fees: {},
});

const DEFAULT_GUARDIAN = {
  fatherName: "",
  fatherOccupation: "",
  contact: "",
  motherName: "",
  motherOccupation: "",
  motherContact: "",
  email: "",
  presentAddress: "",
  permanentAddress: "",
  address: "",
  localGuardianName: "",
  localGuardianOccupation: "",
  localGuardianRelation: "",
  fatherPhoto: "",
  motherPhoto: "",
  guardianNID: "",
};

const PAY_TYPE_LABELS = {
  Monthly: "মাসিক",
  Yearly: "বাৎসরিক",
  "One-Time": "এককালীন",
};

const EMPTY_RES_PRESETS = {
  Residential: [],
  "Non-Residential": [],
  Lillah: [],
};

const CreateAdmission = () => {
  const { currentMadrasa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isEdit = searchParams.get("edit") === "true";
  const editId = searchParams.get("id");

  const madrasaId = currentMadrasa?._id || currentMadrasa?.id || "default";
  const presetStorageKey = `madrasa_admission_fee_presets_${madrasaId}`;

  const [currentStep, setCurrentStep] = useState(1);
  const [sameAsPresent, setSameAsPresent] = useState(false);
  const [resFeePresets, setResFeePresets] = useState(EMPTY_RES_PRESETS);
  const [showAddFeeModal, setShowAddFeeModal] = useState(false);
  const [newFeeName, setNewFeeName] = useState("");
  const [newFeePayType, setNewFeePayType] = useState("Monthly");
  const [addingFee, setAddingFee] = useState(false);

  // Parent step mode: "search" (Screen 3) or "new" (Screen 4)
  const [parentMode, setParentMode] = useState(isEdit ? "new" : "search");
  const [guardianQuery, setGuardianQuery] = useState("");
  const debouncedGuardianQuery = useDebouncedValue(guardianQuery, 350);
  const [guardianResults, setGuardianResults] = useState([]);
  const [guardianSearching, setGuardianSearching] = useState(false);
  const [selectedGuardianMeta, setSelectedGuardianMeta] = useState(null);

  // Reference lists from backend
  const [classes, setClasses] = useState([]);
  const [allSections, setAllSections] = useState([]);
  const [feeCatalog, setFeeCatalog] = useState([]);
  const [feeAmountsByHead, setFeeAmountsByHead] = useState({});
  const [loadingFees, setLoadingFees] = useState(false);

  // Form state
  const getDefaultBillingStart = (dateStr) => {
    const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 7);
    const yr = d.getFullYear();
    const mo = d.getMonth() + 1;
    // If admitted on or after the 20th, default monthly billing to the next month
    if (d.getDate() >= 20) {
      const nextMo = mo === 12 ? 1 : mo + 1;
      const nextYr = mo === 12 ? yr + 1 : yr;
      return `${nextYr}-${String(nextMo).padStart(2, "0")}`;
    }
    return `${yr}-${String(mo).padStart(2, "0")}`;
  };

  const [academicYear, setAcademicYear] = useState("2026");
  const [admissionDate, setAdmissionDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [billingStartMonth, setBillingStartMonth] = useState(() =>
    getDefaultBillingStart(new Date().toISOString().split("T")[0])
  );
  const [billingStartEdited, setBillingStartEdited] = useState(false);
  const [position, setPosition] = useState("New");
  const [student, setStudent] = useState(() => createBlankStudent());
  const [guardian, setGuardian] = useState({ ...DEFAULT_GUARDIAN });
  const [guardianId, setGuardianId] = useState(null);

  // Submission / modals
  const [loadingInit, setLoadingInit] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [rollingAuto, setRollingAuto] = useState(false);
  const [showVoucher, setShowVoucher] = useState(false);
  const [limitError, setLimitError] = useState(null);
  const [createdSummary, setCreatedSummary] = useState(null);
  const photoInputRef = useRef(null);

  // Fetch classes & sections (NO full parent table dump!)
  useEffect(() => {
    let active = true;
    Promise.all([
      axiosInstance.get("/v1/classes"),
      axiosInstance.get("/v1/sections"),
    ])
      .then(([clsRes, secRes]) => {
        if (!active) return;
        if (clsRes.data?.success) setClasses(clsRes.data.data || []);
        if (secRes.data?.success) setAllSections(secRes.data.data || []);
      })
      .catch((err) => console.error("Admission init error:", err));
    return () => {
      active = false;
    };
  }, []);

  // Fetch dynamic Fee Setup items (fee heads/setups + fee types)
  const fetchFeeCatalog = useCallback(async () => {
    setLoadingFees(true);
    try {
      const [headsRes, typesRes] = await Promise.all([
        axiosInstance.get("/fee-setup/v1/heads").catch(() => ({ data: { success: false, data: [] } })),
        axiosInstance.get("/fee-type/v1").catch(() => ({ data: { success: false, data: [] } })),
      ]);

      const merged = [];
      const seenNames = new Set();
      const activeHeads = [];

      if (headsRes.data?.success && Array.isArray(headsRes.data.data)) {
        for (const h of headsRes.data.data) {
          const name = String(h.name || "").trim();
          if (!name || String(h.status || "active").toLowerCase() === "inactive") continue;
          const lower = name.toLowerCase();
          if (seenNames.has(lower)) continue;
          seenNames.add(lower);
          const headId = h.id ?? h._id;
          activeHeads.push(headId);
          merged.push({
            key: `head-${headId}`,
            id: headId,
            source: "head",
            name,
            payType: h.frequency_type || h.type || "",
            description: h.description || "",
          });
        }
      }

      if (typesRes.data?.success && Array.isArray(typesRes.data.data)) {
        for (const ft of typesRes.data.data) {
          const name = String(ft.name || "").trim();
          if (!name || String(ft.status || "active").toLowerCase() === "inactive") continue;
          const lower = name.toLowerCase();
          if (seenNames.has(lower)) continue;
          seenNames.add(lower);
          const typeId = ft.id ?? ft._id;
          merged.push({
            key: `type-${typeId}`,
            id: typeId,
            source: "type",
            name,
            payType: ft.pay_type || "",
            description: ft.description || "",
          });
        }
      }

      setFeeCatalog(merged);

      if (activeHeads.length > 0) {
        const setupResults = await Promise.all(
          activeHeads.map((hid) =>
            axiosInstance
              .get(`/fee-setup/v1/setups/${hid}`)
              .then((res) => ({ hid, rows: res.data?.success ? res.data.data || [] : [] }))
              .catch(() => ({ hid, rows: [] }))
          )
        );
        const amountMap = {};
        for (const { hid, rows } of setupResults) {
          amountMap[String(hid)] = {};
          for (const row of rows) {
            if (String(row.status || "active").toLowerCase() === "inactive") continue;
            amountMap[String(hid)][String(row.class_id)] = Number(row.amount || 0);
          }
        }
        setFeeAmountsByHead(amountMap);
      } else {
        setFeeAmountsByHead({});
      }
    } catch (err) {
      console.error("Failed to fetch fee setup:", err);
    } finally {
      setLoadingFees(false);
    }
  }, []);

  useEffect(() => {
    fetchFeeCatalog();
  }, [fetchFeeCatalog]);

  // Load edit student data
  useEffect(() => {
    if (!isEdit || !editId) return;
    let active = true;
    setLoadingInit(true);
    axiosInstance
      .get(`/v1/students/${editId}`)
      .then((res) => {
        if (!active || !res.data?.success) return;
        const st = res.data.data;
        const g = st.guardian || {};
        setAcademicYear(st.academicYear || "2026");
        const admIso = st.admissionDate
          ? new Date(st.admissionDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0];
        setAdmissionDate(admIso);
        if (st.billing_start_month || st.billingStartMonth) {
          setBillingStartMonth(st.billing_start_month || st.billingStartMonth);
          setBillingStartEdited(true);
        } else {
          setBillingStartMonth(admIso.slice(0, 7));
        }
        setPosition("Existing");
        setGuardianId(st.guardian_id || g.id || null);
        setParentMode("new");
        setGuardian({
          fatherName: g.fatherName || "",
          fatherOccupation: g.fatherOccupation || "",
          contact: g.contact || "",
          motherName: g.motherName || "",
          motherOccupation: g.motherOccupation || "",
          motherContact: g.motherContact || "",
          email: g.email || "",
          presentAddress: g.presentAddress || g.address || st.presentAddress || "",
          permanentAddress: g.permanentAddress || g.address || st.permanentAddress || "",
          address: g.address || "",
          localGuardianName: g.localGuardianName || "",
          localGuardianOccupation: g.localGuardianOccupation || "",
          localGuardianRelation: g.localGuardianRelation || "",
          fatherPhoto: g.fatherPhoto || "",
          motherPhoto: g.motherPhoto || "",
          guardianNID: g.guardianNID || "",
        });

        const resType =
          st.residentialType ||
          st.boarding?.residential_type ||
          (st.hostel?.required ? "Residential" : "Non-Residential");

        setStudent({
          id: st.id,
          _id: st.id,
          student_id: st.student_id,
          firstName: st.fullName || st.firstName || "",
          gender: st.gender || "Male",
          dateOfBirth: st.dateOfBirth ? new Date(st.dateOfBirth).toISOString().split("T")[0] : "",
          bloodGroup: st.bloodGroup || "",
          class_id: st.class_id || "",
          section_id: st.section_id || "",
          roll_number: st.roll_number || "",
          rollMode: "manual",
          photo: st.photo || "",
          residentialType: resType,
          presentAddress: st.presentAddress || g.presentAddress || g.address || "",
          permanentAddress: st.permanentAddress || g.permanentAddress || g.address || "",
          previousInstitution: st.previousInstitution || "",
          previousClass: st.previousClass || "",
          note: st.note || "",
          boarding: st.boarding
            ? { ...DEFAULT_BOARDING, ...st.boarding }
            : { ...DEFAULT_BOARDING, enrolled: resType !== "Non-Residential", residential_type: resType },
          hostel: st.hostel || { required: resType !== "Non-Residential", roomType: "" },
          transport: st.transport ? { ...DEFAULT_TRANSPORT, ...st.transport } : { ...DEFAULT_TRANSPORT },
          fees: st.fees || {},
        });
      })
      .catch(() => toast.error("সম্পাদনার জন্য শিক্ষার্থীর তথ্য লোড করা যায়নি"))
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, editId]);

  // Pre-fill from Online Admission approval
  useEffect(() => {
    if (!location.state?.preFill || !location.state?.applicationData) return;
    const app = location.state.applicationData;
    const g = app.guardian || {};
    const firstAppStudent = Array.isArray(app.students) && app.students.length > 0
      ? app.students[0]
      : app.student || null;

    const present =
      g.presentAddress || g.address?.present || (typeof g.address === "string" ? g.address : "") || "";
    const permanent =
      g.permanentAddress || g.address?.permanent || (typeof g.address === "string" ? g.address : "") || "";

    setAcademicYear(app.academic_year || "2026");
    setParentMode("new");
    setGuardian({
      ...DEFAULT_GUARDIAN,
      fatherName: g.fatherName || app.guardian_name || "",
      motherName: g.motherName || "",
      fatherOccupation: g.fatherOccupation || "",
      motherOccupation: g.motherOccupation || "",
      contact: g.fatherContact || g.contact || app.guardian_phone || "",
      motherContact: g.motherContact || "",
      email: g.email || "",
      presentAddress: present,
      permanentAddress: permanent,
      address: present || permanent,
      localGuardianName: g.localGuardianName || "",
      localGuardianOccupation: g.localGuardianOccupation || "",
      localGuardianRelation: g.localGuardianRelation || "",
      fatherPhoto: g.fatherPhoto || g.fatherNID || "",
      motherPhoto: g.motherPhoto || g.motherNID || "",
      guardianNID: g.guardianNID || "",
    });

    if (firstAppStudent) {
      setStudent({
        ...createBlankStudent(),
        firstName: firstAppStudent.name || firstAppStudent.firstName || app.student_name || "",
        gender: String(firstAppStudent.gender || "").toLowerCase() === "female" ? "Female" : "Male",
        dateOfBirth: firstAppStudent.dob || firstAppStudent.dateOfBirth || "",
        bloodGroup: firstAppStudent.bloodGroup || "",
        class_id: firstAppStudent.appliedClass || firstAppStudent.class_id || app.desired_class_id || "",
        section_id: firstAppStudent.section || firstAppStudent.section_id || "",
        photo: firstAppStudent.photo || "",
        presentAddress: present,
        permanentAddress: permanent,
        note: firstAppStudent.note || "",
      });
    }
    toast.success("অনলাইন আবেদন থেকে তথ্য লোড হয়েছে");
  }, [location.state]);

  // Backend guardian search (only runs when user types!)
  useEffect(() => {
    if (parentMode !== "search") return;
    const term = debouncedGuardianQuery.trim();
    if (term.length < 2) {
      setGuardianResults([]);
      return;
    }
    let active = true;
    setGuardianSearching(true);
    axiosInstance
      .get("/v1/parents", { params: { search: term, limit: 8 } })
      .then((res) => {
        if (active && res.data?.success) setGuardianResults(res.data.data || []);
      })
      .catch(() => {
        if (active) setGuardianResults([]);
      })
      .finally(() => {
        if (active) setGuardianSearching(false);
      });
    return () => {
      active = false;
    };
  }, [parentMode, debouncedGuardianQuery]);

  // Helper: fetch sections belonging to a class from preloaded small list
  const getSectionsForClass = useCallback(
    (classId) => {
      if (!classId) return [];
      return allSections.filter((s) => {
        const cid = s.class_id?._id || s.class_id || s.classId?._id || s.classId;
        return String(cid) === String(classId);
      });
    },
    [allSections]
  );

  // Backend indexed next-roll fetcher for Step 3
  const fetchNextRoll = useCallback(
    async (overrideClassId, overrideSectionId, overrideYear) => {
      const cid = overrideClassId ?? student?.class_id;
      const sid = overrideSectionId !== undefined ? overrideSectionId : student?.section_id;
      const yr = overrideYear ?? academicYear;
      if (!cid || isEdit) return;

      setRollingAuto(true);
      try {
        const res = await axiosInstance.get("/v1/students/next-roll", {
          params: { class_id: cid, section_id: sid || "", academicYear: yr },
        });
        if (res.data?.success && res.data.data?.nextRoll) {
          const baseNum = Number(res.data.data.nextNumber || 1);
          const rollStr = String(baseNum).padStart(3, "0");
          setStudent((prev) => ({ ...prev, roll_number: rollStr }));
        }
      } catch {
        // Ignore silent roll fetch failure; user can enter manually
      } finally {
        setRollingAuto(false);
      }
    },
    [student?.class_id, student?.section_id, academicYear, isEdit]
  );

  // Trigger auto-roll when on Step 1 in auto mode
  useEffect(() => {
    if (currentStep !== 1 || isEdit) return;
    if (student.class_id && student.rollMode === "auto" && !student.roll_number) {
      fetchNextRoll(student.class_id, student.section_id, academicYear);
    }
  }, [currentStep, student.class_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateStudentField = (field, value) => {
    setStudent((prev) => ({ ...prev, [field]: value }));
  };

  const getDefaultFeeAmount = useCallback(
    (feeItem, classId) => {
      if (!feeItem || feeItem.source !== "head" || !classId) return 0;
      const val = feeAmountsByHead[String(feeItem.id)]?.[String(classId)];
      return val !== undefined ? Number(val || 0) : 0;
    },
    [feeAmountsByHead]
  );

  // Load saved per-institution residential fee presets from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(presetStorageKey);
      if (!raw) {
        setResFeePresets(EMPTY_RES_PRESETS);
        return;
      }
      const parsed = JSON.parse(raw);
      const nextPresets = {
        Residential: Array.isArray(parsed?.Residential) ? parsed.Residential : [],
        "Non-Residential": Array.isArray(parsed?.["Non-Residential"]) ? parsed["Non-Residential"] : [],
        Lillah: Array.isArray(parsed?.Lillah) ? parsed.Lillah : [],
      };
      setResFeePresets(nextPresets);

      if (!isEdit) {
        setStudent((prev) => {
          if (Object.keys(prev.fees || {}).length > 0) return prev;
          const list = nextPresets[prev.residentialType] || [];
          if (list.length === 0) return prev;
          const preselected = {};
          for (const item of list) {
            const matched = feeCatalog.find(
              (f) => f.name.toLowerCase() === item.name.toLowerCase()
            );
            preselected[item.name] = matched ? getDefaultFeeAmount(matched, prev.class_id) : 0;
          }
          return { ...prev, fees: preselected };
        });
      }
    } catch {
      setResFeePresets(EMPTY_RES_PRESETS);
    }
  }, [presetStorageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const persistResPresets = (nextPresets) => {
    setResFeePresets(nextPresets);
    try {
      localStorage.setItem(presetStorageKey, JSON.stringify(nextPresets));
    } catch {
      // Ignore storage quota errors
    }
  };

  const toggleStudentFee = (feeName, checked, defaultAmount = 0) => {
    setStudent((prev) => {
      const nextFees = { ...(prev.fees || {}) };
      if (checked) {
        nextFees[feeName] =
          nextFees[feeName] !== undefined ? nextFees[feeName] : Number(defaultAmount || 0);
      } else {
        delete nextFees[feeName];
      }
      return { ...prev, fees: nextFees };
    });
  };

  const updateStudentFeeAmount = (feeName, value) => {
    setStudent((prev) => {
      const normalized = value === "" ? "" : Math.max(0, Number(value));
      return {
        ...prev,
        fees: {
          ...(prev.fees || {}),
          [feeName]: normalized,
        },
      };
    });
  };

  const handleResidentialChange = (resType) => {
    const presetList = resFeePresets[resType] || [];
    setStudent((prev) => {
      const isLillah = resType === "Lillah";
      const isNonRes = resType === "Non-Residential";
      const nextFees = {};
      for (const item of presetList) {
        const matched = feeCatalog.find(
          (f) => f.name.toLowerCase() === item.name.toLowerCase()
        );
        nextFees[item.name] = matched ? getDefaultFeeAmount(matched, prev.class_id) : 0;
      }
      return {
        ...prev,
        residentialType: resType,
        fees: isEdit ? prev.fees : nextFees,
        hostel: { ...(prev.hostel || {}), required: !isNonRes },
        boarding: {
          ...(prev.boarding || DEFAULT_BOARDING),
          enrolled: !isNonRes,
          residential_type: resType,
          meal_plan_id: isLillah ? "lillah_free" : isNonRes ? "daycare_lunch" : "full_3_meals",
          monthly_fee: isLillah ? 0 : isNonRes ? 0 : prev.boarding?.monthly_fee || 3500,
          waiver_percent: isLillah ? 100 : 0,
        },
      };
    });
  };

  const handleAddFeeType = async () => {
    const trimmedName = newFeeName.trim();
    if (!trimmedName) {
      toast.error("ফী টাইপের নাম লিখুন");
      return;
    }

    setAddingFee(true);
    try {
      await axiosInstance.post("/fee-type/v1", {
        name: trimmedName,
        pay_type: newFeePayType,
        status: "active",
      });
    } catch (err) {
      // 409 means this fee type already exists for this madrasa; still link to preset
      if (err.response?.status !== 409) {
        toast.error(err.response?.data?.message || "ফী টাইপ যোগ করা যায়নি");
        setAddingFee(false);
        return;
      }
    }

    const resKey = student.residentialType || "Residential";
    const currentList = resFeePresets[resKey] || [];
    const exists = currentList.some(
      (item) => item.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (!exists) {
      const nextPresets = {
        ...resFeePresets,
        [resKey]: [...currentList, { name: trimmedName, payType: newFeePayType }],
      };
      persistResPresets(nextPresets);
    }

    const matched = feeCatalog.find(
      (f) => f.name.toLowerCase() === trimmedName.toLowerCase()
    );
    const defaultAmt = matched ? getDefaultFeeAmount(matched, student.class_id) : 0;

    setStudent((prev) => ({
      ...prev,
      fees: {
        ...(prev.fees || {}),
        [trimmedName]: prev.fees?.[trimmedName] ?? defaultAmt,
      },
    }));

    fetchFeeCatalog();
    setNewFeeName("");
    setNewFeePayType("Monthly");
    setShowAddFeeModal(false);
    setAddingFee(false);
    toast.success("ফী টাইপ যোগ করা হয়েছে");
  };

  const handleRemovePresetFee = (feeName) => {
    const resKey = student.residentialType || "Residential";
    const nextPresets = {
      ...resFeePresets,
      [resKey]: (resFeePresets[resKey] || []).filter(
        (item) => item.name.toLowerCase() !== feeName.toLowerCase()
      ),
    };
    persistResPresets(nextPresets);
    toggleStudentFee(feeName, false);
  };

  const handleStudentPhotoUpload = async (file) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 320, maxHeight: 320, quality: 0.78 });
      updateStudentField("photo", compressed);
    } catch (err) {
      toast.error(err.message || "ছবি আপলোড করা যায়নি");
    }
  };

  const handleNidUpload = async (field, file) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 960, maxHeight: 640, quality: 0.75 });
      setGuardian((prev) => ({ ...prev, [field]: compressed }));
      toast.success("ডকুমেন্ট যুক্ত হয়েছে");
    } catch (err) {
      toast.error(err.message || "ডকুমেন্ট আপলোড করা যায়নি");
    }
  };

  const handleSelectExistingGuardian = (g) => {
    const gId = g._id || g.id;
    setGuardianId(gId);
    setSelectedGuardianMeta(g);
    setGuardian({
      ...DEFAULT_GUARDIAN,
      fatherName: g.fatherName || "",
      fatherOccupation: g.fatherOccupation || "",
      contact: g.contact || "",
      motherName: g.motherName || "",
      motherOccupation: g.motherOccupation || "",
      motherContact: g.motherContact || "",
      email: g.email || "",
      presentAddress: g.presentAddress || g.address || "",
      permanentAddress: g.permanentAddress || g.address || "",
      address: g.address || "",
      localGuardianName: g.localGuardianName || "",
      localGuardianOccupation: g.localGuardianOccupation || "",
      localGuardianRelation: g.localGuardianRelation || "",
    });
    setGuardianQuery("");
    setGuardianResults([]);
    toast.success(`অভিভাবক '${g.fatherName}' নির্বাচিত হয়েছেন`);
  };

  // Step validation
  const validateStep = (step) => {
    if (step === 1) {
      if (!student.firstName?.trim()) return "পূর্ণ নাম লিখুন";
      if (!student.gender) return "লিঙ্গ নির্বাচন করুন";
      if (!student.dateOfBirth) return "জন্ম তারিখ দিন";
      if (!student.class_id) return "ক্লাস নির্বাচন করুন";
      if (student.rollMode === "manual" && !String(student.roll_number || "").trim()) {
        return "রোল নম্বর লিখুন অথবা অটো মোড নির্বাচন করুন";
      }
      if (!student.presentAddress?.trim()) return "বর্তমান ঠিকানা লিখুন";
      if (!student.permanentAddress?.trim()) return "স্থায়ী ঠিকানা লিখুন";
      return null;
    }

    if (step === 2) {
      if (guardianId && parentMode === "search") return null;
      if (!guardian.fatherName?.trim()) return "পিতার নাম লিখুন";
      if (!guardian.contact?.trim()) return "পিতার মোবাইল নম্বর লিখুন";
      if (!guardian.motherName?.trim() && !isEdit) return "মাতার নাম লিখুন";
      return null;
    }

    if (step === 3) {
      if (!academicYear) return "সেশন নির্বাচন করুন";
      if (!admissionDate) return "ভর্তির তারিখ দিন";
      return null;
    }

    return null;
  };

  const handleNext = () => {
    const err = validateStep(currentStep);
    if (err) {
      toast.error(err);
      return;
    }
    setCurrentStep((s) => Math.min(3, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (submitting) return;

    for (const step of [1, 2, 3]) {
      const err = validateStep(step);
      if (err) {
        setCurrentStep(step);
        toast.error(err);
        return;
      }
    }

    const primaryPresent = student.presentAddress?.trim() || guardian.presentAddress?.trim() || "";
    const primaryPermanent = student.permanentAddress?.trim() || guardian.permanentAddress?.trim() || "";

    const activePresets = resFeePresets[student.residentialType || "Residential"] || [];
    const feePayTypes = {};
    for (const [feeName] of Object.entries(student.fees || {})) {
      const presetMatch = activePresets.find((p) => p.name.toLowerCase() === feeName.toLowerCase());
      const catalogMatch = feeCatalog.find((f) => f.name.toLowerCase() === feeName.toLowerCase());
      if (presetMatch?.payType || catalogMatch?.payType) {
        feePayTypes[feeName] = presetMatch?.payType || catalogMatch?.payType;
      }
    }

    const payload = {
      academicYear,
      admissionDate,
      billingStartMonth,
      position,
      guardian_id: guardianId || null,
      guardian: {
        fatherName: guardian.fatherName.trim(),
        fatherOccupation: guardian.fatherOccupation || "",
        contact: guardian.contact.trim(),
        motherName: guardian.motherName || "",
        motherOccupation: guardian.motherOccupation || "",
        motherContact: guardian.motherContact || "",
        email: guardian.email || "",
        address: primaryPresent || primaryPermanent,
        presentAddress: primaryPresent,
        permanentAddress: primaryPermanent,
        localGuardianName: guardian.localGuardianName || "",
        localGuardianOccupation: guardian.localGuardianOccupation || "",
        localGuardianRelation: guardian.localGuardianRelation || "",
        fatherPhoto: guardian.fatherPhoto || "",
        motherPhoto: guardian.motherPhoto || "",
        guardianNID: guardian.guardianNID || "",
      },
      students: [
        {
          ...(student.id ? { id: student.id, _id: student.id } : {}),
          firstName: student.firstName.trim(),
          gender: student.gender,
          dateOfBirth: student.dateOfBirth,
          bloodGroup: student.bloodGroup || "",
          class_id: student.class_id,
          section_id: student.section_id || null,
          roll_number: student.roll_number || "",
          photo: student.photo || "",
          residentialType: student.residentialType,
          presentAddress: student.presentAddress || primaryPresent,
          permanentAddress: student.permanentAddress || primaryPermanent,
          previousInstitution: student.previousInstitution || "",
          previousClass: student.previousClass || "",
          note: student.note || "",
          hostel: { required: student.residentialType !== "Non-Residential", roomType: student.hostel?.roomType || "" },
          boarding: {
            ...DEFAULT_BOARDING,
            ...(student.boarding || {}),
            enrolled: student.residentialType !== "Non-Residential",
            residential_type: student.residentialType,
          },
          transport: { ...DEFAULT_TRANSPORT, ...(student.transport || {}) },
          fees: Object.fromEntries(
            Object.entries(student.fees || {}).map(([k, v]) => [k, Number(v) || 0])
          ),
          feePayTypes,
          billingStartMonth,
        },
      ],
    };

    setSubmitting(true);
    try {
      const res = isEdit
        ? await axiosInstance.put("/v1/admission", { ...payload, student_id: Number(editId), guardianId })
        : await axiosInstance.post("/v1/admission", payload);

      if (res.data?.success) {
        toast.success(isEdit ? "শিক্ষার্থীর তথ্য সফলভাবে আপডেট হয়েছে!" : "ভর্তি সফলভাবে সম্পন্ন হয়েছে!");

        if (!isEdit && location.state?.preFill && location.state?.applicationData?._id) {
          axiosInstance
            .put(`/v1/online-admission/${location.state.applicationData._id}/status`, {
              status: "approved",
            })
            .catch(() => { });
        }

        if (isEdit) {
          navigate("/admin/student/list");
        } else {
          setCreatedSummary({
            ...payload,
            students: payload.students.map((st, idx) => ({
              ...st,
              id: res.data.data?.studentIds?.[idx] || res.data.data?.studentId || st.id || null,
              student_id: res.data.data?.studentCodes?.[idx] || res.data.data?.studentCode || "",
              roll_number: st.roll_number || res.data.data?.rollNumber || "",
            })),
          });
          setShowVoucher(true);
        }
      }
    } catch (err) {
      if (err.response?.status === 403 && String(err.response?.data?.message || "").includes("capacity")) {
        const msg = err.response.data.message;
        const limitMatch = msg.match(/allows up to (\d+)/);
        const currentMatch = msg.match(/currently have (\d+)/);
        setLimitError({
          limit: limitMatch ? limitMatch[1] : "—",
          current: currentMatch ? currentMatch[1] : "—",
        });
      } else {
        toast.error(err.response?.data?.message || "ভর্তি প্রক্রিয়া সম্পন্ন করা যায়নি");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A]" />
        <p className="text-sm font-bold text-slate-500">তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  const progressWidth = currentStep === 1 ? "20%" : currentStep === 2 ? "52%" : "100%";

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[#f7f6f2] animate-in fade-in duration-300">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={() => navigate("/admin/student/list")}
          className="inline-flex items-center gap-2 text-[#123628] hover:text-[#1C7D5A] text-base sm:text-lg font-extrabold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-[#1C7D5A]" />
          <span>{isEdit ? "শিক্ষার্থীর তথ্য সম্পাদনা" : "নতুন শিক্ষার্থী ভর্তি"}</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/admin/admissions/online")}
          className="px-5 py-2 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold shadow-xs transition-all cursor-pointer"
        >
          অনলাইন ভর্তি
        </button>
      </div>

      {/* Horizontal 3-Step Stepper */}
      <div className="max-w-3xl mx-auto mb-7 px-2">
        <div className="grid grid-cols-3 text-center mb-2.5">
          {STEPS.map((st) => {
            const active = currentStep === st.id;
            const passed = currentStep > st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  if (st.id <= currentStep) setCurrentStep(st.id);
                }}
                className={`text-sm sm:text-base font-extrabold transition-colors ${active
                  ? "text-[#123628]"
                  : passed
                    ? "text-[#1C7D5A] cursor-pointer"
                    : "text-[#123628]/65"
                  }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>

        <div className="relative h-2.5 w-full rounded-full bg-[#f1efef] shadow-inner overflow-visible">
          <div
            className="h-full rounded-full bg-[#1a4a37] transition-all duration-300"
            style={{ width: progressWidth }}
          />
          {[16.66, 50, 83.33].map((pos, idx) => {
            const stepNum = idx + 1;
            const isActive = currentStep === stepNum;
            const isDone = currentStep > stepNum;
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => {
                  if (stepNum <= currentStep) setCurrentStep(stepNum);
                }}
                style={{ left: `${pos}%` }}
                aria-label={`Step ${stepNum}`}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#123628] transition-all ${isActive
                  ? "w-6 h-6 bg-[#EAB33C] shadow-md scale-110"
                  : isDone
                    ? "w-5.5 h-5.5 bg-[#EAB33C] cursor-pointer"
                    : "w-5.5 h-5.5 bg-[#EAB33C]/90"
                  }`}
              />
            );
          })}
        </div>
      </div>

      {/* Main Step Card */}
      <form onSubmit={handleSubmit} className="max-w-5xl mx-auto">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_10px_28px_-16px_rgba(15,23,42,0.14)] p-5 sm:p-8">
          {/* ============ STEP 1: শিক্ষার্থীর তথ্য ============ */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-[190px_1fr] gap-6">
                {/* Left Photo Upload Tile */}
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-[190px] aspect-[3/3.4] rounded-xl border-2 border-dashed border-slate-200 bg-[#f9fbfa] hover:border-[#1C7D5A] transition-colors flex flex-col items-center justify-center relative overflow-hidden group">
                    {student.photo ? (
                      <>
                        <img
                          src={student.photo}
                          alt="Student preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="p-2 rounded-full bg-white text-[#123628] cursor-pointer"
                            title="ছবি পরিবর্তন করুন"
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStudentField("photo", "")}
                            className="p-2 rounded-full bg-rose-500 text-white cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="w-full h-full flex flex-col items-center justify-center p-4 text-center cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-2.5">
                          <Camera className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-extrabold text-slate-700">ছবি আপলোড করুন</p>
                        <p className="text-[10px] font-semibold text-slate-400 mt-1">
                          JPG/PNG · সর্বোচ্চ 2MB
                        </p>
                      </button>
                    )}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        handleStudentPhotoUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>

                {/* Right Form Fields */}
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        পূর্ণ নাম <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={student.firstName}
                        onChange={(e) => updateStudentField("firstName", e.target.value)}
                        placeholder="শিক্ষার্থীর পূর্ণ নাম লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        লিঙ্গ <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={student.gender}
                        onChange={(e) => updateStudentField("gender", e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      >
                        <option value="Male">ছাত্র</option>
                        <option value="Female">ছাত্রী</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        জন্ম তারিখ <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={student.dateOfBirth}
                        onChange={(e) => updateStudentField("dateOfBirth", e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        রক্তের গ্রুপ
                      </label>
                      <select
                        value={student.bloodGroup}
                        onChange={(e) => updateStudentField("bloodGroup", e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      >
                        <option value="">রক্তের গ্রুপ নির্বাচন করুন</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Class, Section, Roll & Previous Institution */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        ক্লাস <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={student.class_id}
                        onChange={(e) => {
                          const cid = e.target.value;
                          setStudent((prev) => ({ ...prev, class_id: cid, section_id: "" }));
                          if (student.rollMode === "auto" && cid && !isEdit) {
                            fetchNextRoll(cid, "", academicYear);
                          }
                        }}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      >
                        <option value="">ক্লাস নির্বাচন করুন</option>
                        {classes.map((c) => (
                          <option key={c._id || c.id} value={c._id || c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        সেকশন
                      </label>
                      <select
                        value={student.section_id}
                        disabled={!student.class_id}
                        onChange={(e) => {
                          const sid = e.target.value;
                          updateStudentField("section_id", sid);
                          if (student.rollMode === "auto" && student.class_id && !isEdit) {
                            fetchNextRoll(student.class_id, sid, academicYear);
                          }
                        }}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] disabled:bg-slate-50"
                      >
                        <option value="">সেকশন নির্বাচন করুন</option>
                        {getSectionsForClass(student.class_id).map((sec) => (
                          <option key={sec._id || sec.id} value={sec._id || sec.id}>
                            {sec.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Full-width Roll Number with Auto/Manual toggle */}
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-extrabold text-slate-700">
                          রোল নম্বর <span className="text-rose-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const nextMode = student.rollMode === "auto" ? "manual" : "auto";
                            updateStudentField("rollMode", nextMode);
                            if (nextMode === "auto" && student.class_id && !isEdit) {
                              fetchNextRoll(
                                student.class_id,
                                student.section_id,
                                academicYear
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1C7D5A] hover:underline cursor-pointer"
                        >
                          {student.rollMode === "auto" ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5" /> ম্যানুয়াল
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3.5 h-3.5" /> অটো রোল
                            </>
                          )}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={student.roll_number}
                          disabled={student.rollMode === "auto" && rollingAuto}
                          onChange={(e) => {
                            updateStudentField("roll_number", e.target.value);
                            if (student.rollMode === "auto") {
                              updateStudentField("rollMode", "manual");
                            }
                          }}
                          placeholder={
                            student.rollMode === "auto"
                              ? "স্বয়ংক্রিয়ভাবে নির্ধারিত হবে"
                              : "রোল নম্বর লিখুন (যেমন: 001)"
                          }
                          className="w-full px-3.5 py-2.5 text-sm font-bold rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                        />
                        {rollingAuto && (
                          <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#1C7D5A]" />
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        পূর্ববর্তী প্রতিষ্ঠান
                      </label>
                      <input
                        type="text"
                        value={student.previousInstitution}
                        onChange={(e) => updateStudentField("previousInstitution", e.target.value)}
                        placeholder="পূর্ববর্তী মাদ্রাসা / স্কুলের নাম"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        পূর্ববর্তী ক্লাস
                      </label>
                      <input
                        type="text"
                        value={student.previousClass}
                        onChange={(e) => updateStudentField("previousClass", e.target.value)}
                        placeholder="পূর্ববর্তী শ্রেণির নাম"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Addresses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    বর্তমান ঠিকানা <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={student.presentAddress}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStudent((prev) => ({
                        ...prev,
                        presentAddress: val,
                        permanentAddress: sameAsPresent ? val : prev.permanentAddress,
                      }));
                    }}
                    placeholder="বর্তমান ঠিকানা লিখুন"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    স্থায়ী ঠিকানা <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={student.permanentAddress}
                    disabled={sameAsPresent}
                    onChange={(e) => updateStudentField("permanentAddress", e.target.value)}
                    placeholder="স্থায়ী ঠিকানা লিখুন"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 disabled:bg-slate-50"
                  />
                  <label className="inline-flex items-center gap-2 mt-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsPresent}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSameAsPresent(checked);
                        if (checked) {
                          updateStudentField("permanentAddress", student.presentAddress);
                        }
                      }}
                      className="rounded accent-[#1C7D5A]"
                    />
                    বর্তমান ঠিকানার অনুরূপ
                  </label>
                </div>
              </div>

              {/* Remarks / Note */}
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                  মন্তব্য / নোট
                </label>
                <textarea
                  rows={2}
                  value={student.note}
                  onChange={(e) => updateStudentField("note", e.target.value)}
                  placeholder="শিক্ষার্থী সম্পর্কে বিস্তারিত তথ্য লিখুন..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
                />
              </div>
            </div>
          )}

          {/* ============ STEP 2: অভিভাবকের তথ্য ============ */}
          {currentStep === 2 && (
            <div className="space-y-6">
              {parentMode === "search" ? (
                /* Screen 3: Search Existing Parent */
                <div className="relative py-6 px-2 sm:px-6 rounded-xl border border-[#1C7D5A]/15 bg-[#fcfdfb]">
                  <div className="flex justify-end mb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setParentMode("new");
                        setGuardianId(null);
                        setSelectedGuardianMeta(null);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-xs sm:text-sm font-extrabold shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      নতুন প্যারেন্ট
                    </button>
                  </div>

                  <div className="max-w-xl mx-auto text-center space-y-2.5 mb-6">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                      <Users className="w-6 h-6" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#123628]">
                      বিদ্যমান অভিভাবক খুঁজুন অথবা নতুন অভিভাবক যুক্ত করুন
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                      একই পরিবারের একাধিক সন্তান থাকলে অভিভাবকের নাম বা মোবাইল নম্বর দিয়ে খুঁজে সরাসরি সংযুক্ত করুন। এতে একই অভিভাবক অ্যাকাউন্ট থেকে সব সন্তানের তথ্য সহজে পরিচালনা করা যাবে।
                    </p>
                  </div>

                  {/* Pill Search Input (Backend Indexed Search) */}
                  <div className="max-w-lg mx-auto relative">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#123628]/70" />
                    <input
                      type="text"
                      value={guardianQuery}
                      onChange={(e) => setGuardianQuery(e.target.value)}
                      placeholder="অভিভাবকের নাম বা মোবাইল নম্বর লিখুন..."
                      className="w-full pl-13 pr-10 py-3.5 rounded-full bg-[#f4f3ef] border border-transparent focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none transition-all"
                    />
                    {guardianSearching && (
                      <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#1C7D5A]" />
                    )}
                  </div>

                  {/* Selected Guardian Preview */}
                  {guardianId && selectedGuardianMeta && (
                    <div className="max-w-lg mx-auto mt-5 p-4 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/30 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#1C7D5A] text-white flex items-center justify-center shrink-0">
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#123628] truncate">
                            {selectedGuardianMeta.fatherName}
                          </p>
                          <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-[#1C7D5A]" />
                            {selectedGuardianMeta.contact}
                            {selectedGuardianMeta.childrenCount > 0 && (
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-white text-[10px] font-bold text-[#1C7D5A]">
                                {toBnNumber(selectedGuardianMeta.childrenCount)} জন সন্তান
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGuardianId(null);
                          setSelectedGuardianMeta(null);
                        }}
                        className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer shrink-0"
                      >
                        পরিবর্তন
                      </button>
                    </div>
                  )}

                  {/* Search Results */}
                  {!guardianSearching && debouncedGuardianQuery.trim().length >= 2 && (
                    <div className="max-w-lg mx-auto mt-4 space-y-2">
                      {guardianResults.length === 0 ? (
                        <div className="p-4 rounded-xl bg-white border border-slate-100 text-center text-xs font-semibold text-slate-500">
                          কোনো অভিভাবক পাওয়া যায়নি। উপরের{" "}
                          <button
                            type="button"
                            onClick={() => setParentMode("new")}
                            className="text-[#1C7D5A] font-extrabold underline cursor-pointer"
                          >
                            নতুন প্যারেন্ট
                          </button>{" "}
                          বাটনে ক্লিক করে যোগ করুন।
                        </div>
                      ) : (
                        guardianResults.map((g) => (
                          <button
                            key={g._id || g.id}
                            type="button"
                            onClick={() => handleSelectExistingGuardian(g)}
                            className="w-full p-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#1C7D5A] hover:bg-[#f4f9f6] flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-extrabold text-slate-800 truncate">
                                {g.fatherName}
                                {g.motherName ? ` ও ${g.motherName}` : ""}
                              </p>
                              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                মোবাইল: {g.contact}
                                {g.childrenCount > 0 ? ` · ${toBnNumber(g.childrenCount)} জন শিক্ষার্থী যুক্ত` : ""}
                              </p>
                            </div>
                            <span className="px-3 py-1 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] text-xs font-extrabold shrink-0">
                              নির্বাচন করুন
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Screen 4: New Parent Form + NID Upload Tiles */
                <div className="space-y-6">
                  {!isEdit && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setParentMode("search")}
                        className="px-3.5 py-1.5 rounded-lg border border-[#1C7D5A]/30 bg-[#e8f5f0] text-[#123628] text-xs font-bold hover:bg-[#d7eee4] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                        বিদ্যমান অভিভাবক খুঁজুন
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        পিতার নাম <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={guardian.fatherName}
                        onChange={(e) => setGuardian((p) => ({ ...p, fatherName: e.target.value }))}
                        placeholder="পিতার নাম লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        পিতার পেশা
                      </label>
                      <input
                        type="text"
                        value={guardian.fatherOccupation}
                        onChange={(e) => setGuardian((p) => ({ ...p, fatherOccupation: e.target.value }))}
                        placeholder="পিতার পেশা লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        মোবাইল নম্বর (পিতা) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={guardian.contact}
                        onChange={(e) => setGuardian((p) => ({ ...p, contact: e.target.value }))}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] font-outfit"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        মাতার নাম <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={guardian.motherName}
                        onChange={(e) => setGuardian((p) => ({ ...p, motherName: e.target.value }))}
                        placeholder="মাতার নাম লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        মাতার পেশা
                      </label>
                      <input
                        type="text"
                        value={guardian.motherOccupation}
                        onChange={(e) => setGuardian((p) => ({ ...p, motherOccupation: e.target.value }))}
                        placeholder="মাতার পেশা লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        মোবাইল নম্বর (মাতা)
                      </label>
                      <input
                        type="tel"
                        value={guardian.motherContact}
                        onChange={(e) => setGuardian((p) => ({ ...p, motherContact: e.target.value }))}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] font-outfit"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        স্থানীয় অভিভাবক
                      </label>
                      <input
                        type="text"
                        value={guardian.localGuardianName}
                        onChange={(e) => setGuardian((p) => ({ ...p, localGuardianName: e.target.value }))}
                        placeholder="স্থানীয় অভিভাবকের নাম লিখুন"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        সম্পর্ক
                      </label>
                      <input
                        type="text"
                        value={guardian.localGuardianRelation}
                        onChange={(e) => setGuardian((p) => ({ ...p, localGuardianRelation: e.target.value }))}
                        placeholder="শিক্ষার্থীর সাথে সম্পর্ক"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                        স্থানীয় অভিভাবকের মোবাইল নম্বর
                      </label>
                      <input
                        type="tel"
                        value={guardian.localGuardianOccupation}
                        onChange={(e) => setGuardian((p) => ({ ...p, localGuardianOccupation: e.target.value }))}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] font-outfit"
                      />
                    </div>
                  </div>

                  {/* 3 NID Upload Tiles */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
                    {[
                      { key: "fatherPhoto", label: "পিতার এনআইডি কার্ড", Icon: ImagePlus },
                      { key: "motherPhoto", label: "মাতার এনআইডি কার্ড", Icon: ImagePlus },
                      { key: "guardianNID", label: "অভিভাবকের এনআইডি কার্ড", Icon: UserCheck },
                    ].map((tile) => {
                      const TileIcon = tile.Icon;
                      const imgVal = guardian[tile.key];
                      return (
                        <div key={tile.key} className="flex flex-col items-center gap-2.5">
                          <label className="relative w-28 h-28 rounded-2xl bg-[#eaf5f0] border-2 border-dashed border-[#1C7D5A]/30 hover:border-[#1C7D5A] flex items-center justify-center cursor-pointer transition-all overflow-visible group">
                            {imgVal ? (
                              <img
                                src={imgVal}
                                alt={tile.label}
                                className="w-full h-full object-cover rounded-2xl"
                              />
                            ) : (
                              <TileIcon className="w-10 h-10 text-[#1C7D5A]" />
                            )}
                            <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#1C7D5A] text-white shadow-md flex items-center justify-center group-hover:scale-105 transition-transform">
                              {imgVal ? <Check className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                handleNidUpload(tile.key, e.target.files?.[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          <span className="text-xs font-extrabold text-[#123628]">{tile.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============ STEP 3: একাডেমিক তথ্য ============ */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    সেশন <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={academicYear}
                    onChange={(e) => {
                      const yr = e.target.value;
                      setAcademicYear(yr);
                      if (student.rollMode === "auto" && student.class_id && !isEdit) {
                        fetchNextRoll(student.class_id, student.section_id, yr);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  >
                    {ACADEMIC_YEAR_OPTIONS.map((yr) => (
                      <option key={yr.value} value={yr.value}>
                        {yr.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    ভর্তির তারিখ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={admissionDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setAdmissionDate(nextDate);
                      if (!billingStartEdited && nextDate) {
                        setBillingStartMonth(getDefaultBillingStart(nextDate));
                      }
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    মাসিক ফি শুরুর মাস
                    <span className="ml-1 text-[10px] font-semibold text-slate-400">
                      (১ তারিখে অটো ডিউ হবে)
                    </span>
                  </label>
                  <input
                    type="month"
                    value={billingStartMonth}
                    onChange={(e) => {
                      setBillingStartMonth(e.target.value);
                      setBillingStartEdited(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              {/* Residential & Boarding Radio Setup */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-extrabold text-slate-700">
                  আবাসিক ও বোর্ডিং সেটআপ
                </span>
                <div className="flex flex-wrap items-center gap-5">
                  {[
                    { value: "Residential", label: "আবাসিক" },
                    { value: "Non-Residential", label: "অনাবাসিক" },
                    { value: "Lillah", label: "লিল্লাহ / ফ্রি" },
                  ].map((opt) => (
                    <label
                      key={opt.value}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="res-type"
                        checked={student.residentialType === opt.value}
                        onChange={() => handleResidentialChange(opt.value)}
                        className="w-4 h-4 accent-[#1C7D5A] cursor-pointer"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Dynamic Residential Fee Setup Section */}
              {(() => {
                const activeResKey = student.residentialType || "Residential";
                const activePresets = resFeePresets[activeResKey] || [];
                const presetNameSet = new Set(activePresets.map((p) => p.name.toLowerCase()));
                const selectedFeeEntries = Object.entries(student.fees || {});
                const selectedFeeTotal = selectedFeeEntries.reduce(
                  (sum, [, val]) => sum + (Number(val) || 0),
                  0
                );
                const extraSavedFees = selectedFeeEntries.filter(
                  ([name]) => !presetNameSet.has(name.toLowerCase())
                );
                const hasAnyFees = activePresets.length > 0 || extraSavedFees.length > 0;

                if (!hasAnyFees) {
                  return (
                    <div className="pt-8 pb-6 flex flex-col items-center justify-center text-center gap-4">
                      <p className="text-sm sm:text-base font-bold text-[#1C7D5A]">
                        আপনার মাদ্রাসার ধরন অনুযায়ী ফী টাইপ সেটআপ করুন
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAddFeeModal(true)}
                        className="px-8 py-2.5 rounded-lg bg-[#1d543e] hover:bg-[#164231] text-white text-sm font-extrabold shadow-xs transition-all cursor-pointer"
                      >
                        ফী যোগ করুন
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      {/* Left 70%: Fee List */}
                      <div className="w-full md:w-[70%] space-y-2.5">
                        {loadingFees && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1C7D5A]" />
                            ফি তালিকা আপডেট হচ্ছে...
                          </div>
                        )}

                        {activePresets.map((preset) => {
                          const isSelected = Object.prototype.hasOwnProperty.call(
                            student.fees || {},
                            preset.name
                          );
                          const matched = feeCatalog.find(
                            (f) => f.name.toLowerCase() === preset.name.toLowerCase()
                          );
                          const defaultAmt = matched
                            ? getDefaultFeeAmount(matched, student.class_id)
                            : 0;
                          const feeVal = student.fees?.[preset.name] ?? "";
                          const payLabel =
                            PAY_TYPE_LABELS[preset.payType] ||
                            PAY_TYPE_LABELS[matched?.payType] ||
                            preset.payType ||
                            "মাসিক";

                          return (
                            <div
                              key={preset.name}
                              className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-[8px] border transition-all ${isSelected
                                ? "bg-white border-[#1C7D5A]/45 shadow-2xs"
                                : "bg-[#fbfcfb] border-slate-200/80 hover:border-[#1C7D5A]/30"
                                }`}
                            >
                              <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) =>
                                    toggleStudentFee(
                                      preset.name,
                                      e.target.checked,
                                      defaultAmt
                                    )
                                  }
                                  className="w-4 h-4 rounded accent-[#1C7D5A] shrink-0 cursor-pointer"
                                />
                                <div className="min-w-0 flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-extrabold text-[#123628] truncate">
                                    {preset.name}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[10px] font-extrabold">
                                    {payLabel}
                                  </span>
                                  {defaultAmt > 0 && (
                                    <span className="text-[11px] font-semibold text-slate-400">
                                      নির্ধারিত: ৳ {defaultAmt}
                                    </span>
                                  )}
                                </div>
                              </label>

                              <div className="flex items-center gap-2 shrink-0">
                                {isSelected && (
                                  <div className="relative w-[35">
                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                                      ৳
                                    </span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={feeVal}
                                      onChange={(e) =>
                                        updateStudentFeeAmount(
                                          preset.name,
                                          e.target.value
                                        )
                                      }
                                      placeholder="0"
                                      className="w-full pl-6 pr-2.5 py-1.5 text-xs font-bold text-right rounded-[4px] border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                                    />
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemovePresetFee(preset.name)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="তালিকা থেকে সরান"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {extraSavedFees.map(([feeName, feeVal]) => (
                          <div
                            key={`extra-${feeName}`}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border bg-white border-[#1C7D5A]/45 shadow-2xs"
                          >
                            <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                              <input
                                type="checkbox"
                                checked
                                onChange={() => toggleStudentFee(feeName, false)}
                                className="w-4 h-4 rounded accent-[#1C7D5A] shrink-0 cursor-pointer"
                              />
                              <span className="text-sm font-extrabold text-[#123628] truncate">
                                {feeName}
                              </span>
                            </label>
                            <div className="relative w-28 shrink-0">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                                ৳
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={feeVal ?? ""}
                                onChange={(e) =>
                                  updateStudentFeeAmount(feeName, e.target.value)
                                }
                                placeholder="0"
                                className="w-full pl-6 pr-2.5 py-1.5 text-xs font-bold text-right rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                              />
                            </div>
                          </div>
                        ))}


                      </div>

                      {/* Right: Compact + Icon Button to Add Another Fee */}
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => setShowAddFeeModal(true)}
                          title="নতুন ফী যোগ করুন"
                          aria-label="নতুন ফী যোগ করুন"
                          className="w-full py-2 px-3 rounded-[8px] bg-[#1d543e] hover:bg-[#164231] text-white shadow-xs flex items-center justify-center transition-all cursor-pointer shrink-0"
                        >
                          <Plus className="w-5 h-5" />
                          আর ফী টাইপ যুগ করুন
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Bottom Stepper Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 mt-5">
          {currentStep === 1 && (
            <button
              type="button"
              onClick={handleNext}
              className="px-8 py-2.5 rounded-lg bg-[#1d543e] hover:bg-[#164231] text-white text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              অভিভাবক
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {currentStep === 2 && (
            <>
              <button
                type="button"
                onClick={handleBack}
                className="px-6 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold shadow-xs transition-all cursor-pointer"
              >
                শিক্ষার্থীর তথ্য
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="px-8 py-2.5 rounded-lg bg-[#1d543e] hover:bg-[#164231] text-white text-sm font-extrabold shadow-xs transition-all cursor-pointer"
              >
                একাডেমিক
              </button>
            </>
          )}

          {currentStep === 3 && (
            <>
              <button
                type="button"
                onClick={handleBack}
                className="px-6 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold shadow-xs transition-all cursor-pointer"
              >
                অভিভাবক
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-2.5 rounded-lg bg-[#1d543e] hover:bg-[#164231] text-white text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {isEdit ? "আপডেট করুন" : "তৈরি করুন"}
              </button>
            </>
          )}
        </div>
      </form>

      {/* Add Dynamic Fee Type Modal */}
      {showAddFeeModal && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !addingFee && setShowAddFeeModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 sm:p-7 space-y-6 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-extrabold text-[#123628]">
                ফী টাইপ যোগ করুন
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-xs font-extrabold">
                {student.residentialType === "Lillah"
                  ? "লিল্লাহ / ফ্রি"
                  : student.residentialType === "Non-Residential"
                    ? "অনাবাসিক"
                    : "আবাসিক"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                  ফী টাইপ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newFeeName}
                  onChange={(e) => setNewFeeName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddFeeType();
                    }
                  }}
                  placeholder="যেমন: মাসিক বেতন"
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-[#f4f3ef]/70 focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                  ফী ধরন <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newFeePayType}
                  onChange={(e) => setNewFeePayType(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#f4f3ef]/70 focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="Monthly">মাসিক</option>
                  <option value="Yearly">বাৎসরিক</option>
                  <option value="One-Time">এককালীন</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={addingFee}
                onClick={() => setShowAddFeeModal(false)}
                className="px-6 py-2.5 rounded-lg bg-[#f4f3ef] hover:bg-[#eae8e1] text-[#123628] text-sm font-extrabold transition-colors cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={addingFee}
                onClick={handleAddFeeType}
                className="px-6 py-2.5 rounded-lg bg-[#1d543e] hover:bg-[#164231] text-white text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {addingFee && <Loader2 className="w-4 h-4 animate-spin" />}
                যোগ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subscription Limit Modal */}
      {limitError && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setLimitError(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 text-center space-y-4"
          >
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">শিক্ষার্থী সীমা পূর্ণ হয়েছে</h3>
            <p className="text-sm text-slate-600">
              আপনার বর্তমান সাবস্ক্রিপশন প্ল্যানে সর্বোচ্চ <strong>{limitError.limit}</strong> জন শিক্ষার্থী যুক্ত করা যায়। বর্তমানে নিবন্ধিত আছেন <strong>{limitError.current}</strong> জন।
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLimitError(null)}
                className="px-5 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => navigate("/admin/settings/subscription")}
                className="px-5 py-2 rounded-lg bg-[#1C7D5A] text-white text-sm font-extrabold cursor-pointer"
              >
                প্ল্যান আপগ্রেড
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admission Voucher / Form Modal */}
      {showVoucher && createdSummary && (
        <VoucherModal
          formData={createdSummary}
          madrasa={currentMadrasa}
          classes={classes}
          sections={allSections}
          onClose={(opts) => {
            setShowVoucher(false);
            if (!opts?.skipRedirect) {
              navigate("/admin/student/list");
            }
          }}
        />
      )}
    </div>
  );
};

export default CreateAdmission;
