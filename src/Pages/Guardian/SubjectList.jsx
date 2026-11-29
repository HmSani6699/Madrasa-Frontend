import { useState, useEffect, useCallback, useMemo } from "react";
import { BookOpen, Search, User, X, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";

const GuardianSubjectList = () => {
  const { activeChild } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState(null);

  const fetchSubjects = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getSubjects(activeChild.id);
      if (res?.success) {
        setSubjects(res.data.subjects || []);
      }
    } catch (err) {
      console.error("Failed to load subjects:", err);
      toast.error("বিষয় তালিকা লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const filteredSubjects = useMemo(() => {
    if (!searchQuery.trim()) return subjects;
    const q = searchQuery.toLowerCase();
    return subjects.filter(
      (s) =>
        (s.name || "").toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.teacher || "").toLowerCase().includes(q)
    );
  }, [subjects, searchQuery]);

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-fg-main">পাঠ্যবিষয় তালিকা</h1>
            <p className="text-xs text-fg-muted">
              {activeChild
                ? `${activeChild.name} • ${activeChild.class || "শ্রেণি"} (${subjects.length}টি বিষয়)`
                : "নির্ধারিত একাডেমিক বিষয়সমূহ"}
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="বিষয় বা কোড দিয়ে খুঁজুন..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
          />
        </div>
      </div>

      {/* Multi-Child Selector */}
      <ChildSelectorBar compact />

      {/* Table */}
      <div className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-14 flex items-center justify-center gap-2 text-fg-muted text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>বিষয় তালিকা লোড হচ্ছে...</span>
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="py-14 text-center text-xs text-fg-muted">
            এই শ্রেণির জন্য এখনো কোনো বিষয় যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#e8f5f0]/60 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">বিষয়ের নাম</th>
                  <th className="px-4 py-3 text-left">কোড</th>
                  <th className="px-4 py-3 text-left">শিক্ষক</th>
                  <th className="px-4 py-3 text-center">ধরন</th>
                  <th className="px-4 py-3 text-right">বিস্তারিত</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSubjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-background/60 transition-colors">
                    <td className="px-4 py-3 font-bold text-fg-main">{sub.name}</td>
                    <td className="px-4 py-3 text-xs text-fg-muted">{sub.code || "—"}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-fg-main">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {sub.teacher}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-bold">
                        {sub.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedSubject(sub)}
                        className="px-3 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        সিলেবাস দেখুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Syllabus Modal */}
      {selectedSubject && (
        <div
          className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedSubject(null)}
        >
          <div
            className="bg-surface border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-border flex items-center justify-between">
              <h3 className="text-base font-bold text-fg-main">{selectedSubject.name}</h3>
              <button
                type="button"
                onClick={() => setSelectedSubject(null)}
                className="p-1.5 rounded-lg hover:bg-background text-fg-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <p className="text-xs text-fg-muted">বিষয় কোড</p>
                <p className="font-bold text-fg-main">{selectedSubject.code || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-fg-muted">দায়িত্বপ্রাপ্ত শিক্ষক</p>
                <p className="font-bold text-fg-main">{selectedSubject.teacher}</p>
              </div>
              <div>
                <p className="text-xs text-fg-muted">সিলেবাস / বিবরণ</p>
                <p className="text-fg-main text-xs leading-relaxed mt-0.5">
                  {selectedSubject.description || "কোনো বিস্তারিত সিলেবাস যুক্ত করা হয়নি।"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuardianSubjectList;
