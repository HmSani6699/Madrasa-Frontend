import { useState } from "react";
import { resolveStudentPhotoUrl } from "../utils/studentPhoto";

const StudentAvatar = ({ src, name, className = "w-9 h-9 rounded-full" }) => {
  const resolvedSrc = resolveStudentPhotoUrl(src);
  const [failedSrc, setFailedSrc] = useState("");

  const initial = (name || "?").trim().charAt(0) || "?";
  const showImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);

  return (
    <div
      className={`${className} bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center font-bold text-xs overflow-hidden shrink-0`}
    >
      {showImage ? (
        <img
          src={resolvedSrc}
          alt={name || "Student"}
          className="w-full h-full object-cover"
          onError={() => setFailedSrc(resolvedSrc)}
        />
      ) : (
        initial
      )}
    </div>
  );
};

export default StudentAvatar;
