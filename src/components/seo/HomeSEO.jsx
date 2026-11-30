
import { useEffect } from "react";

const HomeSEO = () => {
    useEffect(() => {
        const siteUrl = "https://www.madrasasheba.com/";

        // Canonical URL
        const canonical = document.createElement("link");
        canonical.rel = "canonical";
        canonical.href = siteUrl;
        document.head.appendChild(canonical);

        // Open Graph URL
        const ogUrl = document.createElement("meta");
        ogUrl.setAttribute("property", "og:url");
        ogUrl.content = siteUrl;
        document.head.appendChild(ogUrl);

        // Brand Structured Data
        const schema = {
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "WebSite",
                    "@id": `${siteUrl}#website`,
                    "url": siteUrl,
                    "name": "Madrasa Sheba",
                    "alternateName": [
                        "মাদরাসা সেবা",
                        "মাদ্রাসা সেবা",
                        "madrasasheba"
                    ],
                    "inLanguage": "bn-BD",
                    "publisher": {
                        "@id": `${siteUrl}#organization`
                    }
                },
                {
                    "@type": "Organization",
                    "@id": `${siteUrl}#organization`,
                    "name": "Madrasa Sheba",
                    "alternateName": "মাদরাসা সেবা",
                    "url": siteUrl,
                    "description":
                        "মাদরাসা পরিচালনার আধুনিক ডিজিটাল সফটওয়্যার।",
                    "slogan":
                        "মাদরাসা পরিচালনার সবকিছু, এক প্ল্যাটফর্মে!"
                }
            ]
        };

        const script = document.createElement("script");
        script.type = "application/ld+json";
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);

        return () => {
            canonical.remove();
            ogUrl.remove();
            script.remove();
        };
    }, []);

    return null;
};

export default HomeSEO;
