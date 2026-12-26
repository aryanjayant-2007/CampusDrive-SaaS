import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import Button from '../components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
        <Compass className="h-7 w-7" />
      </div>
      <h1 className="text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">404</h1>
      <p className="mt-3 max-w-md text-sm text-slate-500 dark:text-slate-400">
        The page or resource you’re looking for doesn’t exist or may have been moved.
      </p>
      <Link to="/" className="mt-7">
        <Button>
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Button>
      </Link>
    </div>
  );
}
