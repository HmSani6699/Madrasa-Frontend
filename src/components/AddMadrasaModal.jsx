import { useState, useEffect } from "react";
import Modal from "./Modal";
import { Loader2 } from "lucide-react";
import adminService from "../services/adminService";
import toast from "react-hot-toast";
import SubscriptionConfigSection from "./SubscriptionConfigSection";
import { computeEffectiveLimit } from "../utils/planUtils";

const getFutureDueDate = (cycle = "monthly") => {
  const days = String(cycle).toLowerCase() === "yearly" ? 365 : 30;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];
};

const createInitialFormState = (firstPlan = null) => {
  const basePrice = firstPlan ? Number(firstPlan.priceMonthly ?? 950) : 950;
  return {
    name: "",
    address: "",
    adminName: "",
    email: "",
    adminPassword: "",
    phone: "",
    planId: firstPlan?._id || "",
    plan: firstPlan?.name || "Basic",
    billingCycle: "monthly",
    basePrice,
    addonPrice: 0,
    price: basePrice,
    baseStudentLimit: firstPlan ? Number(firstPlan.studentLimit ?? 100) : 100,
    baseTeacherLimit: firstPlan ? Number(firstPlan.teacherLimit ?? 5) : 5,
    baseStaffLimit: firstPlan ? Number(firstPlan.staffLimit ?? 3) : 3,
    extraStudents: 0,
    extraTeachers: 0,
    extraStaff: 0,
    nextBillingDate: getFutureDueDate("monthly"),
  };
};

const AddMadrasaModal = ({ isOpen, onClose }) => {
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [formData, setFormData] = useState(() => createInitialFormState(null));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setPlansLoading(true);
        const res = await adminService.getPlans();
        const plansList = res.data || [];
        setPlans(plansList);
        if (plansList.length > 0) {
          const firstPlan = plansList[0];
          setFormData((prev) => {
            const basePrice =
              prev.billingCycle === "yearly"
                ? Number(firstPlan.priceYearly ?? 0)
                : Number(firstPlan.priceMonthly ?? 0);
            return {
              ...prev,
              planId: firstPlan._id,
              plan: firstPlan.name,
              basePrice,
              price: basePrice + Number(prev.addonPrice || 0),
              baseStudentLimit: Number(firstPlan.studentLimit ?? 100),
              baseTeacherLimit: Number(firstPlan.teacherLimit ?? 5),
              baseStaffLimit: Number(firstPlan.staffLimit ?? 3),
            };
          });
        }
      } catch (err) {
        console.error("Failed to load plans", err);
      } finally {
        setPlansLoading(false);
      }
    };
    if (isOpen) {
      fetchPlans();
    }
  }, [isOpen]);

  const handlePlanOrCycleChange = (updatedField, value) => {
    setFormData((prev) => {
      const nextPlanId = updatedField === "planId" ? value : prev.planId;
      const nextCycle = updatedField === "billingCycle" ? value : prev.billingCycle;

      const matchedPlan =
        plans.find((pl) => String(pl._id) === String(nextPlanId)) || plans[0];

      const basePrice = matchedPlan
        ? nextCycle === "yearly"
          ? Number(matchedPlan.priceYearly ?? 0)
          : Number(matchedPlan.priceMonthly ?? 0)
        : prev.basePrice;

      return {
        ...prev,
        planId: matchedPlan?._id || nextPlanId,
        plan: matchedPlan?.name || prev.plan,
        billingCycle: nextCycle,
        basePrice,
        price: basePrice + Number(prev.addonPrice || 0),
        baseStudentLimit: matchedPlan
          ? Number(matchedPlan.studentLimit ?? 100)
          : prev.baseStudentLimit,
        baseTeacherLimit: matchedPlan
          ? Number(matchedPlan.teacherLimit ?? 5)
          : prev.baseTeacherLimit,
        baseStaffLimit: matchedPlan
          ? Number(matchedPlan.staffLimit ?? 3)
          : prev.baseStaffLimit,
        nextBillingDate: getFutureDueDate(nextCycle),
      };
    });
  };

  const handleAddonChange = (fieldKey, numericVal) => {
    setFormData((prev) => ({
      ...prev,
      [fieldKey]: numericVal,
    }));
  };

  const handleAddonPriceChange = (numericVal) => {
    setFormData((prev) => ({
      ...prev,
      addonPrice: numericVal,
      price: Number(prev.basePrice || 0) + numericVal,
    }));
  };

  const handleFieldChange = (fieldKey, value) => {
    setFormData((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = {
        madrasaName: formData.name,
        address: formData.address,
        adminName: formData.adminName,
        adminEmail: formData.email,
        adminPassword: formData.adminPassword,
        phone: formData.phone,
        planId: formData.planId || undefined,
        plan: formData.plan,
        billingCycle: formData.billingCycle,
        addonPrice: Number(formData.addonPrice || 0),
        price: Number(formData.price),
        addons: {
          students: Number(formData.extraStudents || 0),
          teachers: Number(formData.extraTeachers || 0),
          staff: Number(formData.extraStaff || 0),
        },
        studentLimit: computeEffectiveLimit(
          formData.baseStudentLimit,
          formData.extraStudents
        ),
        nextBillingDate: formData.nextBillingDate,
      };

      const res = await adminService.createMadrasa(payload);
      const createdCode = res?.data?.madrasa_code;
      setLoading(false);
      onClose();

      setFormData(createInitialFormState(plans[0] || null));

      toast.success(
        createdCode
          ? `Madrasa created successfully! ID: ${createdCode}`
          : "Madrasa and Admin created successfully!"
      );
    } catch (err) {
      setLoading(false);
      toast.error(err.response?.data?.message || "Failed to create madrasa.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add New Madrasa (SaaS)">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 max-h-[80vh] overflow-y-auto px-1"
      >
        {/* Core Info */}
        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Madrasa Information
          </h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Madrasa Name
            </label>
            <input
              type="text"
              required
              className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              placeholder="e.g. Jamia Islamia Madrasa"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Address
            </label>
            <input
              type="text"
              required
              className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              placeholder="e.g. 123 Madrasa Road, Dhaka"
              value={formData.address}
              onChange={(e) =>
                setFormData({ ...formData, address: e.target.value })
              }
            />
          </div>
        </div>

        {/* Administrator Credentials */}
        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Administrator Account
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Admin Name
              </label>
              <input
                type="text"
                required
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                placeholder="Muhtamim/Principal"
                value={formData.adminName}
                onChange={(e) =>
                  setFormData({ ...formData, adminName: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                placeholder="01712XXXXXX"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                placeholder="admin@madrasa.com"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Admin Password
              </label>
              <input
                type="password"
                required
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                placeholder="Set secure password"
                value={formData.adminPassword}
                onChange={(e) =>
                  setFormData({ ...formData, adminPassword: e.target.value })
                }
              />
            </div>
          </div>
        </div>

        {/* Dynamic Subscription Plan & Per-Madrasa Add-ons */}
        <SubscriptionConfigSection
          plans={plans}
          plansLoading={plansLoading}
          formData={formData}
          onPlanOrCycleChange={handlePlanOrCycleChange}
          onAddonChange={handleAddonChange}
          onAddonPriceChange={handleAddonPriceChange}
          onFieldChange={handleFieldChange}
        />

        {/* Footer Actions */}
        <div className="pt-4 flex gap-3 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-[8px] border border-gray-200 text-gray-600 hover:bg-gray-50 font-medium transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-primary hover:bg-primary-dark text-white rounded-[8px] font-medium shadow-lg shadow-primary/25 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              "Create Madrasa"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AddMadrasaModal;
