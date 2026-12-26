import { useCallback, useEffect, useState } from 'react';
import { Mail, Trash2, UserPlus } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Card from '../components/ui/Card';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import MemberRow from '../components/members/MemberRow';
import InviteMemberModal from '../components/members/InviteMemberModal';
import { memberService } from '../services/memberService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { isOrgAdmin } from '../utils/roleHelpers';
import { formatDate } from '../utils/formatters';
import { extractErrorMessage } from '../utils/validators';

export default function Members() {
  const { user, activeOrgId, activeOrgRole } = useAuth();
  const { toast } = useToast();
  const canManage = isOrgAdmin(activeOrgRole, user);

  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!activeOrgId) return;
    setLoading(true);
    try {
      const res = await memberService.list();
      setMembers(res.members || []);
      setInvitations(res.invitations || []);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, toast]);

  useEffect(() => {
    loadMembers();
    const handler = () => loadMembers();
    window.addEventListener('campusdrive:org-changed', handler);
    return () => window.removeEventListener('campusdrive:org-changed', handler);
  }, [loadMembers]);

  const handleRoleChange = async (member, newRole) => {
    try {
      await memberService.updateRole(member.id, newRole);
      toast.success('Member role updated.');
      loadMembers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await memberService.remove(removeTarget.id);
      toast.success('Member removed from organization.');
      setRemoveTarget(null);
      loadMembers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  const handleRevokeInvite = async (invite) => {
    try {
      await memberService.revokeInvitation(invite.id);
      toast.success(`Invitation for ${invite.email} revoked.`);
      loadMembers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Members"
        description="Manage collaborators and assign role-based permissions inside your tenant."
        actions={
          canManage && (
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Invite Member
            </Button>
          )
        }
      />

      {loading ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {members.map((member) => (
                    <MemberRow
                      key={member.id}
                      member={member}
                      canManage={canManage}
                      isSelf={member.user_id === user?.id}
                      onRoleChange={handleRoleChange}
                      onRemove={setRemoveTarget}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canManage && invitations.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <Mail className="h-4 w-4 text-brand-600" />
                Pending Invitations ({invitations.length})
              </h3>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {invitations.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{inv.email}</p>
                      <p className="text-xs text-slate-400">
                        Expires {formatDate(inv.expires_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Badge tone="warning">{inv.role === 'org_admin' ? 'Org Admin' : 'Member'}</Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevokeInvite(inv)}
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSuccess={loadMembers}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemove}
        loading={removing}
        danger
        title="Remove Member?"
        message={`Remove ${removeTarget?.profile?.full_name || removeTarget?.profile?.email} from this organization? They will immediately lose access to all organization files.`}
        confirmText="Remove Member"
      />
    </div>
  );
}
