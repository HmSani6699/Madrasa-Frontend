import { useState, useEffect } from "react";
import { X, Loader2, Check, Banknote, Sliders, DollarSign, Wallet } from "lucide-react";
import { toBnNumber } from "../../utils/admissionHelpers";

const inputCls =
  "w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15";

const fmtTk = (val) => `৳ ${toBnNumber(Math.round(Number(val || 0)).toLocaleString("en-US"))}`;

/* 1. Pay Salary Modal */
export const PaySalaryModal = ({ record, accounts = [], onClose, onSubmit, busy = false }) => {
  const [amount, setAmount] = useState(String(record?.remaining_due ?? record?.due_amount ?? ""));
  const [method, setMethod] = useState("Cash");
  const [accountId, setAccountId] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [note, setNote] = useState("");

  if (!record) return null;
  const staff = record.staff_info || {};
  const due = Number(record.remaining_due ?? record.due_amount ?? 0);

  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            monthly_salary_id: record.id || record._id,
            staff_id: record.staff_id,
            amount: Number(amount),
            payment_method: method,
            account_id: accountId || null,
            transaction_id: transactionId.trim() || null,
            note: note.trim() || null,
          });
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl  shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] to-[#1C7D5A] flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Banknote className="w-5 h-5 text-[#EAB33C]" />
            <div>
              <h2 className="text-base font-extrabold">বেতন পরিশোধ করুন</h2>
              <p className="text-[11px] text-emerald-100/85">{staff.name || record.staff_name} ({staff.employeeID || record.employee_code})</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center bg-[#f4f7f5] rounded-xl p-3">
            <div>
              <p className="text-[10px] font-bold text-slate-400">নেট প্রদেয়</p>
              <p className="text-xs sm:text-sm font-black text-slate-800">{fmtTk(record.net_payable)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400">পরিশোধিত</p>
              <p className="text-xs sm:text-sm font-black text-emerald-700">{fmtTk(record.paid_amount)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400">বকেয়া</p>
              <p className="text-xs sm:text-sm font-black text-rose-600">{fmtTk(due)}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">পরিশোধের পরিমাণ (৳) <span className="text-rose-500">*</span></label>
            <input
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1  gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">মাধ্যম</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                <option value="Cash">নগদ (Cash)</option>
                <option value="Bank">ব্যাংক (Bank)</option>
                <option value="Mobile Banking">মোবাইল ব্যাংকিং</option>
              </select>
            </div>
            {accounts.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">অ্যাকাউন্ট (ঐচ্ছিক)</label>
                <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputCls}>
                  <option value="">নির্বাচন করুন</option>
                  {accounts.map((acc) => (
                    <option key={acc.id || acc._id} value={acc.id || acc._id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {method !== "Cash" && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">ট্রানজেকশন রেফারেন্স</label>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="TrxID / চেক নম্বর"
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">নোট (ঐচ্ছিক)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="মন্তব্য লিখুন..."
              className={inputCls}
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
            বাতিল
          </button>
          <button
            type="submit"
            disabled={busy || Number(amount) <= 0}
            className="px-5 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            পরিশোধ নিশ্চিত করুন
          </button>
        </div>
      </form>
    </div>
  );
};

/* 2. Adjust Monthly Salary Modal (Bonus / Deductions) */
export const AdjustSalaryModal = ({ record, onClose, onSubmit, busy = false }) => {
  const [bonus, setBonus] = useState(String(record?.bonus ?? 0));
  const [absent, setAbsent] = useState(String(record?.absent_deduction ?? 0));
  const [advance, setAdvance] = useState(String(record?.advance_deduction ?? 0));
  const [note, setNote] = useState(record?.note || "");

  if (!record) return null;
  const staff = record.staff_info || {};
  const gross = Number(record.gross_salary ?? Number(record.basic_salary || 0) + Number(record.allowances_total || 0));
  const previewNet = Math.max(0, gross + (Number(bonus) || 0) - (Number(absent) || 0) - (Number(advance) || 0));

  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(record.id || record._id, {
            bonus: Number(bonus || 0),
            absent_deduction: Number(absent || 0),
            advance_deduction: Number(advance || 0),
            note: note.trim() || null,
          });
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] to-[#1C7D5A] flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#EAB33C]" />
            <div>
              <h2 className="text-base font-extrabold">বেতন সমন্বয় (বোনাস ও কর্তন)</h2>
              <p className="text-[11px] text-emerald-100/85">{staff.name || record.staff_name}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#f4f7f5] text-xs font-bold">
            <span className="text-slate-500">মূল + ভাতা: <strong className="text-slate-800">{fmtTk(gross)}</strong></span>
            <span className="text-[#1C7D5A]">সমন্বিত নেট: <strong className="text-sm">{fmtTk(previewNet)}</strong></span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">বোনাস / অতিরিক্ত (৳)</label>
            <input type="number" min="0" step="any" value={bonus} onChange={(e) => setBonus(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">অনুপস্থিতি কর্তন (৳)</label>
              <input type="number" min="0" step="any" value={absent} onChange={(e) => setAbsent(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">অগ্রিম সমন্বয় (৳)</label>
              <input type="number" min="0" step="any" value={advance} onChange={(e) => setAdvance(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">মন্তব্য (ঐচ্ছিক)</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="সমন্বয়ের কারণ..." className={inputCls} />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
            বাতিল
          </button>
          <button type="submit" disabled={busy} className="px-5 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  );
};

/* 3. Salary Setup Create/Edit Modal */
export const SalarySetupFormModal = ({
  initialStaff = null,
  initialSetup = null,
  staffOptions = [],
  onClose,
  onSubmit,
  busy = false,
}) => {
  const isEdit = Boolean(initialSetup?.id || initialSetup?._id);
  const [form, setForm] = useState({
    staff_id: initialSetup?.staff_id || initialStaff?.id || initialStaff?._id || "",
    basic_salary: initialSetup?.basic_salary ?? "",
    house_rent: initialSetup?.house_rent ?? "",
    medical_allowance: initialSetup?.medical_allowance ?? "",
    transport_allowance: initialSetup?.transport_allowance ?? "",
    other_allowance: initialSetup?.other_allowance ?? "",
    effective_from: initialSetup?.effective_from
      ? new Date(initialSetup.effective_from).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    status: initialSetup?.status || "active",
  });

  useEffect(() => {
    if (initialSetup) {
      setForm({
        staff_id: initialSetup.staff_id || initialStaff?.id || "",
        basic_salary: initialSetup.basic_salary ?? "",
        house_rent: initialSetup.house_rent ?? "",
        medical_allowance: initialSetup.medical_allowance ?? "",
        transport_allowance: initialSetup.transport_allowance ?? "",
        other_allowance: initialSetup.other_allowance ?? "",
        effective_from: initialSetup.effective_from
          ? new Date(initialSetup.effective_from).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        status: initialSetup.status || "active",
      });
    }
  }, [initialSetup, initialStaff]);

  const totalGross =
    (Number(form.basic_salary) || 0) +
    (Number(form.house_rent) || 0) +
    (Number(form.medical_allowance) || 0) +
    (Number(form.transport_allowance) || 0) +
    (Number(form.other_allowance) || 0);

  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(isEdit ? initialSetup.id || initialSetup._id : null, {
            staff_id: form.staff_id,
            basic_salary: Number(form.basic_salary || 0),
            house_rent: Number(form.house_rent || 0),
            medical_allowance: Number(form.medical_allowance || 0),
            transport_allowance: Number(form.transport_allowance || 0),
            other_allowance: Number(form.other_allowance || 0),
            effective_from: form.effective_from,
            status: form.status,
          });
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] to-[#1C7D5A] flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <DollarSign className="w-5 h-5 text-[#EAB33C]" />
            <div>
              <h2 className="text-base font-extrabold">{isEdit ? "বেতন কাঠামো আপডেট" : "নতুন বেতন কাঠামো নির্ধারণ"}</h2>
              {initialStaff && <p className="text-[11px] text-emerald-100/85">{initialStaff.name} ({initialStaff.employeeID})</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!initialStaff && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">শিক্ষক / স্টাফ <span className="text-rose-500">*</span></label>
              <select
                required
                value={form.staff_id}
                onChange={(e) => setForm((p) => ({ ...p, staff_id: e.target.value }))}
                className={inputCls}
              >
                <option value="">স্টাফ নির্বাচন করুন</option>
                {staffOptions.map((s) => (
                  <option key={s.id || s._id} value={s.id || s._id}>
                    {s.name} ({s.employeeID})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">মূল বেতন (৳) <span className="text-rose-500">*</span></label>
              <input type="number" min="1" required value={form.basic_salary} onChange={(e) => setForm((p) => ({ ...p, basic_salary: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">বাড়ি ভাড়া ভাতা (৳)</label>
              <input type="number" min="0" value={form.house_rent} onChange={(e) => setForm((p) => ({ ...p, house_rent: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">চিকিৎসা ভাতা (৳)</label>
              <input type="number" min="0" value={form.medical_allowance} onChange={(e) => setForm((p) => ({ ...p, medical_allowance: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">যাতায়াত ভাতা (৳)</label>
              <input type="number" min="0" value={form.transport_allowance} onChange={(e) => setForm((p) => ({ ...p, transport_allowance: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">অন্যান্য ভাতা (৳)</label>
              <input type="number" min="0" value={form.other_allowance} onChange={(e) => setForm((p) => ({ ...p, other_allowance: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">কার্যকর তারিখ <span className="text-rose-500">*</span></label>
              <input type="date" required value={form.effective_from} onChange={(e) => setForm((p) => ({ ...p, effective_from: e.target.value }))} className={inputCls} />
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 rounded-[8px] bg-emerald-50 border border-emerald-200/70">
            <span className="text-xs font-extrabold text-[#123628]">সর্বমোট মাসিক গ্রস বেতন</span>
            <span className="text-lg font-black text-[#1C7D5A]">{fmtTk(totalGross)}</span>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
            বাতিল
          </button>
          <button type="submit" disabled={busy || !form.staff_id || Number(form.basic_salary) <= 0} className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {isEdit ? "আপডেট করুন" : "সংরক্ষণ করুন"}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 4. Issue Advance Modal */
export const AdvanceFormModal = ({ staffOptions = [], accounts = [], onClose, onSubmit, busy = false }) => {
  const [form, setForm] = useState({
    staff_id: "",
    amount: "",
    payment_method: "Cash",
    account_id: "",
    date: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            staff_id: form.staff_id,
            amount: Number(form.amount),
            payment_method: form.payment_method,
            account_id: form.account_id || null,
            date: form.date,
            reason: form.reason.trim() || null,
          });
        }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl  shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] to-[#1C7D5A] flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#EAB33C]" />
            <h2 className="text-base font-extrabold">নতুন অগ্রিম বেতন প্রদান</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">শিক্ষক / স্টাফ <span className="text-rose-500">*</span></label>
            <select required value={form.staff_id} onChange={(e) => setForm((p) => ({ ...p, staff_id: e.target.value }))} className={inputCls}>
              <option value="">স্টাফ নির্বাচন করুন</option>
              {staffOptions.map((s) => (
                <option key={s.id || s._id} value={s.id || s._id}>
                  {s.name} ({s.employeeID})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">পরিমাণ (৳) <span className="text-rose-500">*</span></label>
              <input type="number" min="1" required value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className={inputCls} placeholder="0" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">তারিখ</label>
              <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-1  gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">মাধ্যম</label>
              <select value={form.payment_method} onChange={(e) => setForm((p) => ({ ...p, payment_method: e.target.value }))} className={inputCls}>
                <option value="Cash">নগদ (Cash)</option>
                <option value="Bank">ব্যাংক (Bank)</option>
                <option value="Mobile Banking">মোবাইল ব্যাংকিং</option>
              </select>
            </div>
            {accounts.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">অ্যাকাউন্ট</label>
                <select value={form.account_id} onChange={(e) => setForm((p) => ({ ...p, account_id: e.target.value }))} className={inputCls}>
                  <option value="">নির্বাচন করুন</option>
                  {accounts.map((acc) => (
                    <option key={acc.id || acc._id} value={acc.id || acc._id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">কারণ / মন্তব্য</label>
            <input type="text" value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} placeholder="অগ্রিম প্রদানের কারণ..." className={inputCls} />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
            বাতিল
          </button>
          <button type="submit" disabled={busy || !form.staff_id || Number(form.amount) <= 0} className="px-5 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            প্রদান করুন
          </button>
        </div>
      </form>
    </div>
  );
};
