import { useEffect, useState } from "react";

export type Currency =
  | "USD" | "EUR" | "GBP" | "NGN" | "CAD" | "AUD" | "INR" | "JPY" | "CNY"
  | "ZAR" | "RUB" | "UAH" | "BRL" | "MXN" | "AED" | "SAR" | "KES" | "GHS";

export interface CurrencyInfo {
  code: Currency;
  label: string;
  symbol: string;
  perUsd: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "USD", label: "US Dollar", symbol: "$", perUsd: 1 },
  { code: "EUR", label: "Euro", symbol: "\u20ac", perUsd: 0.92 },
  { code: "GBP", label: "British Pound", symbol: "\u00a3", perUsd: 0.79 },
  { code: "NGN", label: "Nigerian Naira", symbol: "\u20a6", perUsd: 1500 },
  { code: "CAD", label: "Canadian Dollar", symbol: "C$", perUsd: 1.36 },
  { code: "AUD", label: "Australian Dollar", symbol: "A$", perUsd: 1.52 },
  { code: "INR", label: "Indian Rupee", symbol: "\u20b9", perUsd: 83 },
  { code: "JPY", label: "Japanese Yen", symbol: "\u00a5", perUsd: 150 },
  { code: "CNY", label: "Chinese Yuan", symbol: "\u00a5", perUsd: 7.2 },
  { code: "ZAR", label: "South African Rand", symbol: "R", perUsd: 18.5 },
  { code: "RUB", label: "Russian Ruble", symbol: "\u20bd", perUsd: 95 },
  { code: "UAH", label: "Ukrainian Hryvnia", symbol: "\u20b4", perUsd: 41 },
  { code: "BRL", label: "Brazilian Real", symbol: "R$", perUsd: 5.1 },
  { code: "MXN", label: "Mexican Peso", symbol: "MX$", perUsd: 17 },
  { code: "AED", label: "UAE Dirham", symbol: "AED", perUsd: 3.67 },
  { code: "SAR", label: "Saudi Riyal", symbol: "SAR", perUsd: 3.75 },
  { code: "KES", label: "Kenyan Shilling", symbol: "KSh", perUsd: 130 },
  { code: "GHS", label: "Ghanaian Cedi", symbol: "GH\u20b5", perUsd: 15 },
];

const CURRENCY_KEY = "sn_currency";
const CURRENCY_EVENT = "sn-currency-changed";

const regionCurrency: Record<string, Currency> = {
  US: "USD", GB: "GBP", NG: "NGN", CA: "CAD", AU: "AUD", IN: "INR",
  JP: "JPY", CN: "CNY", ZA: "ZAR", RU: "RUB", UA: "UAH", BR: "BRL",
  MX: "MXN", AE: "AED", SA: "SAR", KE: "KES", GH: "GHS",
  AT: "EUR", BE: "EUR", CY: "EUR", DE: "EUR", EE: "EUR", ES: "EUR",
  FI: "EUR", FR: "EUR", GR: "EUR", HR: "EUR", IE: "EUR", IT: "EUR",
  LT: "EUR", LU: "EUR", LV: "EUR", MT: "EUR", NL: "EUR", PT: "EUR",
  SI: "EUR", SK: "EUR",
};

export function isCurrency(value: string | null | undefined): value is Currency {
  return !!value && CURRENCIES.some((c) => c.code === value);
}

export function getCurrencyInfo(code: Currency): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function detectCurrency(): Currency {
  if (typeof navigator === "undefined") return "USD";
  const tags = [
    ...(navigator.languages ?? []),
    navigator.language,
    new Intl.DateTimeFormat().resolvedOptions().locale,
  ].filter(Boolean) as string[];
  for (const tag of tags) {
    const parts = tag.replace("_", "-").toUpperCase().split("-");
    const region = parts.find((p) => p.length === 2 && /^[A-Z]{2}$/.test(p));
    if (region && regionCurrency[region]) return regionCurrency[region];
  }
  return "USD";
}

export function getCurrency(): Currency {
  try {
    const stored = localStorage.getItem(CURRENCY_KEY);
    if (isCurrency(stored)) return stored;
  } catch {
    void 0;
  }
  return detectCurrency();
}

export function setCurrency(next: Currency): void {
  try {
    localStorage.setItem(CURRENCY_KEY, next);
  } catch {
    void 0;
  }
  window.dispatchEvent(new CustomEvent(CURRENCY_EVENT, { detail: next }));
}

export function convertFromUsd(usd: number, currency: Currency): number {
  return usd * getCurrencyInfo(currency).perUsd;
}

export function convertToUsd(amount: number, currency: Currency): number {
  return amount / getCurrencyInfo(currency).perUsd;
}

export function formatCurrency(amount: number, currency: Currency): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${getCurrencyInfo(currency).symbol}${amount.toFixed(2)}`;
  }
}

export function formatFromUsd(usd: number, currency: Currency): string {
  return formatCurrency(convertFromUsd(usd, currency), currency);
}

export function useCurrency(): [Currency, (next: Currency) => void] {
  const [currency, setCurrencyState] = useState<Currency>(getCurrency());

  useEffect(() => {
    const onChange = (e: Event) => setCurrencyState((e as CustomEvent<Currency>).detail);
    window.addEventListener(CURRENCY_EVENT, onChange);
    return () => window.removeEventListener(CURRENCY_EVENT, onChange);
  }, []);

  return [currency, setCurrency];
}
