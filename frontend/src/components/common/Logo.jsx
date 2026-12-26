export default function Logo({ size = 34, showWordmark = true, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="cdBrandGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#cdBrandGrad)" />
        <path
          d="M22 42h21a9 9 0 0 0 1.4-17.88A12 12 0 0 0 21.1 22.4 7.5 7.5 0 0 0 22 42Z"
          fill="white"
          fillOpacity="0.96"
        />
        <rect x="26" y="30" width="12" height="9" rx="2.2" fill="#4F46E5" />
        <path
          d="M28.5 30v-2.2a3.5 3.5 0 1 1 7 0V30"
          stroke="#4F46E5"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="32" cy="34.5" r="1.4" fill="white" />
      </svg>
      {showWordmark && (
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          Campus<span className="text-brand-600 dark:text-brand-400">Drive</span>
        </span>
      )}
    </span>
  );
}
