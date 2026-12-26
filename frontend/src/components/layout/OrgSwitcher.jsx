import { useState } from 'react';
import { Building2, Check, ChevronDown, Plus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { organizationService } from '../../services/organizationService';
import { formatRoleLabel } from '../../utils/roleHelpers';
import { extractErrorMessage } from '../../utils/validators';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function OrgSwitcher({ onSwitch }) {
  const { organizations, activeOrgId, activeOrganization, setActiveOrgId, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const handleSelect = (orgId) => {
    setActiveOrgId(orgId);
    setOpen(false);
    onSwitch?.(orgId);
    window.dispatchEvent(new CustomEvent('campusdrive:org-changed', { detail: { orgId } }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await organizationService.create({ name: name.trim(), description: description.trim() || undefined });
      setActiveOrgId(res.organization.id);
      await refreshProfile();
      toast.success(`Organization "${res.organization.name}" created.`);
      setName('');
      setDescription('');
      setCreateOpen(false);
      setOpen(false);
      window.dispatchEvent(new CustomEvent('campusdrive:org-changed', { detail: { orgId: res.organization.id } }));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-left transition hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-slate-700"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300">
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {activeOrganization?.name || 'No organization'}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {activeOrganization?.plan ? `${activeOrganization.plan.toUpperCase()} workspace` : 'Create or join'}
              </p>
            </div>
          </div>
          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
            <div className="absolute left-0 right-0 z-30 mt-2 animate-fade-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Workspaces
              </p>
              <div className="max-h-56 space-y-0.5 overflow-y-auto">
                {organizations.map((item) => {
                  const selected = item.organizationId === activeOrgId;
                  return (
                    <button
                      key={item.organizationId}
                      type="button"
                      onClick={() => handleSelect(item.organizationId)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        selected
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{item.organization.name}</p>
                        <p className="truncate text-[10px] opacity-75">{formatRoleLabel(item.role)}</p>
                      </div>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setCreateOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-brand-600 transition hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Organization
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Organization"
        description="Launch an isolated CampusDrive tenant workspace with dedicated storage and members."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-org-form" loading={creating}>
              Create Workspace
            </Button>
          </>
        }
      >
        <form id="create-org-form" onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Organization Name"
            placeholder="e.g., CS Department Vault"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Briefly describe what this team stores..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
