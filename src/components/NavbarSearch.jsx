import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Search,
  X,
  ArrowRight,
  User,
  LayoutDashboard,
  FileText,
  Sparkles,
  Building2,
  Package,
  Video,
  Wallet,
  MessageSquare,
  Mail,
  Settings,
  Loader2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { adminNavigation } from "../navigation/adminNavigation";
import { teacherNavigation } from "../navigation/teacherNavigation";
import { studentNavigation } from "../navigation/studentNavigation";
import { guardianNavigation } from "../navigation/guardianNavigation";
import { talimatNavigation } from "../navigation/talimatNavigation";
import { accountingNavigation } from "../navigation/accountingNavigation";
import teacherService from "../services/teacherService";

const SUPER_ADMIN_NAV = [
  { name: "Dashboard", path: "/super-admin", icon: LayoutDashboard },
  { name: "Demo Requests List", path: "/super-admin/demo-requests", icon: FileText },
  { name: "Demo Video Settings", path: "/super-admin/demo-video", icon: Video },
  { name: "Contact Messages", path: "/super-admin/contact-messages", icon: Mail },
  { name: "Madrasas", path: "/super-admin/madrasas", icon: Building2 },
  { name: "Subscription Plans", path: "/super-admin/plans", icon: Package },
  { name: "Video Reviews", path: "/super-admin/reviews", icon: Video },
  { name: "Additional Services", path: "/super-admin/additional-services", icon: Sparkles },
  { name: "Billing & Payments", path: "/super-admin/billing", icon: Wallet },
  { name: "SMS Settings", path: "/super-admin/sms", icon: MessageSquare },
  { name: "Settings", path: "/super-admin/settings", icon: Settings },
];

const getTransKey = (name = "") => {
  const key = name.toLowerCase().replace(/ /g, "_").replace(/&/g, "").replace(/_+/g, "_");
  return `sidebar.${key}`;
};

const flattenNavItems = (items = [], parentLabel = "", t) => {
  const result = [];
  for (const item of items) {
    const labelBn = t(getTransKey(item.name), item.name);
    if (item.path) {
      result.push({
        id: `${item.path}-${item.name}`,
        label: labelBn,
        englishName: item.name,
        category: parentLabel || "মেনু",
        path: item.path,
        icon: item.icon || FileText,
      });
    }
    if (Array.isArray(item.children) && item.children.length > 0) {
      const nextParent = parentLabel ? `${parentLabel} › ${labelBn}` : labelBn;
      result.push(...flattenNavItems(item.children, nextParent, t));
    }
  }
  return result;
};

const NavbarSearch = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [studentResults, setStudentResults] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const mobileInputRef = useRef(null);

  const canSearchStudents = ["admin", "mohtamim", "teacher", "talimat"].includes(user?.role);

  const searchablePages = useMemo(() => {
    let navTree = [];
    switch (user?.role) {
      case "super_admin":
        navTree = SUPER_ADMIN_NAV;
        break;
      case "admin":
      case "mohtamim":
        navTree = adminNavigation;
        break;
      case "teacher":
        navTree = teacherNavigation;
        break;
      case "student":
        navTree = studentNavigation;
        break;
      case "guardian":
        navTree = guardianNavigation;
        break;
      case "talimat":
        navTree = talimatNavigation;
        break;
      case "accountant":
        navTree = accountingNavigation;
        break;
      default:
        navTree = [{ name: "Dashboard", path: "/", icon: LayoutDashboard }];
    }
    return flattenNavItems(navTree, "", t);
  }, [user?.role, t]);

  const matchedPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return searchablePages.slice(0, 6);
    return searchablePages
      .filter(
        (page) =>
          page.label.toLowerCase().includes(q) ||
          page.englishName.toLowerCase().includes(q) ||
          page.category.toLowerCase().includes(q) ||
          page.path.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, searchablePages]);

  // Debounced student search
  useEffect(() => {
    const trimmed = query.trim();
    if (!canSearchStudents || trimmed.length < 2) {
      setStudentResults([]);
      setLoadingStudents(false);
      return;
    }

    let cancelled = false;
    setLoadingStudents(true);

    const timer = setTimeout(async () => {
      try {
        const res = await teacherService.getDirectoryStudents({ search: trimmed });
        if (!cancelled) {
          const list = Array.isArray(res?.data?.students) ? res.data.students : [];
          setStudentResults(list.slice(0, 5));
        }
      } catch {
        if (!cancelled) setStudentResults([]);
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, canSearchStudents]);

  // Combined flat items for keyboard navigation
  const flatItems = useMemo(() => {
    const pageItems = matchedPages.map((p) => ({ kind: "page", ...p }));
    const studItems = studentResults.map((st) => ({
      kind: "student",
      id: `student-${st.id}`,
      name: st.name,
      className: st.className,
      sectionName: st.sectionName,
      roll: st.roll,
      studentCode: st.student_id,
      photo: st.photo,
      path:
        user?.role === "admin" || user?.role === "mohtamim"
          ? `/admin/student/profile/${st.id}`
          : "/teacher/student/list",
    }));
    return [...pageItems, ...studItems];
  }, [matchedPages, studentResults, user?.role]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 50);
        } else {
          inputRef.current?.focus();
          setIsOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  // Outside click closes search dropdown
  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleSelectItem = (item) => {
    if (!item?.path) return;
    navigate(item.path);
    setQuery("");
    setIsOpen(false);
    setMobileOpen(false);
  };

  const handleKeyDown = (e) => {
    if (!isOpen && !mobileOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (flatItems.length > 0 ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        flatItems.length > 0 ? (prev - 1 + flatItems.length) % flatItems.length : 0
      );
    } else if (e.key === "Enter" && flatItems[activeIndex]) {
      e.preventDefault();
      handleSelectItem(flatItems[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setMobileOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderDropdown = () => (
    <div className="absolute left-0 top-full mt-2 w-full sm:w-96 bg-surface rounded-2xl shadow-2xl border border-border overflow-hidden z-50 animate-fade-in-down">
      <div className="max-h-96 overflow-y-auto divide-y divide-border/70">
        {/* Pages Section */}
        <div className="p-2">
          <div className="px-2.5 py-1 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              {query.trim() ? "পেজ ও মেনু" : "দ্রুত নেভিগেশন"}
            </span>
          </div>
          {matchedPages.length === 0 ? (
            <p className="px-3 py-3 text-xs text-fg-muted">কোনো মেনু বা পেজ পাওয়া যায়নি</p>
          ) : (
            <div className="space-y-0.5 mt-1">
              {matchedPages.map((page, idx) => {
                const PageIcon = page.icon;
                const isHighlighted = activeIndex === idx;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelectItem(page)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isHighlighted
                        ? "bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#123628] dark:text-emerald-200"
                        : "hover:bg-background text-fg-main"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#1C7D5A]/10 text-[#1C7D5A] flex items-center justify-center shrink-0">
                        <PageIcon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{page.label}</p>
                        <p className="text-[10px] text-fg-muted truncate">{page.category}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Students Section */}
        {canSearchStudents && query.trim().length >= 2 && (
          <div className="p-2">
            <div className="px-2.5 py-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                শিক্ষার্থী
              </span>
              {loadingStudents && <Loader2 className="w-3 h-3 animate-spin text-[#1C7D5A]" />}
            </div>

            {!loadingStudents && studentResults.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-fg-muted">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
            ) : (
              <div className="space-y-0.5 mt-1">
                {studentResults.map((st, sIdx) => {
                  const globalIdx = matchedPages.length + sIdx;
                  const isHighlighted = activeIndex === globalIdx;
                  const targetPath =
                    user?.role === "admin" || user?.role === "mohtamim"
                      ? `/admin/student/profile/${st.id}`
                      : "/teacher/student/list";

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(globalIdx)}
                      onClick={() => handleSelectItem({ path: targetPath })}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                        isHighlighted
                          ? "bg-[#e8f5f0] dark:bg-[#1C7D5A]/20"
                          : "hover:bg-background"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {st.photo ? (
                          <img
                            src={st.photo}
                            alt={st.name}
                            className="w-7 h-7 rounded-full object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <User className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-fg-main truncate">{st.name}</p>
                          <p className="text-[10px] text-fg-muted truncate">
                            {st.className}
                            {st.sectionName ? ` (${st.sectionName})` : ""}
                            {st.roll ? ` • রোল ${st.roll}` : ""}
                            {st.student_id ? ` • ${st.student_id}` : ""}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-fg-muted shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Desktop / Tablet Search Input */}
      <div className="hidden sm:flex items-center relative w-56 md:w-64 lg:w-80">
        <Search className="w-4 h-4 text-fg-muted absolute left-3.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            canSearchStudents
              ? `${t("navbar.search", "অনুসন্ধান...")} (পেজ বা শিক্ষার্থী)`
              : t("navbar.search", "অনুসন্ধান...")
          }
          className="w-full h-10 pl-10 pr-14 rounded-xl bg-background/80 border border-border text-xs sm:text-sm text-fg-main placeholder:text-fg-muted focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
        />

        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute right-2.5 p-1 text-fg-muted hover:text-fg-main rounded-md cursor-pointer"
            title="পরিষ্কার করুন"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-surface border border-border text-[10px] font-bold text-fg-muted absolute right-2.5 pointer-events-none">
            Ctrl K
          </kbd>
        )}

        {isOpen && renderDropdown()}
      </div>

      {/* Mobile Search Trigger Button */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => {
            setMobileOpen((prev) => !prev);
            setTimeout(() => mobileInputRef.current?.focus(), 50);
          }}
          className="p-2 text-fg-muted hover:text-primary hover:bg-primary/5 rounded-xl transition-all cursor-pointer"
          title={t("navbar.search", "অনুসন্ধান...")}
        >
          <Search className="w-5 h-5" />
        </button>

        {mobileOpen && (
          <div className="fixed left-3 right-3 top-[76px] z-50 bg-surface border border-border rounded-2xl shadow-2xl p-2 animate-fade-in-down">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-fg-muted absolute left-3 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  canSearchStudents
                    ? `${t("navbar.search", "অনুসন্ধান...")} (পেজ বা শিক্ষার্থী)`
                    : t("navbar.search", "অনুসন্ধান...")
                }
                className="w-full h-10 pl-9 pr-9 rounded-xl bg-background border border-border text-xs text-fg-main placeholder:text-fg-muted focus:outline-none focus:border-[#1C7D5A]"
              />
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setMobileOpen(false);
                }}
                className="absolute right-2.5 p-1 text-fg-muted hover:text-fg-main cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative mt-1">{renderDropdown()}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NavbarSearch;
