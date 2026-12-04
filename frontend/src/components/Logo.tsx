// A ball of yarn with a loose strand
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="logo">
      <path d="M30 31 C 34 35, 37 33, 38 37" fill="none" stroke="var(--primary-strong)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="19" cy="19" r="15" fill="var(--primary)" />
      <g fill="none" stroke="var(--primary-strong)" strokeWidth="1.8" strokeLinecap="round">
        <path d="M7 14 C 14 10, 26 12, 33 20" />
        <path d="M5.5 20 C 13 15, 25 18, 31 27" />
        <path d="M9 28 C 14 22, 22 23, 25 33" />
        <path d="M13 5.5 C 9 13, 12 24, 21 33.8" />
        <path d="M22 4.4 C 17 11, 18 22, 30 30" />
      </g>
    </svg>
  )
}
