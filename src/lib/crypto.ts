export interface CryptoNetwork {
  id: string
  label: string
}

export interface CryptoCurrency {
  id: string
  name: string
  symbol: string
  icon: string
  color: string
  networks: CryptoNetwork[]
  addresses: Record<string, string>
}

export const CRYPTO_CURRENCIES: CryptoCurrency[] = [
  {
    id: 'btc',
    name: 'Bitcoin',
    symbol: 'BTC',
    icon: 'BTC',
    color: '#f7931a',
    networks: [{ id: 'bitcoin', label: 'Bitcoin' }],
    addresses: {
      bitcoin: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
    },
  },
  {
    id: 'eth',
    name: 'Ethereum',
    symbol: 'ETH',
    icon: 'ETH',
    color: '#627eea',
    networks: [{ id: 'erc20', label: 'ERC20' }],
    addresses: {
      erc20: '0xDe4E5F2E8C3A4160C9e83e23fE2bF1D9A7c6B5a1',
    },
  },
  {
    id: 'usdt',
    name: 'Tether',
    symbol: 'USDT',
    icon: 'USDT',
    color: '#26a17b',
    networks: [
      { id: 'trc20', label: 'TRC20' },
      { id: 'erc20', label: 'ERC20' },
      { id: 'bep20', label: 'BEP20' },
    ],
    addresses: {
      trc20: 'TXYMc2vyhx7GyfHx1PLWWtoFcq271cR9DL',
      erc20: '0xDe4E5F2E8C3A4160C9e83e23fE2bF1D9A7c6B5a1',
      bep20: '0xD4a3E6c5B8f1A9e2C7d0F4b8A6e2C0d9B8a4F7c1',
    },
  },
  {
    id: 'bnb',
    name: 'BNB',
    symbol: 'BNB',
    icon: 'BNB',
    color: '#f0b90b',
    networks: [
      { id: 'bep20', label: 'BEP20' },
      { id: 'erc20', label: 'ERC20' },
    ],
    addresses: {
      bep20: '0xD4a3E6c5B8f1A9e2C7d0F4b8A6e2C0d9B8a4F7c1',
      erc20: '0xDe4E5F2E8C3A4160C9e83e23fE2bF1D9A7c6B5a1',
    },
  },
  {
    id: 'sol',
    name: 'Solana',
    symbol: 'SOL',
    icon: 'SOL',
    color: '#9945ff',
    networks: [{ id: 'sol', label: 'Solana' }],
    addresses: {
      sol: '7Q2Vz4R9f3m8TpGxA5sN1kC6dE2bV4wY8jH0qL7sZ3xR',
    },
  },
  {
    id: 'trx',
    name: 'TRON',
    symbol: 'TRX',
    icon: 'TRX',
    color: '#eb0029',
    networks: [{ id: 'trx', label: 'TRON' }],
    addresses: {
      trx: 'TXYMc2vyhx7GyfHx1PLWWtoFcq271cR9DL',
    },
  },
]

export function getNetworkLabel(coin: CryptoCurrency, networkId: string): string {
  return coin.networks.find((n) => n.id === networkId)?.label ?? networkId
}