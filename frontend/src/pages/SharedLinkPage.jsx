import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Download, ExternalLink, Lock } from 'lucide-react';
import Logo from '../components/common/Logo';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import FileIcon from '../components/files/FileIcon';
import { shareService } from '../services/shareService';
import { formatBytes, formatDateTime } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function SharedLinkPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    shareService
      .resolvePublicLink(token)
      .then((res) => setData(res))
      .catch((err) => setError(extractErrorMessage(err, 'Share link is invalid or expired.')))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 grid-backdrop dark:bg-slate-950">
      <Link to="/" className="mb-8">
        <Logo size={34} />
      </Link>

      <div className="surface-card w-full max-w-lg p-8">
        {loading ? (
          <LoadingSpinner label="Verifying secure share link..." />
        ) : error ? (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Link unavailable</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <Link to="/" className="mt-6 inline-block">
              <Button variant="secondary">Return to CampusDrive</Button>
            </Link>
          </div>
        ) : (
          <div>
            <div className="mb-5 flex items-center justify-between">
              <Badge tone="brand">
                <Lock className="h-3 w-3" />
                {data.permission === 'download' ? 'View & Download' : 'View Only'}
              </Badge>
              <span className="text-xs text-slate-400">{data.organizationName}</span>
            </div>

            <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <FileIcon extension={data.file.extension} size="lg" />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                  {data.file.name}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {data.file.extension.toUpperCase()} · {formatBytes(data.file.size_bytes)}
                </p>
              </div>
            </div>

            {data.expiresAt && (
              <p className="mt-4 text-xs text-slate-400">
                Link expires on {formatDateTime(data.expiresAt)}.
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <a href={data.url} target="_blank" rel="noreferrer" className="flex-1">
                <Button className="w-full">
                  <ExternalLink className="h-4 w-4" />
                  Open File
                </Button>
              </a>
              {data.permission === 'download' && (
                <a href={data.url} download={data.file.name} className="flex-1">
                  <Button variant="secondary" className="w-full">
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
