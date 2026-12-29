export function BrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M4 9V5H8" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <path d="M16 5H20V9" stroke="var(--accent)" strokeWidth="2" strokeLinecap="square" />
      <path d="M20 15V19H16" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <path d="M8 19H4V15" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <circle cx="12" cy="12" r="2.5" fill="var(--accent)" />
    </svg>
  );
}
