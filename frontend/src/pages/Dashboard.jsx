import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  UploadCloud,
  Users,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import StatCard from '../components/dashboard/StatCard';
import StorageUsageChart from '../components/dashboard/StorageUsageChart';
import FileTypeChart from '../components/dashboard/FileTypeChart';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import ProgressBar from '../components/ui/ProgressBar';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import FileIcon from '../components/files/FileIcon';
import FileUploadModal from '../components/files/FileUploadModal';
import CreateFolderModal from '../components/files/CreateFolderModal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { analyticsService } from '../services/analyticsService';
import { folderService } from '../services/folderService';
import { organizationService } from '../services/organizationService';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function Dashboard() {
  const { activeOrgId, activeOrganization, setActiveOrgId, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Quick organization bootstrap state when a brand-new user has zero orgs
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!activeOrgId) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await analyticsService.getDashboard();
      setData(res);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, toast]);

  useEffect(() => {
    loadDashboard();
    const handler = () => loadDashboard();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadDashboard]);

  const handleCreateFolder = async ({ name, color }) => {
    setCreatingFolder(true);
    try {
      await folderService.create({ name, color });
      toast.success(`Folder "${name}" created.`);
      setFolderOpen(false);
      loadDashboard();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleCreateFirstOrg = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) return;
    setCreatingOrg(true);
    try {
      const res = await organizationService.create({ name: orgName.trim() });
      setActiveOrgId(res.organization.id);
      await refreshProfile();
      toast.success(`Workspace "${res.organization.name}" is ready!`);
      setOrgName('');
      setOrgModalOpen(false);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreatingOrg(false);
    }
  };

  if (!activeOrgId) {
    return (
      <>
        <EmptyState
          icon={Building2}
          title="Welcome to CampusDrive"
          description="Create your first isolated organization workspace to begin uploading, organizing, and sharing files securely."
          action={
            <Button onClick={() => setOrgModalOpen(true)}>
              Create Organization
            </Button>
          }
        />
        <Modal
          open={orgModalOpen}
          onClose={() => setOrgModalOpen(false)}
          title="Create Organization Workspace"
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setOrgModalOpen(false)}>Cancel</Button>
              <Button type="submit" form="first-org-form" loading={creatingOrg}>Create</Button>
            </>
          }
        >
          <form id="first-org-form" onSubmit={handleCreateFirstOrg}>
            <Input
              label="Organization Name"
              placeholder="e.g., Apex College CS Dept"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              required
              autoFocus
            />
          </form>
        </Modal>
      </>
    );
  }

  if (loading) {
    return <LoadingSpinner label="Loading organization analytics..." />;
  }

  const summary = data?.summary || {
    totalFiles: 0,
    totalFolders: 0,
    totalMembers: 0,
    storageUsedBytes: 0,
    storageLimitBytes: 536870912,
    storageRemainingBytes: 536870912,
    usagePercent: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${activeOrganization?.name || 'Workspace'} Dashboard`}
        description="Real-time metrics computed from your organization's database records."
        actions={
          <>
            <Button variant="secondary" onClick={() => setFolderOpen(true)}>
              <FolderPlus className="h-4 w-4" />
              New Folder
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <UploadCloud className="h-4 w-4" />
              Upload Files
            </Button>
          </>
        }
      />

      {summary.usagePercent >= 80 && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
            summary.usagePercent >= 95
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-500/10 dark:text-rose-300'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-500/10 dark:text-amber-300'
          }`}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Your organization is using <strong>{summary.usagePercent}%</strong> of its allocated storage quota ({formatBytes(summary.storageUsedBytes)} of {formatBytes(summary.storageLimitBytes)}). Permanently delete items from Trash to free space.
          </p>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Files"
          value={summary.totalFiles}
          hint={`${summary.trashedFiles || 0} in Trash`}
          icon={FileText}
          tone="brand"
        />
        <StatCard
          label="Total Folders"
          value={summary.totalFolders}
          hint="Active directories"
          icon={Folder}
          tone="blue"
        />
        <StatCard
          label="Storage Used"
          value={formatBytes(summary.storageUsedBytes)}
          hint={`${formatBytes(summary.storageRemainingBytes)} remaining`}
          icon={HardDrive}
          tone="emerald"
        />
        <StatCard
          label="Members"
          value={summary.totalMembers}
          hint={`${summary.activeShares || 0} active share links`}
          icon={Users}
          tone="violet"
        />
      </div>

      {/* Quota Progress Strip */}
      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-slate-900 dark:text-white">
            Organization Storage Quota
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatBytes(summary.storageUsedBytes)} used of {formatBytes(summary.storageLimitBytes)} ({summary.usagePercent}%)
          </span>
        </div>
        <ProgressBar value={summary.usagePercent} height="h-2.5" />
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StorageUsageChart data={data?.uploadTrend || []} />
        <FileTypeChart data={data?.fileTypeDistribution || []} />
      </div>

      {/* Recent Uploads & Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Uploads
            </h3>
            <Link to="/files" className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
              View all files
            </Link>
          </div>
          {(data?.recentUploads || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No files uploaded yet. Click &ldquo;Upload Files&rdquo; to get started.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentUploads.map((file) => (
                <li key={file.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileIcon extension={file.extension} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatBytes(file.size_bytes)} · {file.owner?.full_name || 'Member'}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatRelativeTime(file.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <ActivityFeed activities={data?.recentActivities || []} />
      </div>

      <FileUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        maxFileSizeBytes={Number(activeOrganization?.max_file_size_bytes || 26214400)}
        remainingBytes={summary.storageRemainingBytes}
        onUploaded={async () => {
          await refreshProfile();
          loadDashboard();
        }}
      />

      <CreateFolderModal
        open={folderOpen}
        onClose={() => setFolderOpen(false)}
        onCreate={handleCreateFolder}
        loading={creatingFolder}
      />
    </div>
  );
}
