import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Users } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Select from '../ui/Select';
import { memberService } from '../../services/memberService';
import { shareService } from '../../services/shareService';
import { useToast } from '../../hooks/useToast';
import { extractErrorMessage } from '../../utils/validators';

export default function ShareFileModal({ file, open, onClose, onShared }) {
  const { toast } = useToast();
  const [mode, setMode] = useState('member');
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState('');
  const [permission, setPermission] = useState('view');
  const [expiresHours, setExpiresHours] = useState('72');
  const [submitting, setSubmitting] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShareUrl('');
    setCopied(false);
    memberService
      .list()
      .then((res) => {
        const list = res.members || [];
        setMembers(list);
        if (list.length > 0) setMemberId(list[0].user_id);
      })
      .catch(() => {});
  }, [open]);

  if (!file) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        file_id: file.id,
        permission,
        is_public_link: mode === 'link',
        expires_in_hours: expiresHours === 'never' ? null : Number(expiresHours),
        ...(mode === 'member' ? { shared_with_user_id: memberId } : {}),
      };
      const res = await shareService.create(payload);
      if (mode === 'link' && res.shareUrl) {
        setShareUrl(res.shareUrl);
        toast.success('Expiring share link generated.');
      } else {
        toast.success('File shared with organization member.');
        onShared?.();
        onClose();
      }
      onShared?.();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share "${file.name}"`}
      description="Control access permissions and expiration without exposing raw storage URLs."
      size="md"
      footer={
        shareUrl ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="share-file-form"
              loading={submitting}
              disabled={mode === 'member' && !memberId}
            >
              {mode === 'link' ? 'Generate Link' : 'Share File'}
            </Button>
          </>
        )
      }
    >
      {shareUrl ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Copy this secure link now — for security, the raw token is stored hashed and will not be displayed again.
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 bg-transparent text-xs text-slate-800 focus:outline-none dark:text-slate-100"
            />
            <Button size="sm" variant="secondary" onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      ) : (
        <form id="share-file-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('member')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'member'
                  ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-900 dark:text-brand-400'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Org Member
            </button>
            <button
              type="button"
              onClick={() => setMode('link')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'link'
                  ? 'bg-white text-brand-600 shadow-sm dark:bg-slate-900 dark:text-brand-400'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Expiring Link
            </button>
          </div>

          {mode === 'member' && (
            <Select
              label="Organization Member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
            >
              {members.length === 0 ? (
                <option value="">No members found</option>
              ) : (
                members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.profile?.full_name || m.profile?.email} ({m.profile?.email})
                  </option>
                ))
              )}
            </Select>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Permission"
              value={permission}
              onChange={(e) => setPermission(e.target.value)}
              options={[
                { value: 'view', label: 'View only' },
                { value: 'download', label: 'Allow download' },
              ]}
            />
            <Select
              label="Expiration"
              value={expiresHours}
              onChange={(e) => setExpiresHours(e.target.value)}
              options={[
                { value: '1', label: '1 hour' },
                { value: '24', label: '24 hours' },
                { value: '72', label: '3 days' },
                { value: '168', label: '7 days' },
                { value: '720', label: '30 days' },
                ...(mode === 'member' ? [{ value: 'never', label: 'No expiration' }] : []),
              ]}
            />
          </div>
        </form>
      )}
    </Modal>
  );
}
