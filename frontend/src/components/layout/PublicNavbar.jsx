import { Link } from 'react-router-dom';
import Logo from '../common/Logo';
import ThemeToggle from '../common/ThemeToggle';
import Button from '../ui/Button';
import { useAuth } from '../../hooks/useAuth';

export default function PublicNavbar() {
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/">
          <Logo size={32} />
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
          <a href="#features" className="transition hover:text-brand-600 dark:hover:text-brand-400">
            Features
          </a>
          <a href="#how-it-works" className="transition hover:text-brand-600 dark:hover:text-brand-400">
            How it Works
          </a>
          <a href="#security" className="transition hover:text-brand-600 dark:hover:text-brand-400">
            Security
          </a>
          <a href="#pricing" className="transition hover:text-brand-600 dark:hover:text-brand-400">
            Pricing
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button size="sm">Open Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden sm:inline-block">
                <Button variant="ghost" size="sm">Sign In</Button>
              </Link>
              <Link to="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
