import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { usePortalSettings } from "../context/PortalSettingsContext";

/**
 * Reusable institutional print/PDF header.
 * Renders the madrasa's uploaded `branding.headerBanner` when configured,
 * and falls back cleanly to logo + triple-language name + address/phone.
 */
const PrintLetterhead = ({
  title = "",
  subtitle = "",
  metaItems = [],
  madrasa = null,
  alwaysVisible = false,
  compact = false,
  className = "",
}) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const [failedBannerSrc, setFailedBannerSrc] = useState(null);
  const [failedLogoSrc, setFailedLogoSrc] = useState(null);

  const effectiveMadrasa = madrasa || currentMadrasa || settings?.madrasa || {};
  const branding = settings?.branding || {};
  const contact = settings?.contact || {};
  const profile = settings?.profile || {};

  const headerBanner = branding.headerBanner || effectiveMadrasa?.headerBanner || "";
  const showBanner = Boolean(headerBanner && failedBannerSrc !== headerBanner);

  const madrasaName =
    branding.name || profile.institutionName || effectiveMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা";
  const englishName = branding.englishName || effectiveMadrasa?.englishName || "";
  const arabicName = branding.arabicName || effectiveMadrasa?.arabicName || "";
  const address =
    branding.englishLocation || contact.address || profile.address || effectiveMadrasa?.address || "";
  const phone = contact.phone || profile.phone || effectiveMadrasa?.phone || "";

  const rawLogo = branding.logo || effectiveMadrasa?.logo || "";
  const logoSrc =
    rawLogo && rawLogo !== "/portal/school.png" && failedLogoSrc !== rawLogo ? rawLogo : "";

  const visibilityClass = alwaysVisible ? "block" : "hidden print:block";

  return (
    <div
      className={`${visibilityClass} border-b-2 border-[#1C7D5A] ${
        compact ? "pb-2.5 mb-3" : "pb-3.5 mb-4"
      } text-slate-900 ${className}`}
    >
      {showBanner ? (
        <div className="flex flex-col items-center justify-center mb-1.5">
          <img
            src={headerBanner}
            alt={madrasaName}
            className={`${compact ? "max-h-20" : "max-h-28"} w-auto max-w-full object-contain mx-auto`}
            onError={() => setFailedBannerSrc(headerBanner)}
          />
        </div>
      ) : (
        <div className="flex items-center justify-center gap-4 text-center mb-1.5">
          {logoSrc && (
            <img
              src={logoSrc}
              alt={madrasaName}
              className={`${compact ? "w-12 h-12" : "w-16 h-16"} object-contain shrink-0`}
              onError={() => setFailedLogoSrc(rawLogo)}
            />
          )}
          <div className="space-y-0.5">
            {arabicName && (
              <p className="text-sm font-bold text-[#123628]" dir="rtl">
                {arabicName}
              </p>
            )}
            <h2 className={`${compact ? "text-lg" : "text-xl"} font-extrabold text-[#123628] leading-tight`}>
              {madrasaName}
            </h2>
            {englishName && englishName !== madrasaName && (
              <p className="text-xs font-bold text-slate-700">{englishName}</p>
            )}
            {(address || phone) && (
              <p className="text-[11px] text-slate-600">
                {address}
                {address && phone ? " • " : ""}
                {phone ? `ফোন: ${phone}` : ""}
              </p>
            )}
          </div>
        </div>
      )}

      {(title || subtitle) && (
        <div className="text-center mt-1.5 space-y-1">
          {title && (
            <div>
              <span className="inline-block px-4 py-1 rounded-full bg-[#1C7D5A] text-white text-xs font-bold">
                {title}
              </span>
            </div>
          )}
          {subtitle && <p className="text-[11px] text-slate-600 font-medium">{subtitle}</p>}
        </div>
      )}

      {metaItems.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
          {metaItems.map((item, idx) =>
            typeof item === "string" ? (
              <span key={idx}>{item}</span>
            ) : (
              <span key={idx}>
                {item.label}: <strong className="text-slate-900">{item.value}</strong>
              </span>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default PrintLetterhead;
