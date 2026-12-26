import { useState } from 'react';
import { Copy, Check, Mail } from 'lucide-react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import { memberService } from '../../services/memberService';
import { useToast } from '../../hooks/useToast';
import { extractErrorMessage, isValidEmail } from '../../utils/validators';

export default function InviteMemberModal({ open, onClose, onSuccess }) {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('org_member');
  const [submitting, setSubmitting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const handleClose = () => {
    setEmail('');
    setRole('org_member');
    setInviteUrl('');
    setCopied(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await memberService.invite({ email: email.trim(), role });
      if (res.status === 'added') {
        toast.success(`${email} was added to your organization.`);
        onSuccess?.();
        handleClose();
      } else {
        toast.success(`Invitation created for ${email}.`);
        setInviteUrl(res.inviteUrl || '');
        onSuccess?.();
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Invite Organization Member"
      description="Existing users are added immediately. New users receive a secure invite link."
      size="sm"
      footer={
        inviteUrl ? (
          <Button onClick={handleClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" form="invite-member-form" loading={submitting}>
              Send Invite
            </Button>
          </>
        )
      }
    >
      {inviteUrl ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Share this invitation link with <strong className="text-slate-900 dark:text-white">{email}</strong>. It expires in 7 days and automatically assigns them to your workspace upon signup.
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 bg-transparent text-xs text-slate-700 focus:outline-none dark:text-slate-200"
            />
            <Button size="sm" variant="secondary" onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      ) : (
        <form id="invite-member-form" onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            icon={Mail}
            placeholder="colleague@campus.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          <Select
            label="Organization Role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: 'org_member', label: 'Member — Upload, organize, and share files' },
              { value: 'org_admin', label: 'Org Admin — Manage members, files & settings' },
            ]}
          />
        </form>
      )}
    </Modal>
  );
}
