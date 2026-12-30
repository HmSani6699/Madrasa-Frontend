import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, FileText, AlertCircle, Home } from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { toast } from 'react-hot-toast';
import AdmissionFormPdfTemplate from '../../components/AdmissionFormPdfTemplate';
import { decodeShareData } from '../../utils/admissionShare';

const PublicAdmissionForm = () => {
    const [searchParams] = useSearchParams();
    const [downloading, setDownloading] = useState(false);
    const formRef = useRef(null);

    const decoded = useMemo(() => {
        const token = searchParams.get('d');
        if (!token) return null;
        try {
            const data = decodeShareData(token);
            if (!data || !Array.isArray(data.students)) return null;
            return data;
        } catch {
            return null;
        }
    }, [searchParams]);

    const primaryStudent = decoded?.students?.[0] || null;
    const studentName = primaryStudent
        ? `${primaryStudent.firstName || ''} ${primaryStudent.lastName || ''}`.trim()
        : '';

    const handleDownloadPdf = async () => {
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

            const prefix = primaryStudent?.firstName?.trim()
                ? primaryStudent.firstName.trim().replace(/\s+/g, '_')
                : `Admission_${decoded?.academicYear || '2025-2026'}`;
            pdf.save(`${prefix}_Admission_Form.pdf`);
            toast.success('ভর্তি ফর্ম পিডিএফ ডাউনলোড সম্পন্ন হয়েছে');
        } catch (err) {
            console.error('PDF download error:', err);
            toast.error('পিডিএফ ডাউনলোড করা যায়নি');
        } finally {
            setDownloading(false);
        }
    };

    if (!decoded) {
        return (
            <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 p-8 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                        <AlertCircle className="w-7 h-7" />
                    </div>
                    <h1 className="text-lg font-black text-[#123628]">ভর্তি ফর্ম পাওয়া যায়নি</h1>
                    <p className="text-sm text-slate-600">
                        শেয়ার করা লিংকটি অসম্পূর্ণ বা সঠিক নয়। অনুগ্রহ করে প্রতিষ্ঠান থেকে পুনরায় সঠিক লিংক সংগ্রহ করুন।
                    </p>
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1C7D5A] text-white text-sm font-bold hover:bg-[#123628] transition-colors"
                    >
                        <Home className="w-4 h-4" />
                        <span>হোম পেজে যান</span>
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3.5">
                <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#1C7D5A] flex items-center justify-center shadow-sm">
                            <FileText className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-base sm:text-lg font-black text-[#123628] leading-tight">
                                {decoded.madrasa?.name || 'ভর্তি ফর্ম'}
                            </h1>
                            <p className="text-xs font-semibold text-slate-500">
                                {studentName || 'শিক্ষার্থীর ভর্তি ফর্ম'}
                                {primaryStudent?.student_id ? ` • ${primaryStudent.student_id}` : ''}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={downloading}
                        className="flex items-center gap-1.5 px-4 py-2 bg-[#EAB33C] hover:bg-[#c99327] text-white text-xs sm:text-sm font-bold rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60"
                    >
                        <Download className="w-4 h-4" />
                        <span>{downloading ? 'ডাউনলোড হচ্ছে...' : 'ডাউনলোড'}</span>
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center items-start">
                <div ref={formRef} className="shadow-lg shrink-0 bg-white">
                    <AdmissionFormPdfTemplate
                        formData={decoded}
                        madrasa={decoded.madrasa}
                    />
                </div>
            </main>
        </div>
    );
};

export default PublicAdmissionForm;
