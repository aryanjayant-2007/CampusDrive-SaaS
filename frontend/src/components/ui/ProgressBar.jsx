export default function ProgressBar({ value = 0, height = 'h-2', className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value || 0)));
  let barColor = 'bg-gradient-to-r from-blue-600 to-brand-600';
  if (clamped >= 95) barColor = 'bg-rose-500';
  else if (clamped >= 80) barColor = 'bg-amber-500';

  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 ${height} ${className}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`${height} rounded-full transition-all duration-500 ${barColor}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
