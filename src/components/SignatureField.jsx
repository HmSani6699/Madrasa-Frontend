import { useEffect, useRef, useState } from "react";
import { PenTool, Upload, Trash2, RotateCcw, Check, ShieldCheck, X, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

/**
 * Resize an uploaded signature image onto a transparent PNG canvas
 * so signatures stay crisp, transparent, and compact (< 80 KB) for MongoDB & print.
 */
const processSignatureFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("অনুগ্রহ করে একটি বৈধ ইমেজ ফাইল (PNG/JPG/WebP) নির্বাচন করুন।"));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error("স্বাক্ষরের ছবি ৪ মেগাবাইটের কম হতে হবে।"));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ফাইল পড়া সম্ভব হয়নি।"));
    reader.onloadend = () => {
      const rawUrl = reader.result;
      if (file.type === "image/svg+xml" && file.size <= 150 * 1024) {
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("ছবি লোড করতে সমস্যা হয়েছে।"));
      img.onload = () => {
        const maxW = 520;
        const maxH = 180;
        const scale = Math.min(1, maxW / (img.naturalWidth || maxW), maxH / (img.naturalHeight || maxH));
        const w = Math.max(1, Math.round((img.naturalWidth || 300) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 100) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });

const SignatureField = ({
  value = "",
  onChange,
  onSave,
  saving = false,
  label = "ডিজিটাল স্বাক্ষর (Signature)",
  description = "স্বাক্ষরের ছবি আপলোড করুন অথবা সরাসরি ড্রয়িং প্যাডে আঁকুন",
  disabled = false,
  isAdmin = false,
  compact = false,
  className = "",
}) => {
  const [mode, setMode] = useState("preview"); // 'preview' | 'draw'
  const [hasStrokes, setHasStrokes] = useState(false);
  const [inkColor, setInkColor] = useState("#0f172a");
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef(null);

  useEffect(() => {
    if (mode !== "draw" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(320, Math.round(rect.width || 460));
    const height = compact ? 130 : 160;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.4;
    }
  }, [mode, compact]);

  const getPointerPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e) => {
    if (disabled || !canvasRef.current) return;
    e.preventDefault();
    canvasRef.current.setPointerCapture?.(e.pointerId);
    const pos = getPointerPos(e);
    drawingRef.current = true;
    lastPointRef.current = pos;

    const ctx = canvasRef.current.getContext("2d");
    if (ctx) {
      ctx.strokeStyle = inkColor;
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    setHasStrokes(true);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current || !canvasRef.current || !lastPointRef.current) return;
    e.preventDefault();
    const pos = getPointerPos(e);
    const ctx = canvasRef.current.getContext("2d");
    if (ctx) {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
    lastPointRef.current = pos;
  };

  const handlePointerUp = (e) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    canvasRef.current?.releasePointerCapture?.(e.pointerId);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    setHasStrokes(false);
  };

  const applyDrawnSignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes) {
      toast.error("অনুগ্রহ করে প্রথমে স্বাক্ষর আঁকুন");
      return;
    }
    const dataUrl = canvas.toDataURL("image/png");
    onChange?.(dataUrl);
    setMode("preview");
    if (onSave) {
      await onSave(dataUrl);
    } else {
      toast.success("স্বাক্ষর প্রস্তুত হয়েছে — সংরক্ষণ বাটনে ক্লিক করে সেভ করুন");
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await processSignatureFile(file);
      onChange?.(dataUrl);
      setMode("preview");
      if (onSave) {
        await onSave(dataUrl);
      } else {
        toast.success("স্বাক্ষরের ছবি যুক্ত হয়েছে — সংরক্ষণ করতে ভুলবেন না");
      }
    } catch (err) {
      toast.error(err?.message || "স্বাক্ষর আপলোড করতে সমস্যা হয়েছে");
    }
  };

  const handleRemoveSignature = async () => {
    onChange?.("");
    if (onSave) {
      await onSave("");
    }
  };

  return (
    <div
      className={`rounded-2xl border ${
        isAdmin
          ? "border-[#1C7D5A]/30 bg-gradient-to-br from-[#f4faf7] via-white to-[#fefaf0]"
          : "border-slate-200 dark:border-border bg-slate-50/70 dark:bg-background/60"
      } p-4 space-y-3 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-slate-800 dark:text-fg-main flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5 text-[#1C7D5A]" />
              {label}
            </span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#1C7D5A]/15 text-[#123628]">
                <ShieldCheck className="w-3 h-3 text-[#1C7D5A]" />
                অনুমোদন স্বাক্ষর (Required for Documents)
              </span>
            )}
          </div>
          {description && (
            <p className="text-[11px] text-slate-500 dark:text-fg-muted mt-0.5">
              {description}
            </p>
          )}
        </div>

        {!disabled && mode === "preview" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {saving && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-[#1C7D5A]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                সংরক্ষণ হচ্ছে...
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setHasStrokes(false);
                setMode("draw");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#123628] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              <PenTool className="w-3.5 h-3.5" />
              হাতে আঁকুন
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-[#1C7D5A] border border-[#1C7D5A]/30 text-[11px] font-bold transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              ছবি আপলোড
              <input
                type="file"
                accept="image/*"
                disabled={saving}
                className="hidden"
                onChange={(e) => {
                  handleFileUpload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {value && (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemoveSignature}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                মুছুন
              </button>
            )}
          </div>
        )}
      </div>

      {mode === "draw" && !disabled ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-500">
              নিচের সাদা বক্সে মাউস বা আঙুল দিয়ে আপনার স্বাক্ষর আঁকুন
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">কালি:</span>
              {[
                { label: "কালো", color: "#0f172a" },
                { label: "নীল", color: "#1e3a8a" },
                { label: "সবুজ", color: "#123628" },
              ].map((c) => (
                <button
                  key={c.color}
                  type="button"
                  title={c.label}
                  onClick={() => setInkColor(c.color)}
                  className={`w-4 h-4 rounded-full border-2 cursor-pointer transition-transform ${
                    inkColor === c.color ? "border-[#EAB33C] scale-115" : "border-slate-300"
                  }`}
                  style={{ backgroundColor: c.color }}
                />
              ))}
            </div>
          </div>

          <div className="relative rounded-xl border-2 border-dashed border-[#1C7D5A]/40 bg-white overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full block touch-none cursor-crosshair ${
                compact ? "h-[130px]" : "h-[160px]"
              }`}
            />
            <div className="pointer-events-none absolute inset-x-6 bottom-5 border-b border-slate-200" />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200/80 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              রিসেট
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              বাতিল
            </button>
            <button
              type="button"
              onClick={applyDrawnSignature}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              স্বাক্ষর ব্যবহার করুন
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-border bg-white p-3 flex flex-col items-center justify-center min-h-[92px]">
          {value ? (
            <>
              <img
                src={value}
                alt="Saved Signature"
                className="max-h-16 w-auto max-w-full object-contain select-none"
              />
              <div className="w-40 border-t border-slate-300 mt-2 pt-1 text-center text-[10px] font-bold text-slate-400">
                সংরক্ষিত স্বাক্ষর
              </div>
            </>
          ) : (
            <div className="text-center py-2">
              <p className="text-xs font-semibold text-slate-400">
                এখনো কোনো স্বাক্ষর যুক্ত করা হয়নি
              </p>
              {disabled && (
                <p className="text-[10px] text-slate-400 mt-0.5">
                  স্বাক্ষর যুক্ত করতে "তথ্য সম্পাদনা" বাটনে ক্লিক করুন
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SignatureField;
