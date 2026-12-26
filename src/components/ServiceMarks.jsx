import { cn } from '../lib/utils'

export function CanvasMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-4 w-4', className)} fill="none">
      <circle cx="12" cy="12" r="2.15" fill="currentColor" />
      <circle cx="12" cy="4.25" r="1.75" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="18.7" cy="8.1" r="1.75" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="18.7" cy="15.9" r="1.75" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="19.75" r="1.75" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="5.3" cy="15.9" r="1.75" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="5.3" cy="8.1" r="1.75" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

export function NotionMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-4 w-4', className)} fill="none">
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7.5 17V7.2l9 9.6V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function H5PMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-4 w-4', className)} fill="none">
      <rect x="1.75" y="4" width="20.5" height="16" rx="3.4" fill="currentColor" />
      <text x="12" y="15.55" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="8.2" fontWeight="800" letterSpacing="-0.3" fill="#ffffff">H5P</text>
    </svg>
  )
}
