import axiosInstance from "../api/axiosInstance";
import teacherService from "../services/teacherService";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/api\/?$/, "");

export const resolveStudentPhotoUrl = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") return "";
  if (trimmed.startsWith("/") && API_ORIGIN) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return trimmed;
};

/**
 * Ensures each evaluation row has a `photo` URL by falling back to the
 * teacher directory or `/v1/students` endpoint if the evaluation payload
 * omitted student photos.
 */
export const enrichEvaluationStudentsWithPhotos = async (rows, classId) => {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  const normalized = rows.map((r) => ({
    ...r,
    photo: resolveStudentPhotoUrl(r.photo || r.image || r.avatar || ""),
  }));

  const hasMissing = normalized.some((r) => !r.photo);
  if (!hasMissing) return normalized;

  const photoMap = new Map();

  try {
    const dirRes = await teacherService.getDirectoryStudents(
      classId ? { class_id: classId } : {}
    );
    const dirStudents = dirRes?.data?.students || [];
    dirStudents.forEach((s) => {
      const url = resolveStudentPhotoUrl(s.photo || s.image || s.avatar || "");
      if (url && s.id) photoMap.set(String(s.id), url);
    });
  } catch {
    // Fallback handled below
  }

  const stillMissing = normalized.some((r) => !r.photo && !photoMap.has(String(r.student_id)));
  if (stillMissing) {
    try {
      const res = await axiosInstance.get("/v1/students", {
        params: { ...(classId ? { class_id: classId } : {}), limit: 500 },
      });
      const list = res?.data?.data || [];
      list.forEach((s) => {
        const url = resolveStudentPhotoUrl(s.photo || s.image || s.avatar || "");
        const sid = s._id || s.id;
        if (url && sid) photoMap.set(String(sid), url);
      });
    } catch {
      // Ignore fallback error and keep initials
    }
  }

  return normalized.map((r) => ({
    ...r,
    photo: r.photo || photoMap.get(String(r.student_id)) || "",
  }));
};
