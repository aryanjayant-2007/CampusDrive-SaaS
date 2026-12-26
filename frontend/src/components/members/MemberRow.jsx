import { Trash2 } from 'lucide-react';
import Badge from '../ui/Badge';
import Select from '../ui/Select';
import Button from '../ui/Button';
import { formatDate, getInitials } from '../../utils/formatters';

export default function MemberRow({ member, canManage, isSelf, onRoleChange, onRemove }) {
  const profile = member.profile || {};
  const displayName = profile.full_name || profile.email || 'Member';

  return (
    <tr className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <td className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600/15 to-brand-600/20 text-xs font-semibold text-brand-700 dark:text-brand-300">
            {getInitials(displayName)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-white">
              {displayName}
              {isSelf && (
                <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>
              )}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {profile.email}
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3.5">
        {canManage && !isSelf ? (
          <div className="max-w-[150px]">
            <Select
              value={member.role}
              onChange={(e) => onRoleChange(member, e.target.value)}
              className="py-1.5 text-xs"
              options={[
                { value: 'org_member', label: 'Member' },
                { value: 'org_admin', label: 'Org Admin' },
              ]}
            />
          </div>
        ) : (
          <Badge tone={member.role === 'org_admin' ? 'brand' : 'neutral'}>
            {member.role === 'org_admin' ? 'Org Admin' : 'Member'}
          </Badge>
        )}
      </td>
      <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
        {formatDate(member.joined_at)}
      </td>
      <td className="px-4 py-3.5 text-right">
        {canManage && !isSelf && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onRemove(member)}
            className="text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
            title="Remove member"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </td>
    </tr>
  );
}
