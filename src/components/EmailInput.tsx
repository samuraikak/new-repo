import { useEffect, useMemo, useRef, useState, type InputHTMLAttributes } from 'react'

const DOMAINS = [
  'gmail.com',
  'outlook.com',
  'yahoo.com',
  'hotmail.com',
  'icloud.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'live.com',
  'msn.com',
  'gmx.com',
  'zoho.com',
  'yandex.com',
  'fastmail.com',
  'mail.com',
  'me.com',
]

const MAX_GENERIC_SUGGESTIONS = 6

type EmailInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: string
  onChange: (value: string) => void
}

export default function EmailInput({ value, onChange, onBlur, onFocus, ...rest }: EmailInputProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const suggestions = useMemo(() => {
    const at = value.indexOf('@')
    if (at === -1) {
      if (value.trim().length < 2) return []
      return DOMAINS.slice(0, MAX_GENERIC_SUGGESTIONS)
    }
    const local = value.slice(0, at)
    if (local.trim().length < 1) return []
    const partial = value.slice(at + 1).toLowerCase()
    const matches = DOMAINS.filter((d) => d.startsWith(partial))
    return matches.length > 0 ? matches : []
  }, [value])

  const [prevSuggestions, setPrevSuggestions] = useState(suggestions)
  if (suggestions !== prevSuggestions) {
    setPrevSuggestions(suggestions)
    setActive(0)
  }

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  function apply(domain: string) {
    const at = value.indexOf('@')
    const local = at === -1 ? value : value.slice(0, at)
    onChange(`${local}@${domain}`)
    setOpen(false)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (a + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (active < suggestions.length) {
        e.preventDefault()
        apply(suggestions[active])
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(0)
    }
  }

  return (
    <div className="email-suggest" ref={rootRef}>
      <input
        ref={inputRef}
        type="email"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={(e) => {
          onFocus?.(e)
          setOpen(true)
        }}
        onBlur={(e) => {
          // Let the mouse click on a suggestion land before the dropdown closes.
          if (rootRef.current && rootRef.current.contains(e.relatedTarget as Node)) return
          onBlur?.(e)
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-autocomplete="list"
        aria-controls="email-suggest-list"
        aria-activedescendant={open && active < suggestions.length ? `email-suggest-item-${active}` : undefined}
        data-email-input="true"
        {...rest}
      />

      {open && suggestions.length > 0 && (
        <ul className="email-suggest__menu" id="email-suggest-list" role="listbox" aria-label="Email domain suggestions">
          {suggestions.map((domain, i) => {
            const local = value.split('@')[0] || ''
            return (
              <li
                key={domain}
                id={`email-suggest-item-${i}`}
                role="option"
                aria-selected={i === active}
                className={`email-suggest__item${i === active ? ' is-active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  apply(domain)
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className="email-suggest__user">{local}</span>
                <span className="email-suggest__domain">@{domain}</span>
                {value.indexOf('@') === -1 && (
                  <span className="email-suggest__plus">tab ↵</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}