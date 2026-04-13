import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, Paperclip, FileText, Image, File, Trash2, Download,
  Loader2, AlertCircle, X,
} from 'lucide-react';
import apiClient from '../api/client';
import clsx from 'clsx';

const MAX_SIZE = 20 * 1024 * 1024; // 20 MB

function fileIcon(mimeType = '') {
  if (mimeType.startsWith('image/'))       return <Image  className="w-4 h-4 text-cyan-400" />;
  if (mimeType === 'application/pdf')      return <FileText className="w-4 h-4 text-red-400" />;
  if (mimeType.includes('word') || mimeType.includes('document'))
                                           return <FileText className="w-4 h-4 text-blue-400" />;
  return <File className="w-4 h-4 text-gray-400" />;
}

function formatBytes(bytes) {
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AttachmentPanel({ itemId, attachments = [], onUpdate }) {
  const [uploading, setUploading] = useState({});   // filename -> progress 0-100
  const [errors,    setErrors]    = useState({});   // filename -> error string
  const [confirmDel, setConfirmDel] = useState(null); // filename to delete

  const uploadFile = useCallback(async (file) => {
    if (file.size > MAX_SIZE) {
      setErrors((prev) => ({ ...prev, [file.name]: 'File exceeds 20 MB limit.' }));
      return;
    }
    setUploading((prev) => ({ ...prev, [file.name]: 0 }));
    setErrors((prev) => { const n = { ...prev }; delete n[file.name]; return n; });

    const form = new FormData();
    form.append('file', file);

    try {
      const { data } = await apiClient.post(`/action-items/${itemId}/attachments`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          const pct = Math.round((e.loaded * 100) / (e.total || 1));
          setUploading((prev) => ({ ...prev, [file.name]: pct }));
        },
      });
      onUpdate?.([...attachments, data]);
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Upload failed.';
      setErrors((prev) => ({ ...prev, [file.name]: msg }));
    } finally {
      setUploading((prev) => { const n = { ...prev }; delete n[file.name]; return n; });
    }
  }, [itemId, attachments, onUpdate]);

  const onDrop = useCallback((accepted) => {
    accepted.forEach(uploadFile);
  }, [uploadFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxSize: MAX_SIZE,
    onDropRejected: (rejected) => {
      rejected.forEach(({ file, errors: errs }) => {
        const msg = errs.map((e) => e.message).join(', ');
        setErrors((prev) => ({ ...prev, [file.name]: msg }));
      });
    },
  });

  const handleDelete = async (filename) => {
    try {
      await apiClient.delete(`/action-items/${itemId}/attachments/${filename}`);
      onUpdate?.(attachments.filter((a) => a.filename !== filename));
    } catch {
      // silently ignore; user can retry
    } finally {
      setConfirmDel(null);
    }
  };

  const handleDownload = (att) => {
    const a = document.createElement('a');
    a.href = `/api/action-items/${itemId}/attachments/${att.filename}`;
    a.download = att.original_name;
    a.click();
  };

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center gap-2">
        <Paperclip className="w-4 h-4 text-gray-400" />
        <span className="text-sm font-semibold text-gray-200">Attachments</span>
        {attachments.length > 0 && (
          <span className="badge bg-gray-700/60 text-gray-400 text-[10px]">{attachments.length}</span>
        )}
      </div>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={clsx(
          'border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors',
          isDragActive
            ? 'border-accent-400 bg-accent-500/5'
            : 'border-gray-700 hover:border-gray-600 bg-gray-800/20'
        )}
      >
        <input {...getInputProps()} />
        <Upload className={clsx('w-6 h-6', isDragActive ? 'text-accent-400' : 'text-gray-500')} />
        <p className="text-xs text-gray-400 text-center">
          {isDragActive ? 'Drop files here…' : 'Drop files here or click to browse'}
        </p>
        <p className="text-[10px] text-gray-600">Any file type · max 20 MB per file</p>
      </div>

      {/* Upload progress bars */}
      <AnimatePresence>
        {Object.entries(uploading).map(([name, pct]) => (
          <motion.div
            key={name}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-1"
          >
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span className="truncate max-w-[200px]">{name}</span>
              <span className="flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> {pct}%
              </span>
            </div>
            <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-accent-500 rounded-full"
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.2 }}
              />
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Upload errors */}
      {Object.entries(errors).map(([name, msg]) => (
        <div key={name} className="flex items-start gap-2 text-xs text-red-400 bg-red-500/5 rounded-lg px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-medium">{name}:</span> {msg}
          </div>
          <button onClick={() => setErrors((p) => { const n = { ...p }; delete n[name]; return n; })}>
            <X className="w-3 h-3" />
          </button>
        </div>
      ))}

      {/* File list */}
      {attachments.length === 0 && Object.keys(uploading).length === 0 ? (
        <div className="flex flex-col items-center py-6 text-center text-gray-600">
          <Paperclip className="w-8 h-8 mb-2 opacity-30" />
          <p className="text-xs">No attachments yet. Drop a file to get started.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <AnimatePresence>
            {attachments.map((att) => (
              <motion.div
                key={att.filename}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-800/40 hover:bg-gray-800/70 transition-colors group"
              >
                {fileIcon(att.mime_type)}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-200 truncate">{att.original_name}</p>
                  <p className="text-[10px] text-gray-500">
                    {formatBytes(att.size_bytes)} · {new Date(att.uploaded_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleDownload(att)}
                    className="p-1 text-gray-500 hover:text-accent-400 transition-colors"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirmDel(att.filename)}
                    className="p-1 text-gray-500 hover:text-red-400 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Delete confirmation popover */}
      <AnimatePresence>
        {confirmDel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50"
            onClick={() => setConfirmDel(null)}
          >
            <div className="glass-dark p-5 rounded-xl shadow-2xl w-72" onClick={(e) => e.stopPropagation()}>
              <p className="text-sm font-semibold text-gray-100 mb-1">Delete attachment?</p>
              <p className="text-xs text-gray-400 mb-4">This cannot be undone.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmDel(null)} className="btn-ghost flex-1 text-sm">Cancel</button>
                <button
                  onClick={() => handleDelete(confirmDel)}
                  className="flex-1 bg-red-500/15 hover:bg-red-500/25 text-red-400 text-sm font-medium px-4 py-2 rounded-lg transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
