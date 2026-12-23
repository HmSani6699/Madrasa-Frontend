import { useState, useEffect } from "react";
import { getAvatarTone, getStudentInitials } from "../utils/admissionHelpers";

/**
 * Crisp circular student avatar with automatic photo display
 * and graceful fallback to initials + themed palette on missing/broken image.
 */
const StudentAvatar = ({ photo, name = "", seed = 0, sizeClass = "w-9 h-9", textClass = "text-xs" }) => {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [photo]);

  const toneClass = getAvatarTone(seed);

  if (photo && !broken) {
    return (
      <img
        src={photo}
        alt={name || "Student"}
        loading="lazy"
        onError={() => setBroken(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-extrabold shrink-0 ${textClass} ${toneClass}`}
      aria-label={name || "Student"}
    >
      {getStudentInitials(name)}
    </div>
  );
};

export default StudentAvatar;
