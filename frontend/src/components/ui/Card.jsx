export default function Card({ children, className = '', padding = 'p-5', ...props }) {
  return (
    <div
      className={`surface-card ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
