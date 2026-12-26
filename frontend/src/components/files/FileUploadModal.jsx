import { useRef, useState } from 'react';
import { UploadCloud, X } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import ProgressBar from '../ui/ProgressBar';
import { ACCEPT_FILE_ATTR, SUPPORTED_EXTENSIONS } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';
import { extractErrorMessage, isSupportedFile } from '../../utils/validators';
import { fileService } from '../../services/fileService';
import { useToast } from '../../hooks/useToast';

export default function FileUploadModal({
  open,
  onClose,
  folderId = null,
  maxFileSizeBytes = 26214400,
  remainingBytes = null,
  onUploaded,
}) {
  const { toast } = useToast();
  const inputRef = useRef(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    const accepted = [];
    for (const file of incoming) {
      if (!isSupportedFile(file)) {
        toast.error(`"${file.name}" is not a supported format.`);
        continue;
      }
      if (file.size > maxFileSizeBytes) {
        toast.error(`"${file.name}" exceeds max file size (${formatBytes(maxFileSizeBytes)}).`);
        continue;
      }
      accepted.push(file);
    }
    setSelectedFiles((prev) => [...prev, ...accepted].slice(0, 10));
  };

  const totalSelectedBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const exceedsQuota = remainingBytes !== null && totalSelectedBytes > remainingBytes;

  const handleClose = () => {
    if (uploading) return;
    setSelectedFiles([]);
    setProgress(0);
    onClose();
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || exceedsQuota) return;
    setUploading(true);
    setProgress(0);
    try {
      await fileService.upload(selectedFiles, {
        folderId,
        onProgress: setProgress,
      });
      toast.success(`Uploaded ${selectedFiles.length} file(s) securely.`);
      setSelectedFiles([]);
      setProgress(0);
      onUploaded?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Upload Files"
      description="Files are validated server-side and stored in a private encrypted bucket."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button
            onClick={handleUpload}
            loading={uploading}
            disabled={selectedFiles.length === 0 || exceedsQuota}
          >
            Upload {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
            dragging
              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10'
              : 'border-slate-200 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/30 dark:border-slate-700 dark:bg-slate-800/40'
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Drop files here or click to browse
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Up to 10 files · Max {formatBytes(maxFileSizeBytes)} each
          </p>
          <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-400">
            {SUPPORTED_EXTENSIONS.join(', ')}
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT_FILE_ATTR}
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {selectedFiles.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{selectedFiles.length} file(s) selected</span>
              <span className={exceedsQuota ? 'font-semibold text-rose-600' : ''}>
                Total: {formatBytes(totalSelectedBytes)}
                {remainingBytes !== null ? ` / ${formatBytes(remainingBytes)} free` : ''}
              </span>
            </div>

            <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {selectedFiles.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                      {file.name}
                    </p>
                    <p className="text-slate-400">{formatBytes(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                    disabled={uploading}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {exceedsQuota && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            Selected files exceed your organization’s remaining storage quota. Remove some files or free up space in Trash.
          </p>
        )}

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Uploading securely...</span>
              <span>{progress}%</span>
            </div>
            <ProgressBar value={progress} />
          </div>
        )}
      </div>
    </Modal>
  );
}
