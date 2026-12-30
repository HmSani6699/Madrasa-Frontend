const stripDataUri = (val) => (val && !String(val).startsWith('data:') ? val : '');

export const compressPhotoForUrl = (photoUrl, maxWidth = 150, maxHeight = 180, quality = 0.6) =>
    new Promise((resolve) => {
        if (!photoUrl) {
            resolve('');
            return;
        }
        if (!String(photoUrl).startsWith('data:')) {
            resolve(photoUrl);
            return;
        }
        if (photoUrl.length <= 8000) {
            resolve(photoUrl);
            return;
        }
        const img = new Image();
        img.onload = () => {
            try {
                const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
                const w = Math.max(1, Math.round(img.width * ratio));
                const h = Math.max(1, Math.round(img.height * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(photoUrl.length <= 24000 ? photoUrl : '');
                    return;
                }
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            } catch {
                resolve('');
            }
        };
        img.onerror = () => resolve('');
        img.src = photoUrl;
    });

export const encodeShareData = (obj) => {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const decodeShareData = (token) => {
    if (!token) return null;
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 ? '='.repeat(4 - (base64.length % 4)) : '';
    const binary = atob(base64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
};

export const buildShareableAdmissionUrl = async ({
    formData,
    madrasa,
    resolveClassName,
    resolveSectionName,
}) => {
    if (typeof window === 'undefined' || !formData) return '';

    const students = await Promise.all(
        (formData.students || []).map(async (st) => ({
            ...st,
            photo: await compressPhotoForUrl(st.photo),
            class: st.class || (resolveClassName ? resolveClassName(st) : ''),
            section: st.section || (resolveSectionName ? resolveSectionName(st) : ''),
        }))
    );

    const payload = {
        v: 1,
        academicYear: formData.academicYear || '',
        admissionDate: formData.admissionDate || '',
        billingStartMonth: formData.billingStartMonth || '',
        position: formData.position || '',
        guardian: formData.guardian || {},
        students,
        madrasa: madrasa
            ? {
                  name: madrasa.name || '',
                  arabic_name: madrasa.arabic_name || '',
                  address: madrasa.address || '',
                  phone: madrasa.phone || '',
                  email: madrasa.email || '',
                  logo: stripDataUri(madrasa.logo),
                  headerBanner: stripDataUri(madrasa.headerBanner),
              }
            : null,
    };

    const token = encodeShareData(payload);
    return `${window.location.origin}/admission-form?d=${encodeURIComponent(token)}`;
};
