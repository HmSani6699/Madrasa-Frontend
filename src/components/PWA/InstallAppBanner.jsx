import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "pwaInstallDismissedAt";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const isStandaloneMode = () => {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator?.standalone === true
  );
};

const isIosDevice = () => {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent || "");
};

const wasDismissedRecently = () => {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_TTL_MS;
  } catch {
    return false;
  }
};

/**
 * Mobile-friendly PWA install prompt banner for Android Chrome (beforeinstallprompt)
 * and iOS Safari (Add to Home Screen guidance).
 */
const InstallAppBanner = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => isStandaloneMode() || wasDismissedRecently());

  useEffect(() => {
    if (dismissed || isStandaloneMode()) return;

    if (isIosDevice()) {
      setShowIosHint(true);
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [dismissed]);

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const handleDismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota errors
    }
    setDismissed(true);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === "accepted") {
      setDismissed(true);
    }
  };

  return (
    <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#123628] via-[#1C7D5A] to-[#123628] text-white px-4 py-3 shadow-md border border-[#EAB33C]/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-white/15 border border-[#EAB33C]/40 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <Smartphone className="w-5 h-5 text-[#EAB33C]" />
        </div>
        <div className="text-xs sm:text-sm leading-snug">
          <p className="font-bold text-white">
            অ্যাপ হিসেবে মোবাইলে ইনস্টল করুন — বারবার লগইন লাগবে না
          </p>
          {deferredPrompt ? (
            <p className="text-emerald-100/90 text-[11px] sm:text-xs mt-0.5">
              হোম স্ক্রিন থেকে সরাসরি ১ ক্লিকে আপনার ড্যাশবোর্ডে প্রবেশ করুন।
            </p>
          ) : (
            <p className="text-emerald-100/90 text-[11px] sm:text-xs mt-0.5 flex flex-wrap items-center gap-1">
              <span>নিচের</span>
              <Share className="w-3.5 h-3.5 text-[#EAB33C] inline" />
              <span>Share বাটনে ট্যাপ করে <strong>&quot;Add to Home Screen&quot;</strong> সিলেক্ট করুন।</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EAB33C] hover:bg-[#d9a22b] text-[#123628] font-extrabold text-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ইনস্টল করুন
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="বন্ধ করুন"
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default InstallAppBanner;
