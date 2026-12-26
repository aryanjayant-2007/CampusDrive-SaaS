import { useCallback, useEffect, useState } from 'react';
import { Building2, FileText, HardDrive, ShieldAlert, Users } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import StatCard from '../components/dashboard/StatCard';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { organizationService } from '../services/organizationService';
import { useToast } from '../hooks/useToast';
import { formatBytes, formatDate } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function SuperAdmin() {
  const { toast } = useToast();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizationService.getPlatformOverview();
      setOverview(res);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const toggleStatus = async (org) => {
    const nextStatus = org.status === 'active' ? 'suspended' : 'active';
    setUpdatingId(org.id);
    try {
      await organizationService.adminUpdateOrganization(org.id, { status: nextStatus });
      toast.success(`"${org.name}" is now ${nextStatus}.`);
      loadOverview();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return <LoadingSpinner label="Loading platform telemetry..." />;

  const m = overview?.metrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Super Admin Console"
        description="Global governance across all CampusDrive tenant organizations."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Organizations"
          value={m.totalOrganizations || 0}
          hint={`${m.suspendedOrganizations || 0} suspended`}
          icon={Building2}
          tone="brand"
        />
        <StatCard
          label="Total Users"
          value={m.totalUsers || 0}
          hint="Registered accounts"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Total Files"
          value={m.totalFiles || 0}
          hint="Active vault objects"
          icon={FileText}
          tone="violet"
        />
        <StatCard
          label="Total Storage"
          value={formatBytes(m.totalStorageUsedBytes || 0)}
          hint={`of ${formatBytes(m.totalStorageLimitBytes || 0)} allocated`}
          icon={HardDrive}
          tone="emerald"
        />
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Tenant Organizations
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Members</th>
                <th className="px-4 py-3">Storage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {(overview?.organizations || []).map((org) => (
                <tr key={org.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{org.name}</p>
                    <p className="text-xs text-slate-400">{org.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="brand">{org.plan.toUpperCase()}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{org.member_count || 0}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatBytes(org.storage_used_bytes)} / {formatBytes(org.storage_limit_bytes)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={org.status === 'active' ? 'success' : 'danger'}>
                      {org.status === 'active' ? 'Active' : 'Suspended'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(org.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant={org.status === 'active' ? 'danger' : 'secondary'}
                      size="sm"
                      loading={updatingId === org.id}
                      onClick={() => toggleStatus(org)}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {org.status === 'active' ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ActivityFeed activities={overview?.recentActivity || []} title="Global Platform Activity" />
    </div>
  );
}
