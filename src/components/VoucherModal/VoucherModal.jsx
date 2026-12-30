import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    X,
    Download,
    Share2,
    Copy,
    Check,
    FileText,
    Banknote,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import AdmissionFormPdfTemplate from '../AdmissionFormPdfTemplate';
import { buildShareableAdmissionUrl } from '../../utils/admissionShare';

const copyTextToClipboard = async (text) => {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
};

const VoucherModal = ({ formData, madrasa, classes = [], sections = [], onClose }) => {
    const navigate = useNavigate();
    const { currentMadrasa } = useAuth();
    const [downloading, setDownloading] = useState(false);
    const [copied, setCopied] = useState(false);
    const [shareUrl, setShareUrl] = useState('');

    const formRef = useRef(null);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    const activeMadrasa = madrasa || currentMadrasa;
    const primaryStudent = formData?.students?.[0] || null;

    const studentFullName = useMemo(() => {
        if (!primaryStudent) return '';
        return `${primaryStudent.firstName || ''} ${primaryStudent.lastName || ''}`.trim();
    }, [primaryStudent]);

    const studentDbId = useMemo(() => {
        if (!primaryStudent) return null;
        if (primaryStudent.id) return primaryStudent.id;
        if (typeof primaryStudent.student_id === 'number') return primaryStudent.student_id;
        return null;
    }, [primaryStudent]);

    const studentCode = primaryStudent?.student_id || primaryStudent?.student_code || '';

    const resolveClassName = useCallback(
        (student) => {
            if (!student) return '';
            if (student.class) return student.class;
            if (typeof student.class_id === 'object' && student.class_id?.name) {
                return student.class_id.name;
            }
            const id =
                typeof student.class_id === 'object'
                    ? student.class_id?._id ?? student.class_id?.id
                    : student.class_id;
            if (id === undefined || id === null || id === '') return '';
            return classes.find((c) => String(c._id ?? c.id) === String(id))?.name || '';
        },
        [classes]
    );

    const resolveSectionName = useCallback(
        (student) => {
            if (!student) return '';
            if (student.section) return student.section;
            if (typeof student.section_id === 'object' && student.section_id?.name) {
                return student.section_id.name;
            }
            const id =
                typeof student.section_id === 'object'
                    ? student.section_id?._id ?? student.section_id?.id
                    : student.section_id;
            if (id === undefined || id === null || id === '') return '';
            return sections.find((s) => String(s._id ?? s.id) === String(id))?.name || '';
        },
        [sections]
    );

    useEffect(() => {
        let active = true;
        buildShareableAdmissionUrl({
            formData,
            madrasa: activeMadrasa,
            resolveClassName,
            resolveSectionName,
        }).then((url) => {
            if (active) setShareUrl(url);
        });
        return () => {
            active = false;
        };
    }, [formData, activeMadrasa, resolveClassName, resolveSectionName]);

    const getShareUrl = useCallback(async () => {
        if (shareUrl) return shareUrl;
        return buildShareableAdmissionUrl({
            formData,
            madrasa: activeMadrasa,
            resolveClassName,
            resolveSectionName,
        });
    }, [shareUrl, formData, activeMadrasa, resolveClassName, resolveSectionName]);

    const handleDownloadPdf = useCallback(async () => {
        const targetNode = formRef.current;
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
                style: { transform: 'none' },
            });

            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: [widthPx, heightPx],
            });
            pdf.addImage(dataUrl, 'PNG', 0, 0, widthPx, heightPx);

            const studentName = primaryStudent?.firstName?.trim();
            const prefix = studentName
                ? studentName.replace(/\s+/g, '_')
                : `Admission_${formData?.academicYear || '2025-2026'}`;
            pdf.save(`${prefix}_Admission_Form.pdf`);
            toast.success('ভর্তি ফর্ম পিডিএফ ডাউনলোড সম্পন্ন হয়েছে');
        } catch (err) {
            console.error('PDF download error:', err);
            toast.error('পিডিএফ ডাউনলোড করা যায়নি');
        } finally {
            setDownloading(false);
        }
    }, [downloading, primaryStudent, formData?.academicYear]);

    const handleCopyLink = useCallback(async () => {
        const url = await getShareUrl();
        if (!url) return;
        try {
            await copyTextToClipboard(url);
            setCopied(true);
            toast.success('ভর্তি ফর্মের লিংক কপি হয়েছে');
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('লিংক কপি করা যায়নি');
        }
    }, [getShareUrl]);

    const handleShare = useCallback(async () => {
        const url = await getShareUrl();
        if (!url) return;
        const className = resolveClassName(primaryStudent);
        const shareTitle = `ভর্তি ফর্ম - ${studentFullName || activeMadrasa?.name || 'শিক্ষার্থী'}`;
        const shareText = [
            activeMadrasa?.name || 'মাদ্রাসা',
            studentFullName ? `শিক্ষার্থী: ${studentFullName}${studentCode ? ` (${studentCode})` : ''}` : null,
            className ? `শ্রেণি: ${className}` : null,
        ]
            .filter(Boolean)
            .join('\n');

        if (navigator.share) {
            try {
                await navigator.share({
                    title: shareTitle,
                    text: shareText,
                    url,
                });
                return;
            } catch (err) {
                if (err?.name === 'AbortError') return;
            }
        }

        await handleCopyLink();
    }, [getShareUrl, resolveClassName, primaryStudent, studentFullName, activeMadrasa?.name, studentCode, handleCopyLink]);

    const handleCollectFee = useCallback(() => {
        const preselectedStudent = primaryStudent
            ? {
                  id: studentDbId,
                  student_id: studentDbId,
                  student_code: studentCode,
                  full_name: studentFullName || 'শিক্ষার্থী',
                  class_name: resolveClassName(primaryStudent),
                  section_name: resolveSectionName(primaryStudent),
                  roll_number: primaryStudent.roll_number || '',
                  guardian_phone: formData?.guardian?.phone || '',
                  photo: primaryStudent.photo || '',
              }
            : null;

        onClose?.({ skipRedirect: true });
        const query = studentDbId ? `&studentId=${studentDbId}` : '';
        navigate(`/admin/accounting/fees?tab=collect${query}`, {
            state: preselectedStudent ? { preselectedStudent } : undefined,
        });
    }, [
        primaryStudent,
        studentDbId,
        studentCode,
        studentFullName,
        resolveClassName,
        resolveSectionName,
        formData?.guardian?.phone,
        onClose,
        navigate,
    ]);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-5xl max-h-[94vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
                {/* Modal Header */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 sticky top-0 bg-white/95 backdrop-blur-md z-20">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#1C7D5A] flex items-center justify-center shadow-sm">
                            <FileText className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-base sm:text-lg font-black text-[#123628] leading-tight">
                                ভর্তি ফর্ম
                            </h2>
                            <p className="text-xs font-semibold text-slate-500">
                                {studentFullName || 'নতুন শিক্ষার্থী'}
                                {studentCode ? ` • ${studentCode}` : ''}
                            </p>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={handleDownloadPdf}
                            disabled={downloading}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#EAB33C] hover:bg-[#c99327] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60"
                        >
                            <Download className="w-4 h-4" />
                            <span>{downloading ? 'ডাউনলোড হচ্ছে...' : 'ডাউনলোড'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-[#123628] text-xs sm:text-sm font-bold rounded-lg border border-slate-200 transition-all cursor-pointer"
                        >
                            {copied ? (
                                <Check className="w-4 h-4 text-[#1C7D5A]" />
                            ) : (
                                <Copy className="w-4 h-4" />
                            )}
                            <span>{copied ? 'কপি হয়েছে' : 'কপি লিংক'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleShare}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#1C7D5A] text-xs sm:text-sm font-bold rounded-lg border border-[#1C7D5A]/25 transition-all cursor-pointer"
                        >
                            <Share2 className="w-4 h-4" />
                            <span>শেয়ার</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleCollectFee}
                            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer"
                        >
                            <Banknote className="w-4 h-4" />
                            <span>ফি আদায়</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => onClose?.()}
                            className="p-2 bg-slate-100 text-slate-500 rounded-lg hover:bg-red-100 hover:text-red-600 transition-all cursor-pointer"
                            title="বন্ধ করুন"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Form Preview Body */}
                <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100 flex justify-center items-start">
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
                </div>
            </div>
        </div>
    );
};

export default VoucherModal;
