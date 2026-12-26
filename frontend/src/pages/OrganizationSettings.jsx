import { useEffect, useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { organizationService } from '../services/organizationService';
import { extractErrorMessage } from '../utils/validators';

export default function OrganizationSettings() {
  const { activeOrganization, refreshProfile } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [allowPublicLinks, setAllowPublicLinks] = useState(true);
  const [expiryHours, setExpiryHours] = useState('72');
  const [maxFileMb, setMaxFileMb] = useState('25');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeOrganization) return;
    setName(activeOrganization.name || '');
    setDescription(activeOrganization.description || '');
    setAllowPublicLinks(Boolean(activeOrganization.allow_public_links));
    setExpiryHours(String(activeOrganization.default_link_expiry_hours || 72));
    setMaxFileMb(String(Math.round(Number(activeOrganization.max_file_size_bytes || 26214400) / (1024 * 1024))));
  }, [activeOrganization]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!activeOrganization) return;
    setSaving(true);
    try {
      await organizationService.update(activeOrganization.id, {
        name: name.trim(),
        description: description.trim() || null,
        allow_public_links: allowPublicLinks,
        default_link_expiry_hours: Number(expiryHours),
        max_file_size_bytes: Number(maxFileMb) * 1024 * 1024,
      });
      await refreshProfile();
      toast.success('Organization settings saved.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Configure tenant identity, upload restrictions, and external sharing policies."
      />

      <Card>
        <form onSubmit={handleSave} className="space-y-5">
          <Input
            label="Organization Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Describe the purpose of this workspace..."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Max Single File Size"
              value={maxFileMb}
              onChange={(e) => setMaxFileMb(e.target.value)}
              options={[
                { value: '5', label: '5 MB' },
                { value: '10', label: '10 MB' },
                { value: '25', label: '25 MB' },
                { value: '50', label: '50 MB' },
              ]}
            />
            <Select
              label="Default Share Link Expiry"
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              options={[
                { value: '1', label: '1 hour' },
                { value: '24', label: '24 hours' },
                { value: '72', label: '3 days' },
                { value: '168', label: '7 days' },
                { value: '720', label: '30 days' },
              ]}
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Allow Expiring Share Links
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                When disabled, files can only be shared internally with organization members.
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowPublicLinks}
              onChange={(e) => setAllowPublicLinks(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
          </label>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
