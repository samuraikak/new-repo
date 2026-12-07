interface AvatarProps {
  src?: string | null
  name?: string | null
  size?: number
  radius?: number
}

function initials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function Avatar({ src, name, size = 72, radius = 20 }: AvatarProps) {
  const label = name ? `${name}'s profile photo` : 'Profile photo'
  if (src) {
    return (
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', display: 'block' }}
      />
    )
  }
  return (
    <span
      aria-label={label}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--brand-green)',
        color: '#ffffff',
        fontWeight: 700,
        fontSize: Math.round(size * 0.4),
      }}
    >
      {initials(name)}
    </span>
  )
}
