import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link,
  Undo,
  Redo,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axiosInstance from '../api/axiosInstance';
import { compressImageFile, resolveHtmlMediaUrls } from '../utils/imageUpload';

const RichTextEditor = ({
  title,
  value,
  onChange,
  setValue,
  placeholder = 'এখানে বিস্তারিত লিখুন...',
  uploadCategory = 'syllabus',
}) => {
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastEmittedRef = useRef('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const emitChange = useCallback(
    (html) => {
      lastEmittedRef.current = html;
      const handler = onChange || setValue;
      if (typeof handler === 'function') {
        handler(html);
      }
    },
    [onChange, setValue]
  );

  // Sync external `value` changes (e.g. opening Add/Edit modal) without resetting cursor while typing
  useEffect(() => {
    const resolved = resolveHtmlMediaUrls(value || '');
    if (editorRef.current && resolved !== lastEmittedRef.current && editorRef.current.innerHTML !== resolved) {
      editorRef.current.innerHTML = resolved;
      lastEmittedRef.current = resolved;
    }
  }, [value]);

  const handleInput = useCallback(() => {
    if (editorRef.current) {
      emitChange(editorRef.current.innerHTML);
    }
  }, [emitChange]);

  const executeCommand = (command, cmdValue = null) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand(command, false, cmdValue);
    handleInput();
  };

  useEffect(() => {
    const handleDblClick = (e) => {
      if (e.target.tagName === 'IMG') {
        const currentWidth = e.target.style.width || (e.target.width ? `${e.target.width}px` : '100%');
        const newWidth = prompt('ইমেজের প্রস্থ লিখুন (যেমন: 50%, 300px):', currentWidth);
        if (newWidth) {
          e.target.style.width = newWidth;
          e.target.style.height = 'auto';
          handleInput();
        }
      }
    };

    const editor = editorRef.current;
    if (editor) {
      editor.addEventListener('dblclick', handleDblClick);
    }
    return () => {
      if (editor) editor.removeEventListener('dblclick', handleDblClick);
    };
  }, [handleInput]);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const compressedDataUrl = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.82,
        maxBytes: 350 * 1024,
      });

      let imageSrc = compressedDataUrl;
      try {
        const res = await axiosInstance.post('/media/v1/upload', {
          image: compressedDataUrl,
          category: uploadCategory,
        });
        if (res.data?.success && res.data?.data?.url) {
          imageSrc = res.data.data.url;
        }
      } catch (uploadErr) {
        toast.error(uploadErr?.response?.data?.message || 'সার্ভারে ছবি আপলোড করা যায়নি');
        return;
      }

      if (editorRef.current) {
        editorRef.current.focus();
      }
      document.execCommand('insertImage', false, imageSrc);
      if (editorRef.current) {
        const images = editorRef.current.getElementsByTagName('img');
        const lastImage = images[images.length - 1];
        if (lastImage) {
          lastImage.title = 'রিসাইজ করতে ডাবল-ক্লিক করুন';
          lastImage.style.maxWidth = '100%';
          lastImage.style.borderRadius = '8px';
        }
        handleInput();
      }
      toast.success('ছবি সার্ভারে আপলোড হয়েছে');
    } catch (err) {
      toast.error(err?.message || 'ছবি প্রসেস করা যায়নি');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const ToolbarButton = ({ icon: Icon, onClick, title: btnTitle, active = false, disabled = false }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={btnTitle}
      className={`p-1.5 rounded hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50 ${
        active ? 'bg-emerald-100 text-emerald-600' : 'text-slate-600'
      }`}
    >
      <Icon className="w-4 h-4" />
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      {title && <label className="text-sm font-bold text-slate-700">{title}</label>}
      <div className="rounded-[8px] border border-slate-200 overflow-hidden bg-white shadow-sm focus-within:ring-1 focus-within:ring-emerald-500 focus-within:border-emerald-500">
        {/* Toolbar */}
        <div className="bg-slate-50 border-b border-slate-200 p-1.5 flex flex-wrap gap-1 items-center">
          <ToolbarButton icon={Bold} onClick={() => executeCommand('bold')} title="Bold" />
          <ToolbarButton icon={Italic} onClick={() => executeCommand('italic')} title="Italic" />
          <ToolbarButton icon={Underline} onClick={() => executeCommand('underline')} title="Underline" />
          <div className="w-[1px] h-4 bg-slate-300 mx-1" />
          <ToolbarButton icon={List} onClick={() => executeCommand('insertUnorderedList')} title="Bullet List" />
          <ToolbarButton icon={ListOrdered} onClick={() => executeCommand('insertOrderedList')} title="Numbered List" />
          <div className="w-[1px] h-4 bg-slate-300 mx-1" />
          <ToolbarButton
            icon={Link}
            onClick={() => {
              const url = prompt('লিংক URL লিখুন:');
              if (url) executeCommand('createLink', url);
            }}
            title="Link"
          />
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageUpload}
            className="hidden"
          />
          <ToolbarButton
            icon={uploadingImage ? Loader2 : ImageIcon}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingImage}
            title={uploadingImage ? 'ছবি আপলোড হচ্ছে...' : 'ছবি যোগ করুন'}
          />
          {uploadingImage && (
            <span className="text-[11px] font-bold text-emerald-700 ml-1">আপলোড হচ্ছে...</span>
          )}
          <div className="flex-1" />
          <ToolbarButton icon={Undo} onClick={() => executeCommand('undo')} title="Undo" />
          <ToolbarButton icon={Redo} onClick={() => executeCommand('redo')} title="Redo" />
        </div>

        {/* Editable Area */}
        <div className="relative">
          <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            data-placeholder={placeholder}
            className="rte-editable p-4 min-h-[170px] max-h-[360px] overflow-y-auto outline-none prose prose-sm max-w-none text-slate-800"
            style={{ wordBreak: 'break-word' }}
          />
        </div>
      </div>
      <style>{`
        .rte-editable:empty:before {
          content: attr(data-placeholder);
          color: #94a3b8;
          pointer-events: none;
        }
        .rte-editable img {
          max-width: 100%;
          border-radius: 8px;
          margin: 8px 0;
        }
      `}</style>
    </div>
  );
};

export default RichTextEditor;
