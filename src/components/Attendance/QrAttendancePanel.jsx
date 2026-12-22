import { useState, useEffect, useRef, useCallback } from "react";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Loader2,
  ScanLine,
  Keyboard,
  Clock,
  UserCheck,
  Trash2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { toBnNumber, getStudentInitials, getAvatarTone } from "../../utils/admissionHelpers";

const playBeep = (success = true) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? "sine" : "triangle";
    osc.frequency.setValueAtTime(success ? 880 : 280, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.14 : 0.22));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.15 : 0.24));
  } catch {
    // Ignore audio errors on restricted devices
  }
};

const formatTimeBn = (isoStr) => {
  if (!isoStr) return "";
  try {
    return new Date(isoStr).toLocaleTimeString("bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
};

const QrAttendancePanel = ({ date, sessionLabel, onCheckInSuccess }) => {
  const [inputMode, setInputMode] = useState("scanner"); // "scanner" | "camera"
  const [codeInput, setCodeInput] = useState("");
  const [statusMode, setStatusMode] = useState("Present"); // "Present" | "Late"
  const [soundOn, setSoundOn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [recentScans, setRecentScans] = useState([]);
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);

  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const lastCodeRef = useRef({ code: "", time: 0 });
  const busyRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const submitCheckIn = useCallback(
    async (rawCode) => {
      const code = String(rawCode || "").trim();
      if (!code || busyRef.current) return;

      const now = Date.now();
      if (lastCodeRef.current.code === code && now - lastCodeRef.current.time < 3000) {
        return;
      }
      lastCodeRef.current = { code, time: now };

      busyRef.current = true;
      setSubmitting(true);
      try {
        const res = await axiosInstance.post("/v1/attendance/qr-checkin", {
          code,
          date,
          status: statusMode,
          session: sessionLabel || "",
          sendSms: true,
        });

        if (res.data?.success) {
          const { record, alreadyMarked } = res.data;
          if (soundOn) playBeep(true);

          setRecentScans((prev) => [
            {
              key: `${record.type}-${record.id}-${Date.now()}`,
              ...record,
              alreadyMarked,
              ok: true,
            },
            ...prev.slice(0, 29),
          ]);

          if (alreadyMarked) {
            toast(`${record.name} ইতিমধ্যেই ${record.status === "Late" ? "দেরিতে" : "উপস্থিত"} হিসেবে নথিভুক্ত`, {
              icon: "ℹ️",
            });
          } else {
            toast.success(`${record.name} — ${record.status === "Late" ? "দেরিতে" : "উপস্থিত"} নথিভুক্ত হয়েছে!`);
          }
          onCheckInSuccess?.();
        }
      } catch (err) {
        if (soundOn) playBeep(false);
        const message = err?.response?.data?.message || "চেক-ইন ব্যর্থ হয়েছে";
        toast.error(message);
        setRecentScans((prev) => [
          {
            key: `err-${Date.now()}`,
            ok: false,
            code,
            error: message,
            checkedInAt: new Date().toISOString(),
          },
          ...prev.slice(0, 29),
        ]);
      } finally {
        setSubmitting(false);
        busyRef.current = false;
        setCodeInput("");
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [date, statusMode, sessionLabel, soundOn, onCheckInSuccess]
  );

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("এই ব্রাউজারে ক্যামেরা অ্যাক্সেস সমর্থিত নয়। অনুগ্রহ করে USB স্ক্যানার বা ID ইনপুট ব্যবহার করুন।");
      return;
    }

    if (!("BarcodeDetector" in window)) {
      setCameraError(
        "এই ব্রাউজারে সরাসরি ক্যামেরা QR ডিকোডিং সমর্থিত নয় (Google Chrome বা Edge ব্যবহার করুন), অথবা USB QR স্ক্যানার / ID ইনপুট ব্যবহার করুন।"
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const detector = new window.BarcodeDetector({
        formats: ["qr_code", "code_128", "code_39", "ean_13"],
      });

      scanTimerRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2 || busyRef.current) return;
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes?.length > 0 && barcodes[0]?.rawValue) {
            submitCheckIn(barcodes[0].rawValue);
          }
        } catch {
          // Ignore single-frame detection errors
        }
      }, 450);
    } catch (err) {
      stopCamera();
      setCameraError(
        err?.name === "NotAllowedError"
          ? "ক্যামেরা ব্যবহারের অনুমতি দেওয়া হয়নি। ব্রাউজার সেটিংস থেকে ক্যামেরা অনুমতি দিন।"
          : "ক্যামেরা চালু করা যায়নি। অনুগ্রহ করে USB স্ক্যানার বা ম্যানুয়াল কোড ইনপুট ব্যবহার করুন।"
      );
    }
  }, [stopCamera, submitCheckIn]);

  useEffect(() => {
    if (inputMode === "camera") {
      startCamera();
    } else {
      stopCamera();
      setTimeout(() => inputRef.current?.focus(), 80);
    }
    return () => stopCamera();
  }, [inputMode, startCamera, stopCamera]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    submitCheckIn(codeInput);
  };

  const successCount = recentScans.filter((s) => s.ok).length;
  const failCount = recentScans.filter((s) => !s.ok).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Scanner Workspace */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">QR অ্যাটেনডেন্স স্ক্যানার</h2>
              <p className="text-xs font-medium text-slate-400">
                শিক্ষার্থী বা স্টাফ ID কার্ড স্ক্যান করুন • সেশন: {sessionLabel || "সকাল"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              soundOn
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-50 text-slate-500 border-slate-200"
            }`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundOn ? "সাউন্ড চালু" : "সাউন্ড বন্ধ"}
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode + Status Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setInputMode("scanner")}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  inputMode === "scanner"
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                USB স্ক্যানার / ID
              </button>
              <button
                type="button"
                onClick={() => setInputMode("camera")}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  inputMode === "camera"
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                ক্যামেরা স্ক্যান
              </button>
            </div>

            <div className="inline-flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setStatusMode("Present")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  statusMode === "Present"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-white/60"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                উপস্থিত
              </button>
              <button
                type="button"
                onClick={() => setStatusMode("Late")}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  statusMode === "Late"
                    ? "bg-amber-500 text-white shadow-xs"
                    : "text-slate-600 hover:bg-white/60"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                দেরিতে
              </button>
            </div>
          </div>

          {/* Scanner Input or Camera Feed */}
          {inputMode === "scanner" ? (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-[#1C7D5A]/30 bg-emerald-50/40 p-6 sm:p-8 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1C7D5A] text-white flex items-center justify-center shadow-md">
                  <ScanLine className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-800">স্ক্যান করার জন্য প্রস্তুত</h3>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    USB QR/বারকোড স্ক্যানার দিয়ে ID কার্ড স্ক্যান করুন অথবা নিচে স্টুডেন্ট / স্টাফ ID লিখুন
                  </p>
                </div>

                <form onSubmit={handleManualSubmit} className="max-w-lg mx-auto relative">
                  <ScanLine className="w-5 h-5 text-[#1C7D5A] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="উদাহরণ: STD-001 বা EMP-001"
                    className="w-full pl-12 pr-28 py-3.5 rounded-xl bg-white border-2 border-[#1C7D5A]/25 focus:border-[#1C7D5A] outline-none text-sm font-bold text-slate-800 placeholder:text-slate-400 shadow-xs transition-all"
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !codeInput.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold transition-all disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    চেক-ইন
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 py-3 px-4">
                  <p className="text-xl font-black text-emerald-700">{toBnNumber(successCount)}</p>
                  <p className="text-[11px] font-bold text-emerald-600/80">সফল স্ক্যান</p>
                </div>
                <div className="rounded-xl bg-rose-50/70 border border-rose-100 py-3 px-4">
                  <p className="text-xl font-black text-rose-600">{toBnNumber(failCount)}</p>
                  <p className="text-[11px] font-bold text-rose-500/80">অসফল স্ক্যান</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative bg-slate-900 rounded-2xl overflow-hidden aspect-video flex items-center justify-center border border-slate-200">
              <video
                ref={videoRef}
                className={`w-full h-full object-cover ${cameraActive ? "block" : "hidden"}`}
                muted
                playsInline
              />
              {cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-56 h-56 rounded-2xl border-2 border-[#F2B83B] shadow-[0_0_0_999px_rgba(0,0,0,0.4)]" />
                </div>
              )}
              {!cameraActive && !cameraError && (
                <div className="text-center text-white/80 space-y-2 p-6">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#F2B83B]" />
                  <p className="text-xs font-bold">ক্যামেরা চালু হচ্ছে...</p>
                </div>
              )}
              {cameraError && (
                <div className="text-center text-white/90 space-y-3 p-6 max-w-md">
                  <CameraOff className="w-10 h-10 mx-auto text-amber-400" />
                  <p className="text-xs font-semibold leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => setInputMode("scanner")}
                    className="px-4 py-2 rounded-lg bg-[#F2B83B] text-[#123628] text-xs font-extrabold cursor-pointer"
                  >
                    USB স্ক্যানার / ID ইনপুট ব্যবহার করুন
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Live Session Scan Log */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">এই সেশনে স্ক্যানকৃত</h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
              {toBnNumber(successCount)}
            </span>
          </div>
          {recentScans.length > 0 && (
            <button
              type="button"
              onClick={() => setRecentScans([])}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              মুছুন
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto max-h-[460px]">
          {recentScans.length === 0 ? (
            <div className="py-20 px-6 text-center space-y-2">
              <QrCode className="w-10 h-10 text-slate-200 mx-auto" />
              <p className="text-xs font-bold text-slate-400">এখনো কোনো কার্ড স্ক্যান করা হয়নি</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentScans.map((scan) =>
                scan.ok ? (
                  <div key={scan.key} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {scan.photo ? (
                        <img
                          src={scan.photo}
                          alt={scan.name}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(scan.id)}`}>
                          {getStudentInitials(scan.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{scan.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {scan.code} •{" "}
                          {scan.type === "staff"
                            ? scan.designation_name || "স্টাফ"
                            : [scan.class_name, scan.section_name].filter(Boolean).join(" ")}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                          scan.alreadyMarked
                            ? "bg-blue-50 text-blue-700"
                            : scan.status === "Late"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {scan.alreadyMarked ? "পূর্বের নথিভুক্ত" : scan.status === "Late" ? "দেরিতে" : "উপস্থিত"}
                      </span>
                      <p className="text-[10px] font-semibold text-slate-400">{formatTimeBn(scan.checkedInAt)}</p>
                    </div>
                  </div>
                ) : (
                  <div key={scan.key} className="px-5 py-3 flex items-center justify-between gap-3 bg-rose-50/50">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      <p className="text-xs font-bold text-rose-700 truncate">{scan.error}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-rose-400 shrink-0">
                      {formatTimeBn(scan.checkedInAt)}
                    </span>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QrAttendancePanel;
