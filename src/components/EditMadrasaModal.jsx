import { useState, useEffect } from "react";
import Modal from "./Modal";
import { Loader2, Save } from "lucide-react";
import CopyableMadrasaId from "./CopyableMadrasaId";
import adminService from "../services/adminService";
import toast from "react-hot-toast";
import SubscriptionConfigSection from "./SubscriptionConfigSection";
import { computeEffectiveLimit, matchPlanFromList } from "../utils/planUtils";

const getFutureDueDate = (cycle = "monthly") => {
  const days = String(cycle).toLowerCase() === "yearly" ? 365 : 30;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];
};

const EditMadrasaModal = ({ isOpen, onClose, madrasa }) => {
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    admin: "",
    email: "",
    phone: "",
    planId: "",
    plan: "Basic",
    billingCycle: "monthly",
    basePrice: 950,
    addonPrice: 0,
    price: 950,
    baseStudentLimit: 150,
    baseTeacherLimit: 15,
    baseStaffLimit: 10,
    extraStudents: 0,
    extraTeachers: 0,
    extraStaff: 0,
    status: "Active",
    statusMessage: "",
    nextBillingDate: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setPlansLoading(true);
        const res = await adminService.getPlans();
        setPlans(res.data || []);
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

  useEffect(() => {
    if (!madrasa) return;
    const sub = madrasa.subscription || {};
    const nextDate = sub.nextBillingDate
      ? new Date(sub.nextBillingDate).toISOString().split("T")[0]
      : "";

    const cycle = String(sub.billingCycle || "monthly").toLowerCase();
    const matchedPlan = matchPlanFromList(plans, {
      planId: sub.planId,
      plan: sub.plan || madrasa.plan,
    });

    const baseLimits = sub.baseLimits || {
      students: matchedPlan
        ? Number(matchedPlan.studentLimit ?? 150)
        : Number(sub.studentLimit ?? 150),
      teachers: matchedPlan
        ? Number(matchedPlan.teacherLimit ?? 15)
        : Number(sub.teacherLimit ?? 15),
      staff: matchedPlan
        ? Number(matchedPlan.staffLimit ?? 10)
        : Number(sub.staffLimit ?? 10),
    };

    const addons = sub.addons || {
      students: 0,
      teachers: 0,
      staff: 0,
    };

    const defaultCyclePrice = matchedPlan
      ? cycle === "yearly"
        ? Number(matchedPlan.priceYearly ?? 0)
        : Number(matchedPlan.priceMonthly ?? 0)
      : Number(sub.price ?? 999);

    const basePrice =
      sub.basePrice !== undefined ? Number(sub.basePrice) : defaultCyclePrice;
    const addonPrice = Number(sub.addonPrice || 0);
    const totalPrice =
      sub.price !== undefined ? Number(sub.price) : basePrice + addonPrice;

    setFormData({
      name: madrasa.name || "",
      address: madrasa.address || "",
      admin: madrasa.admin || "",
      email: madrasa.email || "",
      phone: madrasa.phone || "",
      planId: matchedPlan?._id || sub.planId || "",
      plan: matchedPlan?.name || sub.plan || madrasa.plan || "Basic",
      billingCycle: cycle,
      basePrice,
      addonPrice,
      price: totalPrice,
      baseStudentLimit: Number(baseLimits.students ?? 150),
      baseTeacherLimit: Number(baseLimits.teachers ?? 15),
      baseStaffLimit: Number(baseLimits.staff ?? 10),
      extraStudents: Number(addons.students || 0),
      extraTeachers: Number(addons.teachers || 0),
      extraStaff: Number(addons.staff || 0),
      status: madrasa.status || "Active",
      statusMessage: madrasa.statusMessage || "",
      nextBillingDate: nextDate,
    });
  }, [madrasa, plans]);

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
          ? Number(matchedPlan.studentLimit ?? 150)
          : prev.baseStudentLimit,
        baseTeacherLimit: matchedPlan
          ? Number(matchedPlan.teacherLimit ?? 15)
          : prev.baseTeacherLimit,
        baseStaffLimit: matchedPlan
          ? Number(matchedPlan.staffLimit ?? 10)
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
        name: formData.name,
        address: formData.address,
        status: formData.status,
        statusMessage: formData.statusMessage,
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

      await adminService.updateMadrasa(madrasa._id, payload);
      setLoading(false);
      toast.success("Madrasa updated successfully!");
      onClose();
    } catch (err) {
      setLoading(false);
      toast.error(err.response?.data?.message || "Failed to update madrasa.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Madrasa (SaaS)">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 max-h-[80vh] overflow-y-auto px-1"
      >
        {/* Core Info */}
        <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Madrasa Information
            </h3>
            <CopyableMadrasaId code={madrasa?.madrasa_code} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Madrasa Name
            </label>
            <input
              type="text"
              required
              className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm"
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
              className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm"
              value={formData.address}
              onChange={(e) =>
                setFormData({ ...formData, address: e.target.value })
              }
            />
          </div>
        </div>

        {/* Administrator Details */}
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
                disabled
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none bg-gray-100 text-gray-500 text-sm"
                value={formData.admin}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                disabled
                className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none bg-gray-100 text-gray-500 text-sm"
                value={formData.phone}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              disabled
              className="w-full px-4 py-2 rounded-[8px] border border-gray-200 outline-none bg-gray-100 text-gray-500 text-sm"
              value={formData.email}
            />
          </div>
        </div>

        {/* Dynamic SaaS Subscription & Per-Madrasa Add-ons */}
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
              <>
                <Save className="w-4 h-4" /> Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EditMadrasaModal;
