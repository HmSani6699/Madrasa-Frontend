import { useState, useEffect, useCallback } from "react";
import { Settings, Search, Save, Loader2, CheckCircle2, Info } from "lucide-react";
import { toast } from "react-hot-toast";
import hifzService from "../../../services/hifzService";
import HifzSubPageShell from "../../../components/Hifz/HifzSubPageShell";
import { toBnNumber } from "../../../utils/admissionHelpers";

const HifzSettingsPage = ({ basePath = "/admin/hifz" }) => {
  const [classes, setClasses] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await hifzService.getSettings();
      if (res?.success && res?.data) {
        setClasses(res.data.allClasses || []);
        setSelectedIds((res.data.hifzClassIds || []).map(Number));
      }
    } catch {
      toast.error("হিফজ ক্লাস সেটিংস লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const toggleClass = (id) => {
    const numId = Number(id);
    setSelectedIds((prev) =>
      prev.includes(numId) ? prev.filter((item) => item !== numId) : [...prev, numId]
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await hifzService.updateSettings(selectedIds);
      if (res?.success) {
        toast.success(res.message || "হিফজ ক্লাস তালিকা সংরক্ষণ করা হয়েছে");
        await loadSettings(true);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "ক্লাস সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const filteredClasses = classes.filter((c) =>
    String(c.name || "").toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <HifzSubPageShell
      basePath={basePath}
      title="হিফজ ক্লাস সেটিংস"
      subtitle="যেসব ক্লাসে হিফজ তথ্য খাতা ব্যবহৃত হবে সেগুলো নির্বাচন করুন।"
      icon={Settings}
      onRefresh={() => loadSettings(true)}
      refreshing={refreshing}
      actions={
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          সংরক্ষণ করুন
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Class Picker Card */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">সক্রিয় ক্লাস তালিকা</h2>
              <p className="text-[11px] font-semibold text-slate-400">
                নির্বাচিত: {toBnNumber(selectedIds.length)} টি ক্লাস
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ক্লাস খুঁজুন..."
                className="w-full pl-8 pr-3 py-2 text-xs font-semibold rounded-[8px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
              />
            </div>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="py-12 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              </div>
            ) : filteredClasses.length === 0 ? (
              <p className="py-12 text-center text-xs font-bold text-slate-500">
                কোনো ক্লাস পাওয়া যায়নি
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredClasses.map((cls) => {
                  const checked = selectedIds.includes(Number(cls.id));
                  return (
                    <label
                      key={cls.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[8px] border cursor-pointer transition-all ${
                        checked
                          ? "bg-[#eaf4f0] border-[#1C7D5A]/50 shadow-xs"
                          : "bg-slate-50/50 border-slate-200/80 hover:border-[#1C7D5A]/30"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClass(cls.id)}
                          className="w-4 h-4 accent-[#1C7D5A] rounded cursor-pointer"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-800 truncate">
                            {cls.name}
                          </p>
                          {cls.level && (
                            <p className="text-[10px] font-semibold text-slate-400 truncate">
                              {cls.level}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0 ${
                          checked
                            ? "bg-white text-[#123628]"
                            : "bg-slate-200/70 text-slate-600"
                        }`}
                      >
                        {toBnNumber(cls.student_count || 0)} জন
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Info Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-3">
            <div className="flex items-center gap-2 text-[#123628]">
              <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                <Info className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-extrabold">ব্যবহারের নির্দেশিকা</h3>
            </div>
            <ul className="space-y-2.5 text-xs font-medium text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>
                  হিফজ, নাজেরা বা কুরআন বিভাগের ক্লাসগুলো টিক দিয়ে সংরক্ষণ করুন।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>
                  ড্যাশবোর্ড, দৈনিক এন্ট্রি ও রিপোর্টে শুধুমাত্র নির্বাচিত ক্লাসগুলোর হিসাব ও অগ্রগতি দ্রুত লোড হবে।
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>
                  কোনো ক্লাস নির্বাচন না করলে সাময়িকভাবে সকল সক্রিয় ক্লাস প্রদর্শিত হবে।
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </HifzSubPageShell>
  );
};

export default HifzSettingsPage;
