import { CURRENCIES, type Currency } from "../lib/currency";
import { t } from "../lib/i18n";

interface Props {
  value: Currency;
  onChange: (currency: Currency) => void;
  id?: string;
}

export default function CurrencySelect({ value, onChange, id = "currency-select" }: Props) {
  return (
    <div className="crypto-field">
      <label className="crypto-label" htmlFor={id}>{t("currency.label")}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as Currency)}
        aria-label={t("currency.label")}
      >
        {CURRENCIES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.code} — {item.label}
          </option>
        ))}
      </select>
      <p className="auth__hint">
        {t("currency.rateNote")}: 1 USD = {CURRENCIES.find((c) => c.code === value)?.perUsd} {value}
      </p>
    </div>
  );
}
