import { useState, useEffect, useCallback } from "react";
import {
  UtensilsCrossed,
  Sunrise,
  Sun,
  Moon,
  ClipboardList,
  UserPlus,
} from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { getTodayDateStr } from "./boardingConstants";
import BoardingPageHeader from "./BoardingPageHeader";
import BoardingKpiCards from "./BoardingKpiCards";
import DailyRosterTab from "./DailyRosterTab";

const DailyRosterPage = () => {
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [dashboard, setDashboard] = useState(null);
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);

  const fetchDashboard = useCallback(async (signal) => {
    try {
      const res = await boardingService.getDashboard(selectedDate, signal ? { signal } : {});
      if (res.success) {
        setDashboard(res.data);
      }
    } catch (err) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      toast.error("বোর্ডিং ড্যাশবোর্ড লোড করতে সমস্যা হয়েছে");
    }
  }, [selectedDate]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchDashboard(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchDashboard]);

  const mealsToday = dashboard?.mealsToday || {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    total: 0,
    studentBreakfast: 0,
    studentLunch: 0,
    studentDinner: 0,
    guestBreakfast: 0,
    guestLunch: 0,
    guestDinner: 0,
    deliveredBreakfast: 0,
    deliveredLunch: 0,
    deliveredDinner: 0,
    deliveredTotal: 0,
  };

  const guestTotal =
    (mealsToday.guestBreakfast || 0) +
    (mealsToday.guestLunch || 0) +
    (mealsToday.guestDinner || 0);
  const studentTotal = Math.max(0, (mealsToday.total || 0) - guestTotal);

  const kpiCards = [
    {
      title: "আজকের মোট মিল",
      value: `${toBnNumber(mealsToday.total || 0)} বেলা`,
      subtitle: `ছাত্র: ${toBnNumber(studentTotal)} | উপস্থিত: ${toBnNumber(mealsToday.deliveredTotal || 0)}${
        guestTotal > 0 ? ` | অতিথি: ${toBnNumber(guestTotal)}` : ""
      }`,
      icon: UtensilsCrossed,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "সকালের নাস্তা",
      value: `${toBnNumber(mealsToday.breakfast || 0)} জন`,
      subtitle: `ছাত্র: ${toBnNumber(mealsToday.studentBreakfast ?? 0)} | উপস্থিত: ${toBnNumber(
        mealsToday.deliveredBreakfast || 0
      )}${mealsToday.guestBreakfast > 0 ? ` | অতিথি: ${toBnNumber(mealsToday.guestBreakfast)}` : ""}`,
      icon: Sunrise,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
    {
      title: "দুপুরের খাবার",
      value: `${toBnNumber(mealsToday.lunch || 0)} জন`,
      subtitle: `ছাত্র: ${toBnNumber(mealsToday.studentLunch ?? 0)} | উপস্থিত: ${toBnNumber(
        mealsToday.deliveredLunch || 0
      )}${mealsToday.guestLunch > 0 ? ` | অতিথি: ${toBnNumber(mealsToday.guestLunch)}` : ""}`,
      icon: Sun,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "রাতের খাবার",
      value: `${toBnNumber(mealsToday.dinner || 0)} জন`,
      subtitle: `ছাত্র: ${toBnNumber(mealsToday.studentDinner ?? 0)} | উপস্থিত: ${toBnNumber(
        mealsToday.deliveredDinner || 0
      )}${mealsToday.guestDinner > 0 ? ` | অতিথি: ${toBnNumber(mealsToday.guestDinner)}` : ""}`,
      icon: Moon,
      color: "text-indigo-600",
      bg: "bg-indigo-50",
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <BoardingPageHeader
        title="দৈনিক মিল ও রোস্টার"
        subtitle="তারিখ অনুযায়ী আজকের মিলের সারসংক্ষেপ, ছাত্রদের মিল রোস্টার এবং অতিথি মিল পরিচালনা করুন"
        icon={ClipboardList}
        lowStockCount={dashboard?.lowStockCount || 0}
        rightActions={
          <button
            type="button"
            onClick={() => setIsGuestModalOpen(true)}
            className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            অতিথি মিল যোগ
          </button>
        }
      />

      <BoardingKpiCards cards={kpiCards} />

      <DailyRosterTab
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onRefreshDashboard={() => fetchDashboard()}
        isGuestModalOpen={isGuestModalOpen}
        onCloseGuestModal={() => setIsGuestModalOpen(false)}
      />
    </div>
  );
};

export default DailyRosterPage;
