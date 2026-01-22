export type CurrencyOption = {
  code: string;
  label: string;
};

export const DEFAULT_CURRENCY = "USD";

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: "USD", label: "USD - US Dollar" },
  { code: "EUR", label: "EUR - Euro" },
  { code: "GBP", label: "GBP - British Pound" },
  { code: "CAD", label: "CAD - Canadian Dollar" },
  { code: "AUD", label: "AUD - Australian Dollar" },
  { code: "JPY", label: "JPY - Japanese Yen" },
  { code: "CHF", label: "CHF - Swiss Franc" },
  { code: "SEK", label: "SEK - Swedish Krona" },
  { code: "NOK", label: "NOK - Norwegian Krone" },
  { code: "DKK", label: "DKK - Danish Krone" },
  { code: "NZD", label: "NZD - New Zealand Dollar" }
];

export const normalizeCurrency = (currency?: string | null) => {
  if (!currency) return DEFAULT_CURRENCY;
  const trimmed = currency.trim();
  return trimmed ? trimmed.toUpperCase() : DEFAULT_CURRENCY;
};

export const getCurrencyOptions = (extraCodes: string[] = []): CurrencyOption[] => {
  const options = [...CURRENCY_OPTIONS];
  const extras = extraCodes
    .map(normalizeCurrency)
    .filter((code) => !options.some((option) => option.code === code));

  extras.forEach((code) => {
    options.unshift({ code, label: `${code} - Other` });
  });

  return options;
};

interface FormatCurrencyOptions {
  currencyDisplay?: "symbol" | "code" | "name";
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

export const formatCurrency = (
  amount: number,
  currency: string,
  options: FormatCurrencyOptions = {}
) => {
  const {
    currencyDisplay = "code",
    minimumFractionDigits = 2,
    maximumFractionDigits = 2
  } = options;

  const normalized = normalizeCurrency(currency);

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: normalized,
      currencyDisplay,
      minimumFractionDigits,
      maximumFractionDigits
    }).format(amount);
  } catch {
    return `${normalized} ${amount.toFixed(2)}`;
  }
};

export const convertToBase = (
  amount: number | null | undefined,
  fromCurrency: string | null | undefined,
  baseCurrency: string | null | undefined,
  rates?: Record<string, number> | null
) => {
  if (amount === null || amount === undefined) return null;

  const base = normalizeCurrency(baseCurrency);
  const from = normalizeCurrency(fromCurrency || base);

  if (from === base) return amount;
  if (!rates) return null;

  const rate = rates[from];
  if (!rate) return null;

  return amount / rate;
};