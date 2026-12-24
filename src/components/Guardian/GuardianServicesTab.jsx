import { useState, useEffect, useCallback } from "react";
import { Utensils, Bus, Library, Phone, Clock, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "react-hot-toast";
import guardianService from "../../services/guardianService";
import { toBnNumber } from "../../utils/admissionHelpers";

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const TRIP_STATUS_BN = {
  boarded: { label: "উঠেছে", cls: "bg-blue-50 text-blue-700" },
  dropped: { label: "পৌঁছেছে", cls: "bg-emerald-50 text-emerald-700" },
  absent: { label: "অনুপস্থিত", cls: "bg-rose-50 text-rose-700" },
  pending: { label: "অপেক্ষমাণ", cls: "bg-slate-100 text-slate-500" },
};

const GuardianServicesTab = ({ activeChild }) => {
  const [month, setMonth] = useState(getCurrentMonthStr);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchServices = useCallback(async () => {
    if (!activeChild?.id) {
      setData(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getServices(activeChild.id, month);
      if (res?.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch services:", err);
      toast.error("বোর্ডিং ও পরিবহন তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, month]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  const boarding = data?.boarding || { enrolled: false };
  const transport = data?.transport || { enrolled: false };
  const library = data?.library || [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          className="px-3 py-1.5 rounded-[8px] border border-slate-200 bg-white text-xs font-extrabold text-slate-800 outline-none focus:border-[#1C7D5A]"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Boarding Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">বোর্ডিং ও খাবার</h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  {boarding.enrolled ? boarding.residential_type : "নিবন্ধিত নয়"}
                </p>
              </div>
            </div>
            {boarding.enrolled && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                ৳{toBnNumber(Number(boarding.monthly_fee || 0).toLocaleString())}/মাস
              </span>
            )}
          </div>

          {!boarding.enrolled ? (
            <div className="py-8 text-center rounded-xl bg-slate-50 text-xs font-semibold text-slate-400">
              এই শিক্ষার্থী বর্তমানে বোর্ডিংয়ে নিবন্ধিত নয়।
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-500">নাস্তা</p>
                  <p className="text-lg font-black text-slate-900">
                    {toBnNumber(boarding.monthlySummary?.breakfastCount || 0)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-500">দুপুর</p>
                  <p className="text-lg font-black text-slate-900">
                    {toBnNumber(boarding.monthlySummary?.lunchCount || 0)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50">
                  <p className="text-[10px] font-bold text-slate-500">রাত</p>
                  <p className="text-lg font-black text-slate-900">
                    {toBnNumber(boarding.monthlySummary?.dinnerCount || 0)}
                  </p>
                </div>
              </div>

              {boarding.logs?.length > 0 && (
                <div className="overflow-x-auto max-h-56 rounded-xl border border-slate-100">
                  <table className="w-full text-xs">
                    <thead className="bg-[#f4f8f6] font-extrabold text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">তারিখ</th>
                        <th className="px-3 py-2 text-center">নাস্তা</th>
                        <th className="px-3 py-2 text-center">দুপুর</th>
                        <th className="px-3 py-2 text-center">রাত</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {boarding.logs.map((l) => (
                        <tr key={l.date}>
                          <td className="px-3 py-2 font-bold text-slate-700">
                            {toBnNumber(l.date)}
                          </td>
                          {["breakfast", "lunch", "dinner"].map((k) => (
                            <td key={k} className="px-3 py-2 text-center">
                              {l[k] ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                              ) : (
                                <XCircle className="w-4 h-4 text-slate-300 mx-auto" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {/* Transport Card */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Bus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">পরিবহন ও যাতায়াত</h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  {transport.enrolled ? transport.route_name || "সক্রিয়" : "নিবন্ধিত নয়"}
                </p>
              </div>
            </div>
            {transport.enrolled && (
              <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">
                ৳{toBnNumber(Number(transport.monthly_fee || 0).toLocaleString())}/মাস
              </span>
            )}
          </div>

          {!transport.enrolled ? (
            <div className="py-8 text-center rounded-xl bg-slate-50 text-xs font-semibold text-slate-400">
              এই শিক্ষার্থী বর্তমানে পরিবহন সেবায় নিবন্ধিত নয়।
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">স্টপেজ:</span>
                  <span className="font-extrabold text-slate-800">{transport.stoppage || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">গাড়ি নম্বর:</span>
                  <span className="font-extrabold text-slate-800">
                    {transport.vehicle_no || "—"} ({transport.vehicle_type || ""})
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">চালক:</span>
                  <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                    {transport.driver_name || "—"}
                    {transport.driver_phone && (
                      <a
                        href={`tel:${transport.driver_phone}`}
                        className="text-[#1C7D5A] inline-flex items-center gap-0.5 hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        {transport.driver_phone}
                      </a>
                    )}
                  </span>
                </div>
                {(transport.morning_start_time || transport.afternoon_return_time) && (
                  <div className="flex justify-between items-center pt-1 border-t border-slate-200/70">
                    <span className="text-slate-500 font-semibold flex items-center gap-1">
                      <Clock className="w-3 h-3" /> সময়সূচী
                    </span>
                    <span className="font-bold text-[#123628]">
                      সকাল {transport.morning_start_time || "—"} • ফেরার {transport.afternoon_return_time || "—"}
                    </span>
                  </div>
                )}
              </div>

              {transport.logs?.length > 0 && (
                <div className="overflow-x-auto max-h-48 rounded-xl border border-slate-100">
                  <table className="w-full text-xs">
                    <thead className="bg-[#f4f8f6] font-extrabold text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">তারিখ</th>
                        <th className="px-3 py-2 text-center">পিকআপ</th>
                        <th className="px-3 py-2 text-center">ফেরার ট্রিপ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transport.logs.map((l) => {
                        const pk = TRIP_STATUS_BN[l.pickupStatus] || TRIP_STATUS_BN.pending;
                        const rt = TRIP_STATUS_BN[l.returnStatus] || TRIP_STATUS_BN.pending;
                        return (
                          <tr key={l.date}>
                            <td className="px-3 py-2 font-bold text-slate-700">
                              {toBnNumber(l.date)}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pk.cls}`}>
                                {pk.label}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${rt.cls}`}>
                                {rt.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Library Issued Books */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
            <Library className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              লাইব্রেরি বই লেনদেন
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              ইস্যুকৃত ও ফেরতকৃত বইয়ের তালিকা
            </p>
          </div>
        </div>

        {library.length === 0 ? (
          <div className="py-10 text-center text-xs font-semibold text-slate-400">
            লাইব্রেরি থেকে এখনো কোনো বই ইস্যু করা হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">বইয়ের নাম</th>
                  <th className="px-4 py-3 text-left">লেখক</th>
                  <th className="px-4 py-3 text-center">ইস্যু তারিখ</th>
                  <th className="px-4 py-3 text-center">ফেরতের শেষ তারিখ</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {library.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-extrabold text-slate-900">{b.title}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600">{b.author}</td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                      {toBnNumber(b.issueDate)}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                      {toBnNumber(b.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          b.status === "returned"
                            ? "bg-emerald-50 text-emerald-700"
                            : b.status === "overdue"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {b.status === "returned"
                          ? "ফেরত দেওয়া হয়েছে"
                          : b.status === "overdue"
                          ? "মেয়াদোত্তীর্ণ"
                          : "ইস্যুকৃত"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default GuardianServicesTab;
