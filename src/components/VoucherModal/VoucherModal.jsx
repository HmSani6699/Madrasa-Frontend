import { useState, useRef, useMemo, useEffect } from 'react';
import {
    Building2,
    Globe,
    Phone,
    Mail,
    Printer,
    QrCode,
    X,
    Download,
    Receipt,
    FileText,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { usePortalSettings } from '../../context/PortalSettingsContext';
import AdmissionFormPdfTemplate from '../AdmissionFormPdfTemplate';
import fallbackLogo from '../../../public/mlogo.jpg';

const useSafeImageSrc = (url) => {
    const [fetched, setFetched] = useState({ url: null, dataUrl: null });

    useEffect(() => {
        if (!url || url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
            return;
        }
        let active = true;
        fetch(url, { mode: 'cors' })
            .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('Image fetch failed'))))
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
    if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return url;
    return fetched.url === url ? fetched.dataUrl : url;
};

const getPositionLabel = (position) => {
    if (position === 'New') return 'নতুন (New)';
    if (position === 'Old') return 'পুরাতন (Old)';
    if (position === 'Existing') return 'বিদ্যমান';
    return position || 'নতুন';
};

const VoucherModal = ({ formData, madrasa, classes = [], sections = [], onClose }) => {
    const { currentMadrasa } = useAuth();
    const { settings } = usePortalSettings();
    const [activeTab, setActiveTab] = useState('voucher');
    const [downloading, setDownloading] = useState(false);

    const voucherRef = useRef(null);
    const formRef = useRef(null);
    const voucherNo = useMemo(() => Date.now().toString().slice(-6), []);

    const activeMadrasa = madrasa || currentMadrasa;
    const rawLogo =
        activeMadrasa?.logo ||
        (settings?.branding?.logo && settings.branding.logo !== '/portal/school.png'
            ? settings.branding.logo
            : '') ||
        fallbackLogo;

    const safeLogo = useSafeImageSrc(rawLogo) || fallbackLogo;
    const rawHeaderBanner =
        activeMadrasa?.headerBanner ||
        settings?.branding?.headerBanner ||
        '';
    const safeHeaderBanner = useSafeImageSrc(rawHeaderBanner);
    const rawAdminSig =
        activeMadrasa?.adminSignature ||
        settings?.profile?.adminSignature ||
        '';
    const safeAdminSig = useSafeImageSrc(rawAdminSig);

    const branding = {
        name:
            activeMadrasa?.name ||
            settings?.branding?.name ||
            settings?.profile?.institutionName ||
            'মাদ্রাসা ও এতিমখানা',
        arabicName:
            activeMadrasa?.arabic_name ||
            settings?.branding?.arabicName ||
            'الْمَدْرَسَةُ الْإِسْلَامِيَّةُ النَّمُوذَجِيَّةُ',
        address:
            activeMadrasa?.address ||
            settings?.contact?.address ||
            settings?.profile?.address ||
            '',
        phone:
            activeMadrasa?.phone ||
            settings?.contact?.phone ||
            settings?.profile?.phone ||
            '',
        email:
            activeMadrasa?.email ||
            settings?.contact?.email ||
            settings?.profile?.email ||
            '',
        established:
            activeMadrasa?.established ||
            settings?.profile?.established ||
            '',
    };

    const resolveClassName = (student) => {
        if (student?.class) return student.class;
        const id = typeof student?.class_id === 'object' ? student.class_id?._id : student?.class_id;
        return classes.find((c) => c._id === id)?.name || 'N/A';
    };

    const resolveSectionName = (student) => {
        if (student?.section) return student.section;
        const id =
            typeof student?.section_id === 'object' ? student.section_id?._id : student?.section_id;
        return sections.find((s) => s._id === id)?.name || '';
    };

    const handlePrint = () => {
        const targetNode = activeTab === 'voucher' ? voucherRef.current : formRef.current;
        if (!targetNode) return;

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow.document;
        const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
            .map((s) => s.outerHTML)
            .join('');

        const docTitle = activeTab === 'voucher' ? 'Admission Voucher' : 'Admission Form';

        doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <title>${docTitle}</title>
                    ${styles}
                    <style>
                        @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@700&display=swap');
                        @page { size: A4 portrait; margin: 0; }
                        html, body {
                            margin: 0 !important;
                            padding: 0 !important;
                            background: #ffffff !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        .font-arabic { font-family: 'Amiri', serif; }
                        .clip-voucher-badge {
                            clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 85%, 0 100%);
                        }
                        #print-root {
                            width: 794px;
                            margin: 0 auto;
                            background: #ffffff;
                        }
                    </style>
                </head>
                <body>
                    <div id="print-root">
                        ${targetNode.outerHTML}
                    </div>
                </body>
            </html>
        `);
        doc.close();

        const triggerPrint = () => {
            try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            } finally {
                setTimeout(() => {
                    if (document.body.contains(iframe)) {
                        document.body.removeChild(iframe);
                    }
                }, 1000);
            }
        };

        const imgs = Array.from(doc.images || []);
        if (imgs.length === 0) {
            setTimeout(triggerPrint, 350);
            return;
        }

        let printed = false;
        const runOnce = () => {
            if (printed) return;
            printed = true;
            setTimeout(triggerPrint, 250);
        };

        Promise.all(
            imgs.map((img) =>
                img.complete
                    ? Promise.resolve()
                    : new Promise((resolve) => {
                          img.onload = resolve;
                          img.onerror = resolve;
                      })
            )
        ).then(runOnce);

        setTimeout(runOnce, 1500);
    };

    const handleDownloadPdf = async () => {
        const targetNode = activeTab === 'voucher' ? voucherRef.current : formRef.current;
        if (downloading || !targetNode) return;

        setDownloading(true);
        try {
            const widthPx = 794;
            const heightPx = Math.max(1123, targetNode.scrollHeight || 1123);

            const dataUrl = await toPng(targetNode, {
                pixelRatio: 2,
                backgroundColor: '#ffffff',
                width: widthPx,
                height: heightPx,
                style: {
                    transform: 'none',
                },
            });

            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: [widthPx, heightPx],
            });
            pdf.addImage(dataUrl, 'PNG', 0, 0, widthPx, heightPx);

            const studentName = formData?.students?.[0]?.firstName?.trim();
            const prefix = studentName
                ? studentName.replace(/\s+/g, '_')
                : `Admission_${formData?.academicYear || '2025-2026'}`;
            const suffix = activeTab === 'voucher' ? 'Admission_Voucher' : 'Admission_Form';
            pdf.save(`${prefix}_${suffix}.pdf`);
            toast.success(
                activeTab === 'voucher'
                    ? 'ভাউচার পিডিএফ ডাউনলোড সম্পন্ন হয়েছে'
                    : 'ভর্তি ফর্ম পিডিএফ ডাউনলোড সম্পন্ন হয়েছে'
            );
        } catch (err) {
            console.error('PDF download error:', err);
            toast.error('পিডিএফ ডাউনলোড করা যায়নি');
        } finally {
            setDownloading(false);
        }
    };

    const students = formData?.students || [];
    const activeFeeNames = Array.from(
        new Set(students.flatMap((s) => Object.keys(s.fees || {})))
    );

    const feeSubtotals = activeFeeNames.reduce((acc, feeName) => {
        acc[feeName] = students.reduce(
            (sum, s) => sum + (Number(s.fees?.[feeName]) || 0),
            0
        );
        return acc;
    }, {});

    const totalPayable = Object.values(feeSubtotals).reduce((a, b) => a + b, 0);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-5xl max-h-[94vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
                {/* Modal Header */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sticky top-0 bg-white/95 backdrop-blur-md z-20">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#1C7D5A] flex items-center justify-center shadow-sm">
                            {activeTab === 'voucher' ? (
                                <Receipt className="w-5 h-5 text-white" />
                            ) : (
                                <FileText className="w-5 h-5 text-white" />
                            )}
                        </div>
                        <div>
                            <h2 className="text-base sm:text-lg font-black text-[#123628] leading-tight">
                                {activeTab === 'voucher' ? 'ভর্তি ভাউচার (Admission Voucher)' : 'পূর্ণ ভর্তি ফর্ম (Admission Form)'}
                            </h2>
                            <p className="text-xs font-semibold text-slate-500">
                                ভাউচার #{voucherNo} • {formData?.students?.[0]?.firstName || 'শিক্ষার্থী'}
                            </p>
                        </div>
                    </div>

                    {/* Tab Switcher */}
                    <div className="flex items-center gap-1 p-1 rounded-full bg-[#e8f5f0] border border-[#1C7D5A]/20">
                        <button
                            type="button"
                            onClick={() => setActiveTab('voucher')}
                            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                                activeTab === 'voucher'
                                    ? 'bg-[#1C7D5A] text-white shadow-sm'
                                    : 'text-[#123628] hover:bg-white/70'
                            }`}
                        >
                            <Receipt className="w-4 h-4" />
                            <span>ভাউচার</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('form')}
                            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                                activeTab === 'form'
                                    ? 'bg-[#1C7D5A] text-white shadow-sm'
                                    : 'text-[#123628] hover:bg-white/70'
                            }`}
                        >
                            <FileText className="w-4 h-4" />
                            <span>পূর্ণ ফর্ম (স্বাক্ষরের জন্য)</span>
                        </button>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleDownloadPdf}
                            disabled={downloading}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#EAB33C] hover:bg-[#c99327] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                            <Download className="w-4 h-4" />
                            <span>
                                {downloading
                                    ? 'ডাউনলোড হচ্ছে...'
                                    : activeTab === 'voucher'
                                      ? 'ভাউচার ডাউনলোড'
                                      : 'ফর্ম ডাউনলোড'}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer"
                        >
                            <Printer className="w-4 h-4" />
                            <span>{activeTab === 'voucher' ? 'ভাউচার প্রিন্ট' : 'ফর্ম প্রিন্ট'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 bg-slate-100 text-slate-500 rounded-lg hover:bg-red-100 hover:text-red-600 transition-all cursor-pointer"
                            title="বন্ধ করুন"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Preview Body */}
                <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100 flex justify-center items-start">
                    {activeTab === 'voucher' ? (
                        <div
                            ref={voucherRef}
                            id="printable-voucher"
                            style={{ width: '794px', minHeight: '1123px' }}
                            className="bg-[#f8fcfa] relative z-0 flex flex-col shrink-0 shadow-lg border border-[#1C7D5A]/25 overflow-hidden"
                        >
                            {/* Top Brand Accent Bar */}
                            <div
                                className="h-2 w-full shrink-0"
                                style={{
                                    background: 'linear-gradient(90deg, #123628 0%, #1C7D5A 65%, #EAB33C 100%)',
                                }}
                            />

                            {/* Full Page Watermark */}
                            <div className="absolute inset-0 flex items-center justify-center opacity-[0.045] pointer-events-none z-0 overflow-hidden">
                                <img
                                    src={safeLogo}
                                    alt=""
                                    className="w-[42%] max-w-md object-contain grayscale"
                                />
                            </div>

                            <style>
                                {`
                                  @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@700&display=swap');
                                  .font-arabic {
                                    font-family: 'Amiri', serif;
                                  }
                                  .clip-voucher-badge {
                                    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 85%, 0 100%);
                                  }
                                `}
                            </style>

                            <div className="p-8 flex-1 flex flex-col relative z-10">
                                {/* Institutional Header */}
                                <div className="flex justify-between items-center border-b-[3px] border-[#1C7D5A] pb-4 mb-3 relative min-h-[106px]">
                                    {safeHeaderBanner ? (
                                        <div className="flex-1 min-w-0 pr-28 flex items-center justify-center">
                                            <img
                                                src={safeHeaderBanner}
                                                alt={branding.name}
                                                className="max-h-[104px] w-auto max-w-full object-contain mx-auto block"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-5 pr-28">
                                            <div className="w-22 h-22 rounded-xl border-2 border-[#1C7D5A] bg-[#e8f5f0] flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                                                {safeLogo ? (
                                                    <img
                                                        src={safeLogo}
                                                        alt={branding.name}
                                                        className="w-full h-full object-contain"
                                                    />
                                                ) : (
                                                    <Building2 className="w-9 h-9 text-[#1C7D5A]" />
                                                )}
                                            </div>
                                            <div className="pt-1">
                                                {branding.arabicName && (
                                                    <h1
                                                        dir="rtl"
                                                        className="text-[24px] leading-snug font-arabic font-bold text-[#1C7D5A] mb-0.5"
                                                    >
                                                        {branding.arabicName}
                                                    </h1>
                                                )}
                                                <h2 className="text-[22px] font-black text-[#123628] leading-tight mb-0.5">
                                                    {branding.name}
                                                </h2>
                                                {branding.address && (
                                                    <p className="text-[12.5px] font-bold text-slate-600">
                                                        {branding.address}
                                                    </p>
                                                )}
                                                {branding.established && (
                                                    <p className="text-[12px] font-bold text-slate-500">
                                                        স্থাপিত : {branding.established}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div className="absolute right-0 top-[-32px]">
                                        <div className="bg-[#1C7D5A] text-white w-[94px] pt-6 pb-8 flex flex-col items-center justify-center relative clip-voucher-badge shadow-md border-t-4 border-[#EAB33C]">
                                            <div className="border border-[#EAB33C]/70 bg-white/10 p-1.5 mb-1.5 rounded">
                                                <QrCode className="w-8 h-8 text-[#fef8eb]" />
                                            </div>
                                            <span className="text-[10.5px] font-black uppercase text-center leading-tight tracking-wide">
                                                Admission
                                                <br />
                                                Voucher
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Meta Strip */}
                                <div className="flex justify-between items-center bg-[#e8f5f0] border border-[#1C7D5A]/20 rounded-lg px-4 py-2 text-[11.5px] font-bold text-[#123628] mb-6 uppercase tracking-wider">
                                    <span>Voucher No: #{voucherNo}</span>
                                    <span>
                                        Date: {formData?.admissionDate || new Date().toISOString().split('T')[0]}
                                    </span>
                                    <span>Academic Year: {formData?.academicYear || '2025-2026'}</span>
                                </div>

                                {/* Guardian & Academic Summary */}
                                <div className="flex items-stretch justify-between mb-7 px-4 py-4 bg-white rounded-xl border border-[#1C7D5A]/20 shadow-xs">
                                    {/* Guardian Info Card */}
                                    <div className="w-5/12 text-center flex flex-col justify-center">
                                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1C7D5A] mb-1.5">
                                            Guardian Details
                                        </h3>
                                        <p className="text-xl font-black text-[#123628]">
                                            {formData?.guardian?.fatherName || 'অভিভাবক'}
                                        </p>
                                        <p className="text-xs font-bold text-slate-600 mt-0.5">
                                            Father & Lead Guardian
                                            {formData?.guardian?.contact ? ` • ${formData.guardian.contact}` : ''}
                                        </p>
                                        {(formData?.guardian?.presentAddress || formData?.guardian?.address) && (
                                            <p className="text-[11px] font-semibold text-slate-500 mt-1 line-clamp-1">
                                                {formData.guardian.presentAddress || formData.guardian.address}
                                            </p>
                                        )}
                                    </div>

                                    {/* Vertical Separator */}
                                    <div className="flex items-center justify-center w-1/12">
                                        <div className="h-full flex gap-1.5">
                                            <div className="w-1.5 h-full bg-[#1C7D5A] rounded-full" />
                                            <div className="w-[2px] h-full bg-[#EAB33C] rounded-full" />
                                        </div>
                                    </div>

                                    {/* Admission Summary */}
                                    <div className="w-5/12 text-center flex flex-col justify-center">
                                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1C7D5A] mb-2">
                                            Academic Summary
                                        </h3>
                                        <div className="flex justify-center gap-8">
                                            <div>
                                                <p className="text-lg font-black text-[#123628]">
                                                    {formData?.academicYear || '2025-2026'}
                                                </p>
                                                <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                                                    Academic Year
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-lg font-black text-[#123628]">
                                                    {String(students.length).padStart(2, '0')}
                                                </p>
                                                <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                                                    Student(s)
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-[#1C7D5A] mt-1">
                                                    {getPositionLabel(formData?.position)}
                                                </p>
                                                <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                                                    Type
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Students Table */}
                                <div className="mb-6 relative">
                                    <div className="flex items-center justify-between mb-2.5">
                                        <h3 className="text-base font-black text-[#123628]">
                                            Enrolled Students & Fee Breakdown
                                        </h3>
                                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#fef8eb] text-[#c99327] border border-[#EAB33C]/40">
                                            ভর্তি বিবরণী
                                        </span>
                                    </div>

                                    <div className="relative z-10 border border-[#1C7D5A]/30 rounded-lg overflow-hidden bg-white">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-[#1C7D5A] text-white">
                                                    <th className="p-3 text-xs font-bold border-r border-white/20">
                                                        Student Name
                                                    </th>
                                                    <th className="p-3 text-xs font-bold border-r border-white/20 text-center">
                                                        Class & Section
                                                    </th>
                                                    <th className="p-3 text-xs font-bold border-r border-white/20">
                                                        Fee Details
                                                    </th>
                                                    <th className="p-3 text-xs font-bold text-center">
                                                        Subtotal
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#1C7D5A]/20">
                                                {students.map((s, idx) => {
                                                    const studentTotal = Object.values(s.fees || {}).reduce(
                                                        (sum, val) => sum + (Number(val) || 0),
                                                        0
                                                    );
                                                    const className = resolveClassName(s);
                                                    const sectionName = resolveSectionName(s);
                                                    const feeEntries = Object.entries(s.fees || {});

                                                    return (
                                                        <tr key={idx} className="bg-transparent">
                                                            <td className="p-3.5 border-r border-[#1C7D5A]/20 align-top">
                                                                <p className="font-black text-[#123628] text-center text-base">
                                                                    {s.firstName || 'শিক্ষার্থী'}
                                                                </p>
                                                                <p className="text-[10.5px] font-bold text-slate-400 text-center mt-0.5">
                                                                    ID: {s.student_id || voucherNo.slice(-4)}
                                                                </p>
                                                                <div className="flex flex-wrap justify-center gap-1 mt-1.5">
                                                                    {s.boarding?.enrolled && (
                                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A]">
                                                                            বোর্ডিং:{' '}
                                                                            {s.boarding.residential_type === 'Lillah'
                                                                                ? 'লিল্লাহ (ফ্রি)'
                                                                                : s.boarding.residential_type === 'Non-Residential'
                                                                                  ? 'অনাবাসিক মিল'
                                                                                  : 'আবাসিক'}
                                                                        </span>
                                                                    )}
                                                                    {s.transport?.required && (
                                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fef8eb] text-[#c99327]">
                                                                            পরিবহন
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="p-3.5 border-r border-[#1C7D5A]/20 font-bold text-slate-800 align-top text-center text-sm">
                                                                {className}
                                                                {sectionName ? ` (${sectionName})` : ''}
                                                            </td>
                                                            <td className="p-0 border-r border-[#1C7D5A]/20 align-top">
                                                                {feeEntries.length > 0 ? (
                                                                    <div className="flex flex-col divide-y divide-[#1C7D5A]/15">
                                                                        {feeEntries.map(([name, val]) => (
                                                                            <div
                                                                                key={name}
                                                                                className="px-3.5 py-2 flex justify-between text-xs font-bold text-slate-700"
                                                                            >
                                                                                <span>{name}</span>
                                                                                <span className="text-[#123628]">৳ {val || 0}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <div className="px-3.5 py-2.5 text-xs font-semibold text-slate-400">
                                                                        কোনো ফি নির্ধারিত নেই
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="p-3.5 font-black text-[#123628] text-center align-middle text-base">
                                                                ৳ {studentTotal}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Financial Breakdown */}
                                <div className="flex justify-end mb-8">
                                    <div className="w-64 bg-white border border-[#1C7D5A]/25 rounded-lg p-3.5 space-y-1.5 shadow-xs">
                                        <div className="flex justify-between items-center text-xs font-bold text-slate-600">
                                            <span>Sub Total</span>
                                            <span className="font-black text-slate-800">৳ {totalPayable}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs font-bold text-slate-600">
                                            <span>Discount</span>
                                            <span className="font-black text-slate-800">৳ 0</span>
                                        </div>
                                        <div className="flex justify-between items-center text-sm font-black text-[#123628] border-t border-[#1C7D5A]/25 pt-2 mt-1">
                                            <span>Total Amount</span>
                                            <span className="text-[#1C7D5A]">৳ {totalPayable}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Signatures and Paid/Due */}
                                <div className="mt-auto flex justify-between items-end pt-6">
                                    <div className="flex gap-8 items-end">
                                        <div className="text-center w-36">
                                            <div className="h-14" />
                                            <div className="pt-1.5 border-t border-slate-400">
                                                <p className="text-xs font-bold text-[#123628]">অভিভাবকের স্বাক্ষর</p>
                                            </div>
                                        </div>
                                        <div className="text-center w-36">
                                            <div className="h-14 flex items-end justify-center pb-1">
                                                {safeAdminSig ? (
                                                    <img
                                                        src={safeAdminSig}
                                                        alt="Authority Signature"
                                                        className="max-h-12 max-w-full object-contain"
                                                    />
                                                ) : (
                                                    <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 300 100"
                                                        className="h-10 opacity-80"
                                                    >
                                                        <path
                                                            d="M10,80 Q40,10 80,70 T150,60 T220,80 Q250,30 280,60"
                                                            fill="none"
                                                            stroke="#1C7D5A"
                                                            strokeWidth="4"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                        <path
                                                            d="M120,40 Q130,20 140,50"
                                                            fill="none"
                                                            stroke="#1C7D5A"
                                                            strokeWidth="3"
                                                            strokeLinecap="round"
                                                        />
                                                    </svg>
                                                )}
                                            </div>
                                            <div className="pt-1.5 border-t border-slate-400">
                                                <p className="text-xs font-bold text-[#123628]">একাউন্ট্যান্ট</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex h-20 rounded-lg overflow-hidden shadow-sm border border-[#1C7D5A]/20">
                                        <div className="bg-[#1C7D5A] text-white w-32 px-4 py-2 text-center flex flex-col justify-center border-r border-white/20">
                                            <span className="text-xs font-bold uppercase tracking-wider text-[#fef8eb]">
                                                Paid
                                            </span>
                                            <span className="text-2xl font-black mt-0.5">৳ 0</span>
                                        </div>
                                        <div className="bg-[#d32f2f] text-white w-32 px-4 py-2 text-center flex flex-col justify-center">
                                            <span className="text-xs font-bold uppercase tracking-wider">
                                                Due
                                            </span>
                                            <span className="text-2xl font-black mt-0.5">৳ {totalPayable}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Footer Area */}
                            <div className="bg-[#123628] text-white py-3 px-8 flex justify-center items-center gap-8 text-xs font-bold shrink-0 border-t-2 border-[#EAB33C]">
                                {branding.email ? (
                                    <div className="flex items-center gap-2">
                                        <Mail className="w-4 h-4 text-[#EAB33C]" />
                                        <span>{branding.email}</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <Globe className="w-4 h-4 text-[#EAB33C]" />
                                        <span>{branding.name}</span>
                                    </div>
                                )}
                                {branding.phone && (
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-4 h-4 text-[#EAB33C]" />
                                        <span>{branding.phone}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div
                            ref={formRef}
                            id="printable-admission-form"
                            className="shadow-lg shrink-0 bg-white"
                        >
                            <AdmissionFormPdfTemplate
                                formData={formData}
                                madrasa={activeMadrasa}
                                classes={classes}
                                sections={sections}
                            />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VoucherModal;
