import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FileIcon from './FileIcon';
import { formatBytes, formatDateTime } from '../../utils/formatters';

export default function FileDetailsModal({ file, open, onClose }) {
  if (!file) return null;

  const rows = [
    { label: 'File Name', value: file.name },
    { label: 'Original Upload Name', value: file.original_name || file.name },
    { label: 'Extension', value: `.${String(file.extension || '').toUpperCase()}` },
    { label: 'MIME Type', value: file.mime_type },
    { label: 'Category', value: file.file_category },
    { label: 'Size', value: `${formatBytes(file.size_bytes)} (${Number(file.size_bytes || 0).toLocaleString()} bytes)` },
    { label: 'Folder', value: file.folder?.name || 'Root' },
    { label: 'Owner', value: file.owner?.full_name || file.owner?.email || 'Member' },
    { label: 'Uploaded', value: formatDateTime(file.created_at) },
    { label: 'Last Updated', value: formatDateTime(file.updated_at) },
    ...(file.checksum_sha256 ? [{ label: 'SHA-256 Checksum', value: file.checksum_sha256 }] : []),
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="File Details"
      size="md"
      footer={<Button onClick={onClose}>Close</Button>}
    >
      <div className="mb-5 flex items-center gap-3.5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
        <FileIcon extension={file.extension} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900 dark:text-white">{file.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored securely inside your tenant’s private vault
          </p>
        </div>
      </div>

      <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
            <dt className="shrink-0 text-xs font-medium uppercase tracking-wide text-slate-400">
              {row.label}
            </dt>
            <dd className="break-all text-right text-xs font-medium text-slate-800 dark:text-slate-200">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
