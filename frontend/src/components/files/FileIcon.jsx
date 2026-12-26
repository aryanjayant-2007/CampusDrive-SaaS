import {
  File,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Presentation,
} from 'lucide-react';

const ICON_MAP = {
  pdf: { Icon: FileText, bg: 'bg-rose-50 dark:bg-rose-500/15', color: 'text-rose-600 dark:text-rose-400' },
  doc: { Icon: FileText, bg: 'bg-blue-50 dark:bg-blue-500/15', color: 'text-blue-600 dark:text-blue-400' },
  docx: { Icon: FileText, bg: 'bg-blue-50 dark:bg-blue-500/15', color: 'text-blue-600 dark:text-blue-400' },
  xls: { Icon: FileSpreadsheet, bg: 'bg-emerald-50 dark:bg-emerald-500/15', color: 'text-emerald-600 dark:text-emerald-400' },
  xlsx: { Icon: FileSpreadsheet, bg: 'bg-emerald-50 dark:bg-emerald-500/15', color: 'text-emerald-600 dark:text-emerald-400' },
  ppt: { Icon: Presentation, bg: 'bg-amber-50 dark:bg-amber-500/15', color: 'text-amber-600 dark:text-amber-400' },
  pptx: { Icon: Presentation, bg: 'bg-amber-50 dark:bg-amber-500/15', color: 'text-amber-600 dark:text-amber-400' },
  jpg: { Icon: FileImage, bg: 'bg-cyan-50 dark:bg-cyan-500/15', color: 'text-cyan-600 dark:text-cyan-400' },
  jpeg: { Icon: FileImage, bg: 'bg-cyan-50 dark:bg-cyan-500/15', color: 'text-cyan-600 dark:text-cyan-400' },
  png: { Icon: FileImage, bg: 'bg-cyan-50 dark:bg-cyan-500/15', color: 'text-cyan-600 dark:text-cyan-400' },
  svg: { Icon: FileCode2, bg: 'bg-violet-50 dark:bg-violet-500/15', color: 'text-violet-600 dark:text-violet-400' },
  mp4: { Icon: FileVideo, bg: 'bg-purple-50 dark:bg-purple-500/15', color: 'text-purple-600 dark:text-purple-400' },
  txt: { Icon: FileText, bg: 'bg-slate-100 dark:bg-slate-800', color: 'text-slate-600 dark:text-slate-300' },
  zip: { Icon: FileArchive, bg: 'bg-amber-50 dark:bg-amber-500/15', color: 'text-amber-700 dark:text-amber-400' },
};

export default function FileIcon({ extension = '', size = 'md' }) {
  const key = String(extension || '').toLowerCase().replace(/^\./, '');
  const entry = ICON_MAP[key] || {
    Icon: File,
    bg: 'bg-brand-50 dark:bg-brand-500/15',
    color: 'text-brand-600 dark:text-brand-400',
  };
  const { Icon, bg, color } = entry;
  const dims = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const iconDims = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${dims} ${bg} ${color}`}>
      <Icon className={iconDims} />
    </span>
  );
}
