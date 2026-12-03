const DEFAULT_MAX_DIMENSION = 1400;
const DEFAULT_QUALITY = 0.82;
const DEFAULT_MAX_BYTES = 450 * 1024; // ~450 KB target per image so multi-image JSON stays well under Vercel's 4.5 MB limit

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

/**
 * Estimate raw byte size of a base64 Data URL or string.
 */
export const estimateByteSize = (value) => {
  if (!value) return 0;
  if (typeof value === "string") {
    return new Blob([value]).size;
  }
  return new Blob([JSON.stringify(value)]).size;
};

/**
 * Compress and resize a Data URL image via Canvas, preserving transparency with WebP when available.
 */
export const compressImageDataUrl = async (
  dataUrl,
  {
    maxWidth = DEFAULT_MAX_DIMENSION,
    maxHeight = DEFAULT_MAX_DIMENSION,
    quality = DEFAULT_QUALITY,
    maxBytes = DEFAULT_MAX_BYTES,
    mimeType = "image/webp",
  } = {}
) => {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    return dataUrl;
  }
  // Keep small SVGs untouched
  if (dataUrl.startsWith("data:image/svg+xml") && dataUrl.length < 200 * 1024) {
    return dataUrl;
  }

  const img = await loadImage(dataUrl);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (!width || !height) {
    return dataUrl;
  }

  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return dataUrl;
  }

  ctx.drawImage(img, 0, 0, width, height);

  let output = canvas.toDataURL(mimeType, quality);
  // Some browsers fall back to image/png if image/webp encoding isn't supported
  if (!output.startsWith(`data:${mimeType}`) && mimeType !== "image/jpeg") {
    output = canvas.toDataURL("image/jpeg", quality);
  }

  // Iteratively step down quality if still above target maxBytes
  let currentQuality = quality;
  const targetMime = output.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
  while (output.length > maxBytes * 1.37 && currentQuality > 0.45) {
    currentQuality -= 0.1;
    output = canvas.toDataURL(targetMime, currentQuality);
  }

  // Return smaller of original vs compressed
  return output.length < dataUrl.length ? output : dataUrl;
};

/**
 * Read an image File and compress/resize it into a compact Data URL suitable for JSON API payloads.
 */
export const compressImageFile = async (file, options = {}) => {
  if (!file) return null;
  if (!file.type.startsWith("image/")) {
    throw new Error("অনুগ্রহ করে একটি বৈধ ইমেজ ফাইল নির্বাচন করুন।");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === "image/svg+xml" && file.size <= 200 * 1024) {
    return rawDataUrl;
  }

  return compressImageDataUrl(rawDataUrl, options);
};
