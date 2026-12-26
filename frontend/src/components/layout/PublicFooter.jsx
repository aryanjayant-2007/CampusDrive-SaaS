import { Link } from 'react-router-dom';
import Logo from '../common/Logo';

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <Logo size={30} />
            <p className="mt-2.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Enterprise-grade multi-tenant file vault engineered for campuses, departments, and collaborative teams.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-slate-500 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">Features</a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white">Security</a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">Plans</a>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-white">Create Workspace</Link>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-400 dark:border-slate-800/80">
          © {new Date().getFullYear()} CampusDrive. Built with React, Node.js, Express, and Supabase.
        </div>
      </div>
    </footer>
  );
}
