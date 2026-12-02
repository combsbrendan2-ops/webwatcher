/** App mark: a radar sweep, for "watching" job boards. */
export default function Logo({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" className="fill-fg" />
      <circle cx="12" cy="12" r="6.5" fill="none" strokeWidth="1.5" className="stroke-bg" opacity="0.45" />
      <circle cx="12" cy="12" r="3" fill="none" strokeWidth="1.5" className="stroke-bg" opacity="0.7" />
      <path d="M12 12 L17.5 7.5" strokeWidth="1.75" strokeLinecap="round" className="stroke-bg" />
      <circle cx="12" cy="12" r="1.4" className="fill-bg" />
    </svg>
  );
}
