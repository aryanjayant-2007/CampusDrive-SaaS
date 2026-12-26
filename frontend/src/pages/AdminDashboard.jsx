import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HardDrive, Settings, Shield, Trash2, Users } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import ProgressBar from '../components/ui/ProgressBar';
import Badge from '../components/ui/Badge';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import FileIcon from '../components/files/FileIcon';
import { analyticsService } from '../services/analyticsService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { formatBytes } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function AdminDashboard() {
  const { activeOrgId, activeOrganization } = useAuth();
  const { toast } = useToast();
  const [storage, setStorage] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const [storageRes, activityRes] = await Promise.all([
        analyticsService.getStorage(),
        analyticsService.getActivity(30),
      ]);
      setStorage(storageRes);
      setActivities(activityRes || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, toast]);

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadData]);

  if (loading) return <LoadingSpinner label="Loading organization admin panel..." />;

  const warningTone =
    storage?.warningLevel === 'exceeded' || storage?.warningLevel === 'critical'
      ? 'danger'
      : storage?.warningLevel === 'warning'
        ? 'warning'
        : 'success';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Admin Panel"
        description={`Oversight, storage governance, and audit logs for ${activeOrganization?.name || 'your organization'}.`}
        actions={
          <>
            <Link to="/members">
              <Button variant="secondary">
                <Users className="h-4 w-4" />
                Manage Members
              </Button>
            </Link>
            <Link to="/settings">
              <Button>
                <Settings className="h-4 w-4" />
                Org Settings
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <HardDrive className="h-4 w-4 text-brand-600" />
              Storage Consumption
            </h3>
            <Badge tone={warningTone}>{storage?.warningLevel?.toUpperCase() || 'OK'}</Badge>
          </div>
          <ProgressBar value={storage?.usagePercent || 0} height="h-3" />
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Active Files', value: formatBytes(storage?.activeBytes) },
              { label: 'In Trash', value: formatBytes(storage?.trashedBytes) },
              { label: 'Remaining', value: formatBytes(storage?.storageRemainingBytes) },
              { label: 'Quota Limit', value: formatBytes(storage?.storageLimitBytes) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-[11px] font-medium uppercase text-slate-400">{item.label}</p>
                <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <Shield className="h-4 w-4 text-brand-600" />
            Security Posture
          </h3>
          <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex justify-between">
              <span>Tenant Plan</span>
              <Badge tone="brand">{(activeOrganization?.plan || 'free').toUpperCase()}</Badge>
            </li>
            <li className="flex justify-between">
              <span>Public Links</span>
              <Badge tone={activeOrganization?.allow_public_links ? 'success' : 'warning'}>
                {activeOrganization?.allow_public_links ? 'Enabled' : 'Disabled'}
              </Badge>
            </li>
            <li className="flex justify-between">
              <span>Default Expiry</span>
              <span className="font-medium">{activeOrganization?.default_link_expiry_hours || 72}h</span>
            </li>
            <li className="flex justify-between">
              <span>Max File Size</span>
              <span className="font-medium">{formatBytes(activeOrganization?.max_file_size_bytes || 26214400)}</span>
            </li>
          </ul>
          <Link to="/trash" className="mt-5 block">
            <Button variant="secondary" size="sm" className="w-full">
              <Trash2 className="h-3.5 w-3.5" />
              Review Trash Storage
            </Button>
          </Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
            Largest Files
          </h3>
          {(storage?.largestFiles || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No files uploaded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {storage.largestFiles.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileIcon extension={file.extension} size="sm" />
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {file.name}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {formatBytes(file.size_bytes)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <ActivityFeed activities={activities} title="Organization Audit Log" />
      </div>
    </div>
  );
}
