const PRESETS = [25, 50, 100, 250, 500, 1000]

interface AmountPresetsProps {
  amount: string
  onSelect: (value: number) => void
}

export default function AmountPresets({ amount, onSelect }: AmountPresetsProps) {
  const current = Number(amount)
  return (
    <div className="amount-presets" role="group" aria-label="Preset amounts">
      {PRESETS.map((v) => (
        <button
          type="button"
          key={v}
          className={`amount-chip${current === v ? ' is-active' : ''}`}
          onClick={() => onSelect(v)}
          aria-pressed={current === v}
        >
          ${v.toLocaleString()}
        </button>
      ))}
    </div>
  )
}