interface ProBadgeProps {
  ghost?: boolean
}

export default function ProBadge({ ghost = false }: ProBadgeProps) {
  return (
    <span className={`pro-badge${ghost ? ' pro-badge--ghost' : ''}`} aria-label="Stock Navigators Pro">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l2.4 4.9L20 8l-3.6 3.5.8 5.3L12 14.2l-5.2 2.6.8-5.3L4 8l5.6-1.1L12 2z" />
      </svg>
      Stock Navigators Pro
    </span>
  )
}