export function Icon({ path, size = 18, className }: { path: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={path} fill="currentColor" />
    </svg>
  );
}
