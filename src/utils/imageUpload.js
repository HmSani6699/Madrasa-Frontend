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

/**
 * Derives the backend origin (e.g. `https://api.madrasasheba.com` or `http://localhost:3001`)
 * from `VITE_MEDIA_URL` or `VITE_API_URL` so relative `/uploads/...` paths load on live.
 */
export const getBackendOrigin = () => {
  const raw =
    import.meta.env.VITE_MEDIA_URL ||
    import.meta.env.VITE_API_URL ||
    "";
  const trimmed = String(raw).trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return trimmed.replace(/\/api$/i, "");
};

/**
 * Resolves a stored media URL (`/uploads/...`) to the live backend origin.
 * Leaves `data:`, `blob:`, and external `http(s)://` URLs intact.
 */
export const resolveMediaUrl = (url) => {
  if (typeof url !== "string") return url;
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  const origin = getBackendOrigin();
  if (trimmed.startsWith("/uploads/")) {
    return origin ? `${origin}${trimmed}` : trimmed;
  }
  if (trimmed.startsWith("uploads/")) {
    return origin ? `${origin}/${trimmed}` : `/${trimmed}`;
  }

  // If a local dev URL accidentally leaked into stored data, rewrite it to the active backend origin
  const localMatch = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.+)$/i.exec(trimmed);
  if (localMatch && origin) {
    return `${origin}${localMatch[1]}`;
  }

  return trimmed;
};

/**
 * Strips the backend origin from `/uploads/...` URLs before sending payloads back to the API,
 * keeping database values portable (`/uploads/...`).
 */
export const stripMediaOrigin = (url) => {
  if (typeof url !== "string") return url;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return url;

  const origin = getBackendOrigin();
  if (origin && trimmed.startsWith(`${origin}/uploads/`)) {
    return trimmed.slice(origin.length);
  }
  return url;
};

const isPlainDataNode = (val) => {
  if (!val || typeof val !== "object") return false;
  if (Array.isArray(val)) return true;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
};

const mapMediaStrings = (data, mapper, depth = 0) => {
  if (depth > 12 || data === null || data === undefined) return data;
  if (typeof data === "string") {
    return data.includes("/uploads/") || data.startsWith("uploads/") ? mapper(data) : data;
  }
  if (!isPlainDataNode(data)) return data;

  if (Array.isArray(data)) {
    let changed = false;
    const next = data.map((item) => {
      const mapped = mapMediaStrings(item, mapper, depth + 1);
      if (mapped !== item) changed = true;
      return mapped;
    });
    return changed ? next : data;
  }

  let changed = false;
  const next = {};
  for (const key of Object.keys(data)) {
    const val = data[key];
    const mapped = mapMediaStrings(val, mapper, depth + 1);
    if (mapped !== val) changed = true;
    next[key] = mapped;
  }
  return changed ? next : data;
};

export const resolveMediaInPayload = (data) => mapMediaStrings(data, resolveMediaUrl);
export const stripMediaInPayload = (data) => mapMediaStrings(data, stripMediaOrigin);

const HTML_IMG_SRC_REGEX = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']*)\2/gi;

/**
 * Resolves `/uploads/...` `<img src="...">` inside HTML strings to the active backend origin
 * so rich-text images load properly on live/VPS deployments.
 */
export const resolveHtmlMediaUrls = (html) => {
  if (typeof html !== "string" || !html) return html || "";
  return html.replace(HTML_IMG_SRC_REGEX, (full, prefix, quote, src) => {
    return `${prefix}${quote}${resolveMediaUrl(src)}${quote}`;
  });
};

/**
 * Strips the backend origin from `<img src="...">` inside HTML strings before saving
 * to the API so MySQL stores portable `/uploads/...` paths.
 */
export const stripHtmlMediaOrigins = (html) => {
  if (typeof html !== "string" || !html) return html || "";
  return html.replace(HTML_IMG_SRC_REGEX, (full, prefix, quote, src) => {
    return `${prefix}${quote}${stripMediaOrigin(src)}${quote}`;
  });
};
