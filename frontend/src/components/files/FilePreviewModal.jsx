import { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import LoadingSpinner from '../common/LoadingSpinner';
import FileIcon from './FileIcon';
import { fileService } from '../../services/fileService';
import { formatBytes } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/validators';

export default function FilePreviewModal({ file, open, onClose, onDownload }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !file) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setUrl('');

    fileService
      .getSignedUrl(file.id, 'preview')
      .then((res) => {
        if (active) setUrl(res.url);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Unable to load preview.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, file]);

  if (!file) return null;

  const ext = String(file.extension || '').toLowerCase();
  const isImage = ['jpg', 'jpeg', 'png'].includes(ext);
  const isPdf = ext === 'pdf';
  const isVideo = ext === 'mp4';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={file.name}
      description={`${ext.toUpperCase()} · ${formatBytes(file.size_bytes)} · Signed private link (expires shortly)`}
      size="xl"
      footer={
        <>
          {url && (
            <a href={url} target="_blank" rel="noreferrer">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-4 w-4" />
                Open in Tab
              </Button>
            </a>
          )}
          <Button size="sm" onClick={() => onDownload?.(file)}>
            <Download className="h-4 w-4" />
            Download
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingSpinner label="Generating short-lived signed preview URL..." />
      ) : error ? (
        <p className="py-10 text-center text-sm text-rose-600 dark:text-rose-400">{error}</p>
      ) : isImage && url ? (
        <div className="flex justify-center rounded-xl bg-slate-100 p-4 dark:bg-slate-800/60">
          <img src={url} alt={file.name} className="max-h-[60vh] rounded-lg object-contain" />
        </div>
      ) : isPdf && url ? (
        <iframe
          src={url}
          title={file.name}
          className="h-[62vh] w-full rounded-xl border border-slate-200 dark:border-slate-800"
        />
      ) : isVideo && url ? (
        <video
          src={url}
          controls
          className="max-h-[60vh] w-full rounded-xl bg-black"
        />
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 px-6 py-14 text-center dark:bg-slate-800/40">
          <FileIcon extension={file.extension} size="lg" />
          <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-200">
            Inline preview is not available for .{ext || 'file'} files
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Download the file securely to inspect it on your device.
          </p>
        </div>
      )}
    </Modal>
  );
}
