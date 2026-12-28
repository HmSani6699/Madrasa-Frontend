import React, { useState, useEffect } from "react";
import { Building2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePortalSettings } from "../context/PortalSettingsContext";

const useSafeImageSrc = (url) => {
  const [fetched, setFetched] = useState({ url: null, dataUrl: null });

  useEffect(() => {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return;
    let active = true;
    fetch(url, { mode: "cors" })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error("Image fetch failed"))))
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active) setFetched({ url, dataUrl: reader.result });
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        if (active) setFetched({ url, dataUrl: null });
      });
    return () => {
      active = false;
    };
  }, [url]);

  if (!url) return null;
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  return fetched.url === url ? fetched.dataUrl : null;
};

const FieldRow = ({ label, value, className = "" }) => (
  <div className={`flex items-end gap-2 ${className}`}>
    <span className="text-[12px] font-bold text-[#123628] whitespace-nowrap shrink-0">
      {label} :
    </span>
    <div className="flex-1 min-h-[22px] border-b border-dotted border-slate-400 px-1.5 pb-0.5 text-[12.5px] font-semibold text-slate-900">
      {value || ""}
    </div>
  </div>
);

const getGenderLabel = (gender) => {
  if (gender === "Male") return "ছাত্র (পুরুষ)";
  if (gender === "Female") return "ছাত্রী (মহিলা)";
  return "";
};

const getPositionLabel = (position) => {
  if (position === "New") return "নতুন শিক্ষার্থী";
  if (position === "Old") return "পুরাতন শিক্ষার্থী";
  if (position === "Existing") return "বিদ্যমান শিক্ষার্থী";
  return "";
};

const getBoardingLabel = (boarding) => {
  if (!boarding?.enrolled) return "অনাবাসিক / প্রযোজ্য নয়";
  if (boarding.residential_type === "Lillah") return "লিল্লাহ বোর্ডিং (ফ্রি)";
  if (boarding.residential_type === "Non-Residential") return "অনাবাসিক (মিল)";
  return "আবাসিক বোর্ডিং";
};

const AdmissionFormPdfTemplate = React.forwardRef(
  ({ formData, madrasa, classes = [], sections = [] }, ref) => {
    const { currentMadrasa } = useAuth();
    const { settings } = usePortalSettings();
    const primaryStudent = formData?.students?.[0] || {};
    const extraStudents = (formData?.students || []).slice(1);
    const guardian = formData?.guardian || {};

    const resolvedMadrasa = {
      name:
        madrasa?.name ||
        settings?.branding?.name ||
        settings?.profile?.institutionName ||
        currentMadrasa?.name ||
        "মাদ্রাসা ও এতিমখানা",
      address:
        madrasa?.address ||
        settings?.contact?.address ||
        settings?.profile?.address ||
        currentMadrasa?.address ||
        "",
      phone:
        madrasa?.phone ||
        settings?.contact?.phone ||
        settings?.profile?.phone ||
        currentMadrasa?.phone ||
        "",
      email:
        madrasa?.email ||
        settings?.contact?.email ||
        settings?.profile?.email ||
        currentMadrasa?.email ||
        "",
      logo:
        madrasa?.logo ||
        (settings?.branding?.logo && settings.branding.logo !== "/portal/school.png"
          ? settings.branding.logo
          : "") ||
        currentMadrasa?.logo ||
        "",
      headerBanner:
        madrasa?.headerBanner ||
        settings?.branding?.headerBanner ||
        currentMadrasa?.headerBanner ||
        "",
    };

    const safeLogo = useSafeImageSrc(resolvedMadrasa.logo);
    const safeHeaderBanner = useSafeImageSrc(resolvedMadrasa.headerBanner);
    const safeStudentPhoto = useSafeImageSrc(primaryStudent.photo);

    const resolveClassName = (classId) => {
      if (!classId) return "";
      if (typeof classId === "object" && classId?.name) return classId.name;
      const id = typeof classId === "object" ? classId?._id ?? classId?.id : classId;
      if (id === undefined || id === null || id === "") return "";
      return classes.find((c) => String(c._id ?? c.id) === String(id))?.name || "";
    };

    const resolveSectionName = (sectionId) => {
      if (!sectionId) return "";
      if (typeof sectionId === "object" && sectionId?.name) return sectionId.name;
      const id = typeof sectionId === "object" ? sectionId?._id ?? sectionId?.id : sectionId;
      if (id === undefined || id === null || id === "") return "";
      return sections.find((s) => String(s._id ?? s.id) === String(id))?.name || "";
    };

    const className = primaryStudent.class || resolveClassName(primaryStudent.class_id);
    const sectionName = primaryStudent.section || resolveSectionName(primaryStudent.section_id);

    const activeFees = Object.entries(primaryStudent.fees || {}).filter(
      ([, amt]) => amt !== undefined && amt !== ""
    );

    return (
      <div
        ref={ref}
        style={{
          width: "794px",
          minHeight: "1123px",
          backgroundColor: "#ffffff",
          fontFamily: "'Baloo Da 2', 'Hind Siliguri', 'Outfit', sans-serif",
          color: "#0f172a",
          boxSizing: "border-box",
        }}
        className="p-8 flex flex-col justify-between relative"
      >
        {/* Top Ornamental Border */}
        <div
          style={{
            border: "2px solid #1C7D5A",
            borderRadius: "10px",
            minHeight: "1059px",
          }}
          className="p-6 flex flex-col justify-between relative bg-white"
        >
          <div>
            {/* Institutional Header */}
            <div className="flex items-center justify-between gap-4 pb-3.5 border-b-2 border-[#1C7D5A]">
              {safeHeaderBanner ? (
                <div className="flex-1 min-w-0 flex flex-col items-center justify-center gap-2">
                  <img
                    src={safeHeaderBanner}
                    alt={resolvedMadrasa.name}
                    className="max-h-[104px] w-auto max-w-full object-contain mx-auto block"
                  />
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#1C7D5A] text-white text-[12px] font-extrabold tracking-wide">
                    <span>ভর্তি ফর্ম</span>
                    <span className="text-[#EAB33C]">•</span>
                    <span>ADMISSION FORM</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div
                    className="w-20 h-20 rounded-xl flex items-center justify-center shrink-0 overflow-hidden"
                    style={{
                      border: "2px solid #1C7D5A",
                      backgroundColor: "#e8f5f0",
                    }}
                  >
                    {safeLogo ? (
                      <img
                        src={safeLogo}
                        alt="Madrasa Logo"
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Building2 className="w-9 h-9 text-[#1C7D5A]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h1 className="text-[22px] font-black text-[#123628] leading-tight">
                      {resolvedMadrasa.name}
                    </h1>
                    {resolvedMadrasa.address && (
                      <p className="text-[12px] font-semibold text-slate-600 mt-0.5">
                        {resolvedMadrasa.address}
                      </p>
                    )}
                    {(resolvedMadrasa.phone || resolvedMadrasa.email) && (
                      <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                        {resolvedMadrasa.phone ? `মোবাইল: ${resolvedMadrasa.phone}` : ""}
                        {resolvedMadrasa.phone && resolvedMadrasa.email ? "  |  " : ""}
                        {resolvedMadrasa.email ? `ইমেইল: ${resolvedMadrasa.email}` : ""}
                      </p>
                    )}
                    <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#1C7D5A] text-white text-[12px] font-extrabold tracking-wide">
                      <span>ভর্তি ফর্ম</span>
                      <span className="text-[#EAB33C]">•</span>
                      <span>ADMISSION FORM</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Passport Photo Box */}
              <div
                className="w-[105px] h-[126px] rounded-lg flex flex-col items-center justify-center shrink-0 overflow-hidden text-center"
                style={{
                  border: "1.5px dashed #1C7D5A",
                  backgroundColor: "#f8fafc",
                }}
              >
                {safeStudentPhoto ? (
                  <img
                    src={safeStudentPhoto}
                    alt="Student"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="px-2">
                    <p className="text-[11px] font-bold text-[#1C7D5A]">
                      শিক্ষার্থীর ছবি
                    </p>
                    <p className="text-[9.5px] text-slate-400 mt-0.5">
                      (পাসপোর্ট সাইজ)
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Meta Strip */}
            <div
              className="grid grid-cols-4 gap-3 my-4 px-3.5 py-2.5 rounded-lg text-[11.5px]"
              style={{
                backgroundColor: "#e8f5f0",
                border: "1px solid #1C7D5A33",
              }}
            >
              <div>
                <span className="font-bold text-[#123628]">ফর্ম / আইডি নং: </span>
                <span className="font-extrabold text-slate-800">
                  {primaryStudent.student_id || ".............."}
                </span>
              </div>
              <div>
                <span className="font-bold text-[#123628]">শিক্ষাবর্ষ: </span>
                <span className="font-extrabold text-slate-800">
                  {formData?.academicYear || ".............."}
                </span>
              </div>
              <div>
                <span className="font-bold text-[#123628]">ভর্তির তারিখ: </span>
                <span className="font-extrabold text-slate-800">
                  {formData?.admissionDate || "..../..../20.."}
                </span>
              </div>
              <div>
                <span className="font-bold text-[#123628]">ধরন: </span>
                <span className="font-extrabold text-slate-800">
                  {getPositionLabel(formData?.position) || "নতুন / পুরাতন"}
                </span>
              </div>
            </div>

            {/* Section 1: Student Info */}
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-3 pb-1 border-b border-[#1C7D5A40]">
                <span className="w-5 h-5 rounded bg-[#1C7D5A] text-white text-[11px] font-black flex items-center justify-center">
                  ১
                </span>
                <h2 className="text-[14px] font-black text-[#123628]">
                  শিক্ষার্থীর ব্যক্তিগত ও শ্রেণি তথ্য
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <FieldRow
                  label="শিক্ষার্থীর পূর্ণ নাম"
                  value={primaryStudent.firstName}
                  className="col-span-2"
                />
                <FieldRow
                  label="লিঙ্গ"
                  value={primaryStudent.firstName ? getGenderLabel(primaryStudent.gender) : ""}
                />
                <FieldRow
                  label="জন্ম তারিখ"
                  value={primaryStudent.dateOfBirth}
                />
                <FieldRow
                  label="রক্তের গ্রুপ"
                  value={primaryStudent.bloodGroup}
                />
                <FieldRow label="ভর্তিকৃত শ্রেণি" value={className} />
                <FieldRow label="শাখা / বিভাগ" value={sectionName} />
                <FieldRow
                  label="বোর্ডিং অবস্থা"
                  value={
                    primaryStudent.boarding || primaryStudent.residentialType
                      ? getBoardingLabel(
                          primaryStudent.boarding || {
                            enrolled: primaryStudent.residentialType !== "Non-Residential",
                            residential_type: primaryStudent.residentialType,
                          }
                        )
                      : ""
                  }
                />
                {(formData?.admissionExamName || formData?.admissionExamResult) && (
                  <>
                    <FieldRow
                      label="ভর্তি পরীক্ষার নাম"
                      value={formData?.admissionExamName}
                    />
                    <FieldRow
                      label="ভর্তি পরীক্ষার ফলাফল"
                      value={formData?.admissionExamResult}
                    />
                  </>
                )}
                {primaryStudent.transport?.required && (
                  <FieldRow
                    label="পরিবহন রুট ও স্টপেজ"
                    value={[
                      primaryStudent.transport?.route,
                      primaryStudent.transport?.stoppage,
                    ]
                      .filter(Boolean)
                      .join(" - ")}
                    className="col-span-2"
                  />
                )}
              </div>

              {extraStudents.length > 0 && (
                <div className="mt-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                  <p className="text-[11px] font-black text-[#123628] mb-1.5">
                    অতিরিক্ত শিক্ষার্থী ({extraStudents.length} জন):
                  </p>
                  <div className="space-y-1">
                    {extraStudents.map((st, idx) => (
                      <div
                        key={idx}
                        className="text-[11px] font-semibold text-slate-700 flex justify-between"
                      >
                        <span>
                          {idx + 2}. {st.firstName || "নাম উল্লেখ নেই"} (
                          {getGenderLabel(st.gender)})
                        </span>
                        <span>
                          শ্রেণি: {resolveClassName(st.class_id) || "—"}
                          {resolveSectionName(st.section_id)
                            ? ` (${resolveSectionName(st.section_id)})`
                            : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Guardian Info */}
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-3 pb-1 border-b border-[#1C7D5A40]">
                <span className="w-5 h-5 rounded bg-[#1C7D5A] text-white text-[11px] font-black flex items-center justify-center">
                  ২
                </span>
                <h2 className="text-[14px] font-black text-[#123628]">
                  অভিভাবকের তথ্য
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <FieldRow label="পিতার নাম" value={guardian.fatherName} />
                <FieldRow label="পিতার পেশা" value={guardian.fatherOccupation} />
                <FieldRow label="মাতার নাম" value={guardian.motherName} />
                <FieldRow label="মাতার পেশা" value={guardian.motherOccupation} />
                <FieldRow label="মোবাইল নম্বর (পিতা)" value={guardian.contact} />
                <FieldRow
                  label="মোবাইল নম্বর (মাতা)"
                  value={guardian.motherContact}
                />
                {guardian.email && (
                  <FieldRow
                    label="ইমেইল"
                    value={guardian.email}
                    className="col-span-2"
                  />
                )}
                <div className="col-span-2 grid grid-cols-3 gap-x-4">
                  <FieldRow
                    label="স্থানীয় অভিভাবক"
                    value={guardian.localGuardianName}
                  />
                  <FieldRow
                    label="মোবাইল নম্বর"
                    value={guardian.localGuardianOccupation}
                  />
                  <FieldRow
                    label="সম্পর্ক"
                    value={guardian.localGuardianRelation}
                  />
                </div>
                <FieldRow
                  label="বর্তমান ঠিকানা"
                  value={guardian.presentAddress || guardian.address}
                  className="col-span-2"
                />
                <FieldRow
                  label="স্থায়ী ঠিকানা"
                  value={guardian.permanentAddress || guardian.address}
                  className="col-span-2"
                />
                <FieldRow
                  label="মন্তব্য / বিশেষ তথ্য"
                  value={primaryStudent.note}
                  className="col-span-2"
                />
              </div>
            </div>

            {/* Section 3: Fee & Office Use / Checklist */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-2.5 pb-1 border-b border-[#1C7D5A40]">
                <span className="w-5 h-5 rounded bg-[#1C7D5A] text-white text-[11px] font-black flex items-center justify-center">
                  ৩
                </span>
                <h2 className="text-[14px] font-black text-[#123628]">
                  ভর্তি ও ফি সংক্রান্ত তথ্য (অফিস কর্তৃক পূরণীয়)
                </h2>
              </div>

              {activeFees.length > 0 ? (
                <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
                  {activeFees.map(([feeName, feeVal]) => (
                    <div
                      key={feeName}
                      className="flex items-center justify-between px-3 py-1.5 rounded border border-slate-200 bg-slate-50"
                    >
                      <span className="font-bold text-slate-700">{feeName}</span>
                      <span className="font-black text-[#123628]">
                        ৳ {feeVal}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-x-5 gap-y-2.5">
                  <FieldRow label="ভর্তি ফি (৳)" value="" />
                  <FieldRow label="মাসিক বেতন (৳)" value="" />
                  <FieldRow label="বোর্ডিং/অন্যান্য (৳)" value="" />
                </div>
              )}
            </div>

            {/* Declaration */}
            <div
              className="p-3 rounded-lg text-[11.5px] leading-relaxed text-slate-700"
              style={{
                backgroundColor: "#fef8eb",
                border: "1px solid #EAB33C66",
              }}
            >
              <span className="font-black text-[#123628]">অঙ্গীকারনামা: </span>
              আমি এই মর্মে অঙ্গীকার করছি যে, উপরোক্ত সকল তথ্য সম্পূর্ণ সত্য ও নির্ভুল। মাদ্রাসার যাবতীয় নিয়ম-কানুন, শৃঙ্খলা এবং কর্তৃপক্ষের সিদ্ধান্ত মেনে চলতে বাধ্য থাকিব।
            </div>
          </div>

          {/* Signatures Footer */}
          <div className="pt-4 mt-4">
            <AdmissionSignaturesFooter madrasa={madrasa} />
          </div>
        </div>
      </div>
    );
  }
);

AdmissionFormPdfTemplate.displayName = "AdmissionFormPdfTemplate";

const AdmissionSignaturesFooter = ({ madrasa }) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const adminSignature =
    madrasa?.adminSignature ||
    settings?.profile?.adminSignature ||
    currentMadrasa?.adminSignature ||
    "";

  return (
    <div className="grid grid-cols-3 gap-8 text-center text-[11.5px] font-bold text-[#123628] items-end">
      <div>
        <div className="h-10" />
        <div className="border-t border-slate-500 pt-1.5">শিক্ষার্থীর স্বাক্ষর</div>
      </div>
      <div>
        <div className="h-10" />
        <div className="border-t border-slate-500 pt-1.5">অভিভাবকের স্বাক্ষর ও তারিখ</div>
      </div>
      <div>
        <div className="h-10 flex items-end justify-center pb-1">
          {adminSignature && (
            <img
              src={adminSignature}
              alt="Muhtamim Signature"
              className="max-h-9 max-w-full object-contain"
            />
          )}
        </div>
        <div className="border-t border-slate-500 pt-1.5">
          ভর্তি কমিটি / মুহতামিমের স্বাক্ষর
        </div>
      </div>
    </div>
  );
};

export default AdmissionFormPdfTemplate;
