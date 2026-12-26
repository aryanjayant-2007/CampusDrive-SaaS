import { Activity } from 'lucide-react';
import Card from '../ui/Card';
import { ACTION_LABELS } from '../../utils/constants';
import { formatRelativeTime, getInitials } from '../../utils/formatters';

export default function ActivityFeed({ activities = [], title = 'Recent Activity' }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
        <Activity className="h-4 w-4 text-slate-400" />
      </div>

      {activities.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">
          No activity recorded yet in this workspace.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {activities.map((item) => {
            const actorName = item.actor?.full_name || item.actor?.email || 'System';
            const verb = ACTION_LABELS[item.action] || item.action;
            return (
              <li key={item.id} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                  {getInitials(actorName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    <span className="font-semibold text-slate-900 dark:text-white">{actorName}</span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">{verb}</span>{' '}
                    {item.entity_name && (
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {item.entity_name}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatRelativeTime(item.created_at)}
                    {item.organization?.name ? ` · ${item.organization.name}` : ''}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
