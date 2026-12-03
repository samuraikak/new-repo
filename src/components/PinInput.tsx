import { useRef } from 'react'
import { t } from '../lib/i18n'

interface PinInputProps {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  label: string
  autoFocus?: boolean
  hideLabel?: boolean
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back']

export default function PinInput({ id, value, onChange, disabled = false, label, autoFocus, hideLabel }: PinInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const max = 4

  const setValue = (next: string) => {
    if (disabled) return
    onChange(next.replace(/\D/g, '').slice(0, max))
  }

  const press = (key: string) => {
    if (disabled) return
    inputRef.current?.focus()
    if (key === 'back') {
      setValue(value.slice(0, -1))
      return
    }
    if (key && value.length < max) {
      setValue(value + key)
    }
  }

  return (
    <div className="pin-input">
      <label className={hideLabel ? 'sr-only' : 'pin-input__label'} htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        className="pin-input__field"
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{4}"
        maxLength={max}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={label}
      />
      <div className="pin-input__dots" aria-hidden="true" onClick={() => inputRef.current?.focus()}>
        {Array.from({ length: max }).map((_, i) => (
          <span
            key={i}
            className={`pin-input__dot${i < value.length ? ' is-filled' : ''}${!disabled && i === value.length ? ' is-active' : ''}`}
          />
        ))}
      </div>
      <div className="pin-input__pad" role="group" aria-label={label}>
        {KEYS.map((key, i) => {
          if (key === '') return <span key={`empty-${i}`} className="pin-input__key pin-input__key--empty" />
          if (key === 'back') {
            return (
              <button
                key="back"
                type="button"
                className="pin-input__key pin-input__key--action"
                onClick={() => press('back')}
                disabled={disabled || value.length === 0}
                aria-label={t('settings.pinBackspace')}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M20 5H9a2 2 0 0 0-1.6.8L3 12l4.4 6.2A2 2 0 0 0 9 19h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M15.5 9.5 11 14m0-4.5 4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            )
          }
          return (
            <button
              key={key}
              type="button"
              className="pin-input__key"
              onClick={() => press(key)}
              disabled={disabled || value.length >= max}
            >
              {key}
            </button>
          )
        })}
      </div>
    </div>
  )
}
