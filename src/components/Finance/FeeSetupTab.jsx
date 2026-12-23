import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  SquarePen,
  Trash2,
  Loader2,
  Save,
  Layers,
  X,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import { toBnNumber } from "../../utils/admissionHelpers";
import { MONTHS_BN, formatBdt } from "./financeHelpers";

const FREQ_OPTIONS = [
  { value: "Monthly", label: "মাসিক (Monthly)" },
  { value: "One-time", label: "এককালীন (One-time)" },
  { value: "Annual", label: "বার্ষিক (Annual)" },
  { value: "Per Exam", label: "প্রতি পরীক্ষা (Per Exam)" },
];

const FREQ_LABEL = Object.fromEntries(FREQ_OPTIONS.map((f) => [f.value, f.label.split(" (")[0]]));

const FeeSetupTab = ({ classes = [], onGenerated }) => {
  const [feeHeads, setFeeHeads] = useState([]);
  const [loadingHeads, setLoadingHeads] = useState(true);
  const [selectedHeadId, setSelectedHeadId] = useState("");
  const [classAmounts, setClassAmounts] = useState({});
  const [loadingSetups, setLoadingSetups] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);

  // Add / Edit Head Modal
  const [headModalOpen, setHeadModalOpen] = useState(false);
  const [editingHead, setEditingHead] = useState(null);
  const [headForm, setHeadForm] = useState({ name: "", type: "Monthly", status: "active" });
  const [savingHead, setSavingHead] = useState(false);

  // Batch Generate Invoices Form
  const now = new Date();
  const [genClassId, setGenClassId] = useState("");
  const [genMonth, setGenMonth] = useState(now.getMonth() + 1);
  const [genYear, setGenYear] = useState(now.getFullYear());
  const [generating, setGenerating] = useState(false);

  const fetchFeeHeads = useCallback(async () => {
    setLoadingHeads(true);
    try {
      const res = await accountantService.getFeeHeads();
      const list = Array.isArray(res?.data) ? res.data : [];
      setFeeHeads(list);
      if (list.length > 0 && !selectedHeadId) {
        setSelectedHeadId(String(list[0].id || list[0]._id));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফি খাত লোড করা যায়নি");
    } finally {
      setLoadingHeads(false);
    }
  }, [selectedHeadId]);

  useEffect(() => {
    fetchFeeHeads();
  }, [fetchFeeHeads]);

  useEffect(() => {
    if (!genClassId && classes.length > 0) {
      setGenClassId(String(classes[0].id || classes[0]._id));
    }
  }, [classes, genClassId]);

  const fetchSetupsForHead = useCallback(
    async (headId) => {
      if (!headId) return;
      setLoadingSetups(true);
      try {
        const res = await accountantService.getFeeSetups(headId);
        const rows = Array.isArray(res?.data) ? res.data : [];
        const map = {};
        for (const c of classes) {
          map[String(c.id || c._id)] = "";
        }
        for (const r of rows) {
          map[String(r.class_id)] = String(r.amount ?? "");
        }
        setClassAmounts(map);
      } catch {
        toast.error("শ্রেণিভিত্তিক ফি তালিকা লোড করা যায়নি");
      } finally {
        setLoadingSetups(false);
      }
    },
    [classes]
  );

  useEffect(() => {
    if (selectedHeadId) {
      fetchSetupsForHead(selectedHeadId);
    }
  }, [selectedHeadId, fetchSetupsForHead]);

  const openAddHead = () => {
    setEditingHead(null);
    setHeadForm({ name: "", type: "Monthly", status: "active" });
    setHeadModalOpen(true);
  };

  const openEditHead = (head) => {
    setEditingHead(head);
    setHeadForm({
      name: head.name,
      type: head.frequency_type || head.type || "Monthly",
      status: head.status || "active",
    });
    setHeadModalOpen(true);
  };

  const handleSaveHead = async (e) => {
    e.preventDefault();
    if (!headForm.name.trim()) return toast.error("ফি খাতের নাম লিখুন");
    setSavingHead(true);
    try {
      if (editingHead) {
        await accountantService.updateFeeHead(editingHead.id || editingHead._id, headForm);
        toast.success("ফি খাত আপডেট হয়েছে");
      } else {
        const res = await accountantService.createFeeHead(headForm);
        toast.success("নতুন ফি খাত যোগ হয়েছে");
        if (res?.data?.id) setSelectedHeadId(String(res.data.id));
      }
      setHeadModalOpen(false);
      await fetchFeeHeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSavingHead(false);
    }
  };

  const handleDeleteHead = async (head) => {
    if (!window.confirm(`"${head.name}" ফি খাতটি মুছে ফেলবেন?`)) return;
    try {
      await accountantService.deleteFeeHead(head.id || head._id);
      toast.success("ফি খাত মুছে ফেলা হয়েছে");
      if (String(selectedHeadId) === String(head.id || head._id)) {
        setSelectedHeadId("");
      }
      await fetchFeeHeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "মুছে ফেলা যায়নি");
    }
  };

  const handleSaveMatrix = async () => {
    if (!selectedHeadId) return toast.error("আগে একটি ফি খাত নির্বাচন করুন");
    const fees = classes
      .map((c) => {
        const cid = String(c.id || c._id);
        const val = classAmounts[cid];
        if (val === "" || val === undefined || val === null) return null;
        const num = Number(val);
        if (!Number.isFinite(num) || num < 0) return null;
        return { class_id: Number(cid), amount: num };
      })
      .filter(Boolean);

    if (fees.length === 0) {
      return toast.error("অন্তত একটি শ্রেণির ফি পরিমাণ লিখুন");
    }

    setSavingMatrix(true);
    try {
      await accountantService.bulkUpdateFeeSetups({ head_id: Number(selectedHeadId), fees });
      toast.success("শ্রেণিভিত্তিক ফি সফলভাবে সংরক্ষিত হয়েছে");
      await fetchSetupsForHead(selectedHeadId);
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleGenerateInvoices = async (e) => {
    e.preventDefault();
    if (!genClassId) return toast.error("শ্রেণি নির্বাচন করুন");
    setGenerating(true);
    try {
      const res = await accountantService.generateFees({
        class_id: Number(genClassId),
        month: Number(genMonth),
        year: Number(genYear),
      });
      toast.success(res?.message || "ফি ইনভয়েস তৈরি হয়েছে");
      if (onGenerated) onGenerated();
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফি জেনারেট করতে সমস্যা হয়েছে");
    } finally {
      setGenerating(false);
    }
  };

  const selectedHeadObj = feeHeads.find((h) => String(h.id || h._id) === String(selectedHeadId));

  return (
    <div className="space-y-5">
      {/* Batch Monthly Fee Generator Card */}
      <form
        onSubmit={handleGenerateInvoices}
        className="bg-gradient-to-r from-[#eaf4f0] to-[#f4f8f6] rounded-2xl border border-[#1C7D5A]/20 p-5 flex flex-col lg:flex-row lg:items-end gap-4"
      >
        <div className="flex-1 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1C7D5A]">
            <Sparkles className="w-4 h-4" />
            ক্লাস ভিত্তিক মাসিক ফি জেনারেট
          </div>
          <p className="text-xs font-medium text-slate-600">
            নির্বাচিত শ্রেণির সকল সক্রিয় শিক্ষার্থীর জন্য এক ক্লিকেই বকেয়া ইনভয়েস তৈরি করুন (ডুপ্লিকেট অটো স্কিপ হবে)।
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:w-auto w-full">
          <select
            value={genClassId}
            onChange={(e) => setGenClassId(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
          >
            <option value="">শ্রেণি নির্বাচন</option>
            {classes.map((c) => (
              <option key={c.id || c._id} value={c.id || c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={genMonth}
            onChange={(e) => setGenMonth(Number(e.target.value))}
            className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
          >
            {MONTHS_BN.map((m) => (
              <option key={m.value} value={m.value}>
                {m.bn}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="2020"
            max="2099"
            value={genYear}
            onChange={(e) => setGenYear(Number(e.target.value))}
            className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
          />

          <button
            type="submit"
            disabled={generating}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            জেনারেট করুন
          </button>
        </div>
      </form>

      {/* Main Split: Fee Heads List + Class-Wise Fee Amount Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Fee Heads */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#123628] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1C7D5A]" />
              ফি এর ধরন ও খাত ({toBnNumber(feeHeads.length)})
            </h3>
            <button
              type="button"
              onClick={openAddHead}
              className="px-3 py-1.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> নতুন খাত
            </button>
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {loadingHeads ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              </div>
            ) : feeHeads.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs font-bold text-slate-400">
                কোনো ফি খাত তৈরি করা হয়নি। উপরের &quot;নতুন খাত&quot; বাটনে ক্লিক করুন।
              </div>
            ) : (
              feeHeads.map((head) => {
                const hid = String(head.id || head._id);
                const active = String(selectedHeadId) === hid;
                return (
                  <div
                    key={hid}
                    onClick={() => setSelectedHeadId(hid)}
                    className={`px-4 py-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? "bg-[#eaf4f0] border-l-4 border-[#1C7D5A]"
                        : "hover:bg-slate-50 border-l-4 border-transparent"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-800 truncate">{head.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                          {FREQ_LABEL[head.frequency_type || head.type] || head.type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            head.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {head.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditHead(head);
                        }}
                        className="p-1.5 rounded-[6px] text-[#1C7D5A] hover:bg-white cursor-pointer"
                      >
                        <SquarePen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteHead(head);
                        }}
                        className="p-1.5 rounded-[6px] text-rose-500 hover:bg-white cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Class-wise Matrix */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-[#f8faf9] border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#123628]">
                শ্রেণিভিত্তিক ফি নির্ধারণ
                {selectedHeadObj ? ` — ${selectedHeadObj.name}` : ""}
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                প্রতিটি শ্রেণির জন্য ফি পরিমাণ বসিয়ে সংরক্ষণ করুন
              </p>
            </div>
            <button
              type="button"
              disabled={!selectedHeadId || savingMatrix}
              onClick={handleSaveMatrix}
              className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingMatrix ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              সংরক্ষণ
            </button>
          </div>

          {!selectedHeadId ? (
            <div className="py-16 text-center text-sm font-bold text-slate-400">
              বাম পাশ থেকে একটি ফি খাত নির্বাচন করুন
            </div>
          ) : loadingSetups ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            </div>
          ) : (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto">
              {classes.map((cls) => {
                const cid = String(cls.id || cls._id);
                const val = classAmounts[cid] ?? "";
                return (
                  <div
                    key={cid}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-800 truncate">{cls.name}</p>
                      {val !== "" && Number(val) > 0 && (
                        <p className="text-[11px] font-semibold text-[#1C7D5A]">{formatBdt(val)}</p>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={val}
                      onChange={(e) =>
                        setClassAmounts((prev) => ({ ...prev, [cid]: e.target.value }))
                      }
                      placeholder="৳ ০"
                      className="w-28 px-3 py-1.5 bg-white border border-slate-200 rounded-[8px] text-sm font-extrabold text-right text-[#123628] outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Fee Head Modal */}
      {headModalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {editingHead ? "ফি খাত সম্পাদনা" : "নতুন ফি খাত যোগ করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setHeadModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveHead} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">খাতের নাম *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={headForm.name}
                  onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })}
                  placeholder="যেমন: মাসিক বেতন, ভর্তি ফি, পরীক্ষার ফি"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">ফি প্রদানের ধরন</label>
                <select
                  value={headForm.type}
                  onChange={(e) => setHeadForm({ ...headForm, type: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  {FREQ_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">অবস্থা</label>
                <select
                  value={headForm.status}
                  onChange={(e) => setHeadForm({ ...headForm, status: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="active">সক্রিয়</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setHeadModalOpen(false)}
                  className="flex-1 py-2.5 rounded-[8px] bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingHead}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingHead && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeeSetupTab;
