/** The little yellow "oops" face used on friendly error messages. */
export function FriendlyFace({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#f7d21e" stroke="#1c1b17" strokeWidth="1.6" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="9" cy="10" r="1.1" fill="#1c1b17" stroke="none" />
      <circle cx="15" cy="10" r="1.1" fill="#1c1b17" stroke="none" />
      <path d="M8.5 16.2c1-1.2 2.2-1.8 3.5-1.8s2.5.6 3.5 1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}
