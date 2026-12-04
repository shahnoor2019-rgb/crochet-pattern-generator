import { forwardRef } from 'react'
import type { LucideIcon, LucideProps } from 'lucide-react'

// A small yarn ball in the lucide style (lucide has no yarn icon)
export const YarnIcon = forwardRef<SVGSVGElement, LucideProps>(({ size = 24, strokeWidth = 2, ...rest }, ref) => (
  <svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...rest}>
    <circle cx="11" cy="10" r="7.5" />
    <path d="M4.6 6.5c3.6-1.2 8.2-.3 11.8 3" />
    <path d="M3.6 11.2c4-1.6 8.8-.4 11.6 4.4" />
    <path d="M8.2 3c-1.6 4-.8 10 4.4 14.3" />
    <path d="M11 17.5c.5 2.6 2.6 3.8 5 3.2 2-.5 3.6-1.8 5.5-1.2" />
  </svg>
)) as unknown as LucideIcon
