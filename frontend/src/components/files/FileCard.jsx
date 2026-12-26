import {
  Download,
  Eye,
  FolderInput,
  Info,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import FileIcon from './FileIcon';
import { formatBytes, formatDate } from '../../utils/formatters';

export default function FileCard({
  file,
  onPreview,
  onDownload,
  onShare,
  onRename,
  onMove,
  onDetails,
  onDelete,
}) {
  return (
    <div className="surface-card group flex flex-col justify-between p-4 transition duration-150 hover:border-brand-300 hover:shadow-soft dark:hover:border-brand-700/70">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onPreview(file)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <FileIcon extension={file.extension} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
              {file.name}
            </p>
            <p className="mt-0.5 text-xs uppercase text-slate-400">
              {file.extension || 'file'} · {formatBytes(file.size_bytes)}
            </p>
          </div>
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
        <span className="text-[11px] text-slate-400">{formatDate(file.created_at)}</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onPreview(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Preview"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDownload(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Download"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onShare(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800 dark:hover:text-brand-400"
            title="Share"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRename(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Rename"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMove(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="Move to folder"
          >
            <FolderInput className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDetails(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="File details"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(file)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
            title="Move to trash"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
