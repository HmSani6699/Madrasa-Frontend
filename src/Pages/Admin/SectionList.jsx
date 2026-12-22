import { useState, useEffect } from "react";
import {
  Plus,
  Search,
  Trash2,
  X,
  SquarePen,
  ArrowLeft,
  Check,
  Layers,
} from "lucide-react";
import axiosInstance from "../../api/axiosInstance";
import { toast } from "react-hot-toast";
import InputField from "../../components/InputField";
import SelectInputField from "../../components/SelectInputField";
import { toBanglaDigits } from "../../components/PrintStudio/printPresets";

const SectionList = () => {
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState([]);
  const [sections, setSections] = useState([]);
  const [classes, setClasses] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("");

  // Master Template Modal States
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateModalType, setTemplateModalType] = useState("add"); // "add" | "edit"
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateForm, setTemplateForm] = useState({
    name: "",
    class_ids: [],
    status: "active",
  });

  // Individual Class-Section Edit Modal States
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);
  const [sectionForm, setSectionForm] = useState({
    name: "",
    class_id: "",
    status: "active",
  });

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind: "template" | "section", item }
  const [submitting, setSubmitting] = useState(false);

  const getEntityId = (item) => item?._id ?? item?.id;

  const getSectionClassName = (sec) => {
    if (sec?.className) return sec.className;
    const match = classes.find((c) => String(getEntityId(c)) === String(sec?.class_id ?? ""));
    return match?.name || "নেই";
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [templateRes, sectionRes, classRes] = await Promise.all([
        axiosInstance.get("/v1/sections/templates"),
        axiosInstance.get("/v1/sections"),
        axiosInstance.get("/v1/classes"),
      ]);
      if (templateRes?.data?.success) {
        setTemplates(templateRes.data.data || []);
      }
      if (sectionRes?.data?.success) {
        setSections(sectionRes.data.data || []);
      }
      if (classRes?.data?.success) {
        setClasses(classRes.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching sections:", err);
      toast.error("সেকশন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* -------------------- Master Section Template Actions -------------------- */
  const openAddTemplateModal = () => {
    setSelectedTemplate(null);
    setTemplateForm({ name: "", class_ids: [], status: "active" });
    setTemplateModalType("add");
    setIsTemplateModalOpen(true);
  };

  const openEditTemplateModal = (tpl) => {
    setSelectedTemplate(tpl);
    setTemplateForm({
      name: tpl.name || "",
      class_ids: Array.isArray(tpl.class_ids) ? tpl.class_ids.map(String) : [],
      status: tpl.status || "active",
    });
    setTemplateModalType("edit");
    setIsTemplateModalOpen(true);
  };

  const toggleClassId = (classIdStr) => {
    setTemplateForm((prev) => {
      const exists = prev.class_ids.includes(classIdStr);
      return {
        ...prev,
        class_ids: exists
          ? prev.class_ids.filter((id) => id !== classIdStr)
          : [...prev.class_ids, classIdStr],
      };
    });
  };

  const toggleAllClasses = () => {
    const allIds = classes.map((c) => String(getEntityId(c)));
    setTemplateForm((prev) => ({
      ...prev,
      class_ids: prev.class_ids.length === allIds.length ? [] : allIds,
    }));
  };

  const handleSaveTemplate = async () => {
    const trimmedName = (templateForm.name || "").trim();
    if (!trimmedName) {
      toast.error("সেকশনের নাম লিখুন");
      return;
    }

    const payload = {
      name: trimmedName,
      status: templateForm.status || "active",
      class_ids: templateForm.class_ids.map(Number).filter((n) => n > 0),
    };

    setSubmitting(true);
    try {
      if (templateModalType === "add") {
        const res = await axiosInstance.post("/v1/sections/templates", payload);
        if (res.data.success) {
          toast.success("সেকশন সফলভাবে যোগ করা হয়েছে!");
          await fetchData();
        }
      } else {
        const tplId = getEntityId(selectedTemplate);
        const res = await axiosInstance.put(`/v1/sections/templates/${tplId}`, payload);
        if (res.data.success) {
          toast.success("সেকশন সফলভাবে আপডেট করা হয়েছে!");
          await fetchData();
        }
      }
      setIsTemplateModalOpen(false);
      setSelectedTemplate(null);
    } catch (err) {
      console.error("Template save error:", err);
      toast.error(err?.response?.data?.message || "কাজটি সম্পন্ন করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------- Individual Class-Section Actions -------------------- */
  const openEditSectionModal = (sec) => {
    setSelectedSection(sec);
    setSectionForm({
      name: sec.name || "",
      class_id: sec.class_id != null ? String(sec.class_id) : "",
      status: sec.status || "active",
    });
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = async () => {
    const trimmedName = (sectionForm.name || "").trim();
    if (!trimmedName) {
      toast.error("সেকশনের নাম লিখুন");
      return;
    }
    if (!sectionForm.class_id) {
      toast.error("একটি ক্লাস নির্বাচন করুন");
      return;
    }

    setSubmitting(true);
    try {
      const sectionId = getEntityId(selectedSection);
      const res = await axiosInstance.put(`/v1/sections/${sectionId}`, {
        name: trimmedName,
        class_id: Number(sectionForm.class_id),
        status: sectionForm.status || "active",
      });
      if (res.data.success) {
        toast.success("সেকশন সফলভাবে আপডেট করা হয়েছে!");
        await fetchData();
      }
      setIsSectionModalOpen(false);
      setSelectedSection(null);
    } catch (err) {
      console.error("Section save error:", err);
      toast.error(err?.response?.data?.message || "কাজটি সম্পন্ন করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------- Delete Handler -------------------- */
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const id = getEntityId(deleteTarget.item);
      if (deleteTarget.kind === "template") {
        const res = await axiosInstance.delete(`/v1/sections/templates/${id}`);
        if (res.data.success) {
          toast.success(
            res.data.remaining_class_sections > 0
              ? res.data.message
              : "সেকশন সফলভাবে মুছে ফেলা হয়েছে!"
          );
          await fetchData();
        }
      } else {
        const res = await axiosInstance.delete(`/v1/sections/${id}`);
        if (res.data.success) {
          toast.success("ক্লাস-ভিত্তিক সেকশন মুছে ফেলা হয়েছে!");
          await fetchData();
        }
      }
      setDeleteTarget(null);
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(err?.response?.data?.message || "সেকশন মুছে ফেলতে সমস্যা হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------- Filtering -------------------- */
  const q = searchTerm.toLowerCase();

  const filteredTemplates = templates.filter((tpl) => {
    const matchesSearch =
      !q ||
      (tpl.name || "").toLowerCase().includes(q) ||
      (tpl.assigned_classes || []).some((c) =>
        (c.className || "").toLowerCase().includes(q)
      );
    const matchesClass =
      !classFilter ||
      (tpl.class_ids || []).some((cid) => String(cid) === String(classFilter));
    return matchesSearch && matchesClass;
  });

  const filteredSections = sections.filter((sec) => {
    const matchesClass =
      !classFilter || String(sec.class_id ?? "") === String(classFilter);
    const matchesSearch =
      !q ||
      (sec.name || "").toLowerCase().includes(q) ||
      getSectionClassName(sec).toLowerCase().includes(q);
    return matchesClass && matchesSearch;
  });

  return (
    <div className="animate-in fade-in duration-500 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            className="flex items-center gap-2 text-[18px] font-semibold"
          >
            <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
            <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
              সেকশন তালিকা
            </h1>
          </button>

        </div>

        <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full md:w-auto px-3 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-1 focus:ring-[#1C7D5A] transition-all"
          >
            <option value="">সকল ক্লাস</option>
            {classes.map((c) => (
              <option key={getEntityId(c)} value={String(getEntityId(c))}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="relative w-full md:w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="সেকশন বা ক্লাস খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#fff] border border-slate-200 text-slate-900 rounded-[8px] outline-none focus:ring-1 focus:ring-[#1C7D5A] transition-all"
            />
          </div>
          <button
            onClick={openAddTemplateModal}
            className="w-full md:w-auto px-4 py-2 bg-[#1C7D5A] text-white rounded-[8px] cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            সেকশন যোগ করুন
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-[8px] shadow-xl shadow-slate-100/50 flex flex-col items-center justify-center py-20">
          <div className="w-12 h-12 border-4 border-[#1C7D5A] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-slate-500 font-bold">সেকশন লোড হচ্ছে...</p>
        </div>
      ) : (
        <>
          {/* Master Reusable Section Names Table */}
          <div className="bg-white rounded-[8px] shadow-xl shadow-slate-100/50 overflow-hidden border border-gray-200">


            {filteredTemplates.length === 0 ? (
              <div className="py-12 text-center text-sm font-bold text-slate-400">
                কোনো সেকশন পাওয়া যায়নি
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#1C7D5A18]">
                    <tr>
                      <th className="px-8 py-3 text-left text-[12px] font-black">ক্রমিক</th>
                      <th className="px-8 py-3 text-left text-[12px] font-black">সেকশনের নাম</th>
                      <th className="px-8 py-3 text-center text-[12px] font-black">ব্যবহৃত ক্লাসসমূহ</th>
                      <th className="px-8 py-3 text-center text-[12px] font-black">অবস্থা</th>
                      <th className="px-8 py-3 text-center text-[12px] font-black">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-50">
                    {filteredTemplates.map((tpl, i) => (
                      <tr
                        key={getEntityId(tpl)}
                        className="group hover:bg-amber-50/10 transition-all duration-300"
                      >
                        <td className="px-8 py-3 text-sm font-bold text-slate-600">
                          {toBanglaDigits(i + 1)}
                        </td>
                        <td className="px-8 py-3">
                          <span
                            onClick={() => openEditTemplateModal(tpl)}
                            className="text-base font-black text-slate-800 cursor-pointer hover:text-[#1C7D5A] transition-colors"
                          >
                            {tpl.name}
                          </span>
                        </td>
                        <td className="px-8 py-3 text-center">
                          {tpl.assigned_classes?.length > 0 ? (
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {tpl.assigned_classes.map((cls) => (
                                <span
                                  key={cls.id}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#1C7D5A] border border-emerald-100 text-xs font-bold"
                                >
                                  {cls.className}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold">
                              কোনো ক্লাসে যুক্ত নয়
                            </span>
                          )}
                        </td>
                        <td className="px-8 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold ${tpl.status === "active"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-rose-50 text-rose-700"
                              }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${tpl.status === "active" ? "bg-blue-500" : "bg-rose-500"
                                }`}
                            />
                            {tpl.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                          </span>
                        </td>
                        <td className="px-8 py-3">
                          <div className="flex items-center gap-3 justify-center">
                            <button
                              className="cursor-pointer"
                              onClick={() => openEditTemplateModal(tpl)}
                              title="ক্লাস নির্ধারণ বা সম্পাদনা করুন"
                              aria-label="সম্পাদনা করুন"
                            >
                              <SquarePen className="w-4 h-4 text-[#1C7D5A]" />
                            </button>
                            <button
                              className="cursor-pointer"
                              onClick={() => setDeleteTarget({ kind: "template", item: tpl })}
                              title="মুছে ফেলুন"
                              aria-label="মুছে ফেলুন"
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Add/Edit Reusable Section Template Modal */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-lg shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b-2 border-slate-100 flex items-center justify-between bg-white">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                {templateModalType === "add" ? "নতুন সেকশন যোগ করুন" : "সেকশন আপডেট ও ক্লাস নির্ধারণ"}
              </h2>
              <button
                onClick={() => setIsTemplateModalOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                title="বন্ধ করুন"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              <div className="flex flex-col gap-4">
                <InputField
                  title={"সেকশনের নাম"}
                  required={true}
                  value={templateForm.name}
                  setValue={(val) => setTemplateForm({ ...templateForm, name: val })}
                  placeholder="যেমন: ক, খ, গ, A, B"
                />

                <div className="w-full">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-bold text-slate-700">
                      ক্লাসে যুক্ত করুন (ঐচ্ছিক — একাধিক নির্বাচন করা যাবে)
                    </label>
                    {classes.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleAllClasses}
                        className="text-xs font-bold text-[#1C7D5A] hover:underline cursor-pointer"
                      >
                        {templateForm.class_ids.length === classes.length
                          ? "সব বাদ দিন"
                          : "সব ক্লাস"}
                      </button>
                    )}
                  </div>

                  {classes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {classes.map((cls) => {
                        const cid = String(getEntityId(cls));
                        const checked = templateForm.class_ids.includes(cid);
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => toggleClassId(cid)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-bold border transition-all cursor-pointer ${checked
                              ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-sm"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[#1C7D5A]"
                              }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                            {cls.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      এখনো কোনো ক্লাস তৈরি করা হয়নি। এখন সেভ করলে পরে ক্লাসে যুক্ত করতে পারবেন।
                    </p>
                  )}

                  <p className="text-[11px] text-slate-400 mt-1.5">
                    প্রতিটি নির্বাচিত ক্লাসের জন্য আলাদা সেকশন রেকর্ড তৈরি হবে; অন্য ক্লাসের তথ্যের সাথে মিশবে না।
                  </p>
                </div>

                <SelectInputField
                  title={"অবস্থা"}
                  placeholder="অবস্থা নির্বাচন করুন"
                  value={templateForm.status}
                  setValue={(val) => setTemplateForm({ ...templateForm, status: val })}
                  options={[
                    { value: "active", label: "সক্রিয়" },
                    { value: "inactive", label: "নিষ্ক্রিয়" },
                  ]}
                />
              </div>

              <div className="p-6 border-t-2 border-slate-100 bg-slate-50 flex justify-end gap-4 mt-4 -mx-5 -mb-5 rounded-b-[8px]">
                <button
                  onClick={() => setIsTemplateModalOpen(false)}
                  disabled={submitting}
                  className="px-6 py-3 font-bold text-slate-600 hover:bg-white rounded-xl transition-all border-2 border-transparent hover:border-slate-200 cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleSaveTemplate}
                  disabled={submitting}
                  className="px-8 py-3 bg-[#1C7D5A] hover:bg-[#156347] text-white font-bold rounded-[8px] shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? "সংরক্ষণ হচ্ছে..."
                    : templateModalType === "add"
                      ? "সেকশন যোগ করুন"
                      : "আপডেট করুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Class-Section Edit Modal */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6 sm:p-10">
          <div className="bg-white rounded-[8px] w-full max-w-lg shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] animate-in fade-in zoom-in duration-300 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b-2 border-slate-100 flex items-center justify-between bg-white">
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                ক্লাস-ভিত্তিক সেকশন আপডেট
              </h2>
              <button
                onClick={() => setIsSectionModalOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                title="বন্ধ করুন"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-5">
              <div className="flex flex-col gap-4">
                <InputField
                  title={"সেকশনের নাম"}
                  required={true}
                  value={sectionForm.name}
                  setValue={(val) => setSectionForm({ ...sectionForm, name: val })}
                  placeholder="সেকশনের নাম লিখুন"
                />
                <SelectInputField
                  title={"ক্লাস"}
                  required={true}
                  placeholder="ক্লাস নির্বাচন করুন"
                  value={sectionForm.class_id}
                  setValue={(val) => setSectionForm({ ...sectionForm, class_id: val })}
                  options={classes.map((c) => ({
                    value: String(getEntityId(c)),
                    label: c.name,
                  }))}
                />
                <SelectInputField
                  title={"অবস্থা"}
                  placeholder="অবস্থা নির্বাচন করুন"
                  value={sectionForm.status}
                  setValue={(val) => setSectionForm({ ...sectionForm, status: val })}
                  options={[
                    { value: "active", label: "সক্রিয়" },
                    { value: "inactive", label: "নিষ্ক্রিয়" },
                  ]}
                />
              </div>

              <div className="p-6 border-t-2 border-slate-100 bg-slate-50 flex justify-end gap-4 mt-4 -mx-5 -mb-5 rounded-b-[8px]">
                <button
                  onClick={() => setIsSectionModalOpen(false)}
                  disabled={submitting}
                  className="px-6 py-3 font-bold text-slate-600 hover:bg-white rounded-xl transition-all border-2 border-transparent hover:border-slate-200 cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleSaveSection}
                  disabled={submitting}
                  className="px-8 py-3 bg-[#1C7D5A] hover:bg-[#156347] text-white font-bold rounded-[8px] shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "সংরক্ষণ হচ্ছে..." : "আপডেট করুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="bg-white rounded-[8px] w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-300 overflow-hidden">
            <div className="p-8 text-center space-y-6">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                <Trash2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-800">মুছে ফেলার নিশ্চিতকরণ</h2>
                <p className="text-slate-500 text-sm">
                  আপনি কি নিশ্চিতভাবে{" "}
                  <span className="font-bold text-slate-700">
                    {deleteTarget.item?.name}
                  </span>{" "}
                  {deleteTarget.kind === "template"
                    ? "মাস্টার তালিকা থেকে মুছে ফেলতে চান? (ক্লাসে যুক্ত থাকা সেকশনগুলো অক্ষত থাকবে)"
                    : `(${getSectionClassName(deleteTarget.item)}) সেকশনটি মুছে ফেলতে চান?`}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={submitting}
                  className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-[8px] font-bold cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={submitting}
                  className="flex-1 py-2 bg-red-500 text-white rounded-[8px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "মুছে ফেলা হচ্ছে..." : "মুছে ফেলুন"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SectionList;
