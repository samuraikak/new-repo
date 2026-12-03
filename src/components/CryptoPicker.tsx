import { CRYPTO_CURRENCIES, type CryptoCurrency } from '../lib/crypto'

interface CryptoPickerProps {
  coin: CryptoCurrency
  networkId: string
  onCoin: (coin: CryptoCurrency) => void
  onNetwork: (networkId: string) => void
}

export default function CryptoPicker({ coin, networkId, onCoin, onNetwork }: CryptoPickerProps) {
  return (
    <div className="crypto-pick">
      <div className="crypto-label">Select cryptocurrency</div>
      <div className="crypto-pick__coins">
        {CRYPTO_CURRENCIES.map((c) => (
          <button
            type="button"
            key={c.id}
            className={`coin-card${c.id === coin.id ? ' is-active' : ''}`}
            onClick={() => onCoin(c)}
            aria-pressed={c.id === coin.id}
          >
            <span className="coin-card__icon" style={{ background: c.color }} aria-hidden="true">
              {c.icon}
            </span>
            <span className="coin-card__name">{c.name}</span>
            <span className="coin-card__sym">{c.symbol}</span>
          </button>
        ))}
      </div>

      <div className="crypto-pick__nets">
        <span className="crypto-label">Network</span>
        <div className="crypto-pick__netlist">
          {coin.networks.map((n) => (
            <button
              type="button"
              key={n.id}
              className={`net-chip${networkId === n.id ? ' is-active' : ''}`}
              onClick={() => onNetwork(n.id)}
              aria-pressed={networkId === n.id}
            >
              {n.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}