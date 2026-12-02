export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <rect x="4" y="2" width="20" height="24" rx="3" fill="#0F7B5F" />
      <path d="M9 9h10M9 13h10M9 17h6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
