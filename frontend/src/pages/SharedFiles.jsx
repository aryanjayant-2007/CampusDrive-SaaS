import { useCallback, useEffect, useState } from 'react';
import { Link2, Share2, Trash2, Users } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import FileIcon from '../components/files/FileIcon';
import { shareService } from '../services/shareService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { formatDateTime } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function SharedFiles() {
  const { activeOrgId } = useAuth();
  const { toast } = useToast();
  const [scope, setScope] = useState('all');
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadShares = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const list = await shareService.list({ scope });
      setShares(list || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, scope, toast]);

  useEffect(() => {
    loadShares();
    const handler = () => loadShares();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadShares]);

  const handleRevoke = async (share) => {
    try {
      await shareService.revoke(share.id);
      toast.success('Share access revoked immediately.');
      loadShares();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shared Files"
        description="Track internal member shares and expiring external links. Revoke access at any time."
      />

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All Shares' },
          { key: 'received', label: 'Shared With Me' },
          { key: 'created', label: 'Shared By Me' },
          { key: 'links', label: 'Expiring Links' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setScope(tab.key)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              scope === tab.key
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : shares.length === 0 ? (
        <EmptyState
          icon={Share2}
          title="No active shares found"
          description="Share files from My Files with organization members or generate expiring access links."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-4 py-3">File</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Permission</th>
                  <th className="px-4 py-3">Recipient / Prefix</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {shares.map((share) => (
                  <tr key={share.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <FileIcon extension={share.file?.extension} size="sm" />
                        <span className="max-w-[200px] truncate font-medium text-slate-900 dark:text-white">
                          {share.file?.name || 'File'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={share.is_public_link ? 'blue' : 'neutral'}>
                        {share.is_public_link ? <Link2 className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                        {share.is_public_link ? 'Link' : 'Member'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={share.permission === 'download' ? 'success' : 'brand'}>
                        {share.permission === 'download' ? 'Download' : 'View Only'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {share.is_public_link
                        ? `Token: ${share.token_prefix || '••••'}… (${share.access_count || 0} views)`
                        : share.recipient?.full_name || share.recipient?.email || 'Member'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {share.expires_at ? formatDateTime(share.expires_at) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevoke(share)}
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
