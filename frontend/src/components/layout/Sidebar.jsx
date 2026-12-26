import { NavLink } from 'react-router-dom';
import {
  Clock,
  FolderOpen,
  HardDrive,
  LayoutDashboard,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Logo from '../common/Logo';
import OrgSwitcher from './OrgSwitcher';
import ProgressBar from '../ui/ProgressBar';
import { useAuth } from '../../hooks/useAuth';
import { formatBytes } from '../../utils/formatters';
import { isOrgAdmin, isSuperAdmin } from '../../utils/roleHelpers';

export default function Sidebar({ open, onClose }) {
  const { user, activeOrganization, activeOrgRole } = useAuth();
  const canAdmin = isOrgAdmin(activeOrgRole, user);
  const superAdmin = isSuperAdmin(user);

  const usedBytes = Number(activeOrganization?.storage_used_bytes || 0);
  const limitBytes = Number(activeOrganization?.storage_limit_bytes || 536870912);
  const pct = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0;

  const mainLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/files', label: 'My Files', icon: FolderOpen },
    { to: '/recent', label: 'Recent', icon: Clock },
    { to: '/shared', label: 'Shared', icon: Share2 },
    { to: '/trash', label: 'Trash', icon: Trash2 },
  ];

  const orgLinks = [
    { to: '/members', label: 'Members', icon: Users },
    ...(canAdmin
      ? [
          { to: '/admin', label: 'Admin Panel', icon: Shield },
          { to: '/settings', label: 'Org Settings', icon: Settings },
        ]
      : []),
    ...(superAdmin
      ? [{ to: '/super-admin', label: 'Super Admin', icon: ShieldCheck }]
      : []),
  ];

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
    }`;

  const content = (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-16 items-center justify-between px-4">
        <NavLink to="/dashboard" onClick={onClose}>
          <Logo size={30} />
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 pb-3">
        <OrgSwitcher onSwitch={onClose} />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {mainLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass} onClick={onClose}>
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Organization
          </p>
          {orgLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass} onClick={onClose}>
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      {activeOrganization && (
        <div className="m-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <HardDrive className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              Storage
            </span>
            <span className="font-medium text-slate-500 dark:text-slate-400">{pct}%</span>
          </div>
          <ProgressBar value={pct} height="h-1.5" />
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {formatBytes(usedBytes)} of {formatBytes(limitBytes)} used
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
          <aside className="relative z-10 w-64 max-w-[82vw] animate-slide-in">{content}</aside>
        </div>
      )}
    </>
  );
}
