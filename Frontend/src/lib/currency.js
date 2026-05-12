/**
 * Currency formatting utilities.
 * All prices from the backend are in USD.
 * These rates are approximate static rates for display purposes.
 * For production you'd swap these for a live FX feed.
 */

export const CURRENCY_META = {
  USD: { symbol: '$',    name: 'US Dollar',         rate: 1        },
  EUR: { symbol: '€',    name: 'Euro',               rate: 0.92     },
  GBP: { symbol: '£',    name: 'British Pound',      rate: 0.79     },
  PKR: { symbol: '₨',    name: 'Pakistani Rupee',    rate: 278      },
  INR: { symbol: '₹',    name: 'Indian Rupee',       rate: 83.5     },
  AED: { symbol: 'د.إ',  name: 'UAE Dirham',         rate: 3.67     },
  JPY: { symbol: '¥',    name: 'Japanese Yen',       rate: 149.5    },
  CNY: { symbol: '¥',    name: 'Chinese Yuan',       rate: 7.24     },
  CAD: { symbol: 'CA$',  name: 'Canadian Dollar',    rate: 1.36     },
  AUD: { symbol: 'A$',   name: 'Australian Dollar',  rate: 1.53     },
  CHF: { symbol: 'Fr',   name: 'Swiss Franc',        rate: 0.90     },
  SAR: { symbol: '﷼',    name: 'Saudi Riyal',        rate: 3.75     },
  BTC: { symbol: '₿',    name: 'Bitcoin',            rate: 0.0000159 },
  ETH: { symbol: 'Ξ',    name: 'Ethereum',           rate: 0.000378 },
};

/** Convert a USD value to the given currency. */
export function convertFromUSD(usdValue, currency) {
  const meta = CURRENCY_META[currency] || CURRENCY_META.USD;
  return usdValue * meta.rate;
}

/** Return the symbol for a currency code. */
export function currencySymbol(currency) {
  return (CURRENCY_META[currency] || CURRENCY_META.USD).symbol;
}

/**
 * Format a USD price into the target currency string.
 * e.g. formatPrice(65000, 'PKR') => '₨18,070,000'
 */
export function formatPrice(usdValue, currency = 'USD', decimals = null) {
  if (usdValue == null || isNaN(usdValue)) return '—';
  const meta    = CURRENCY_META[currency] || CURRENCY_META.USD;
  const converted = usdValue * meta.rate;

  // Auto-choose decimal places based on magnitude
  let dp = decimals;
  if (dp === null) {
    if (currency === 'BTC') dp = 8;
    else if (currency === 'ETH') dp = 5;
    else if (converted >= 1000)  dp = 0;
    else if (converted >= 10)    dp = 2;
    else if (converted >= 0.01)  dp = 4;
    else                         dp = 6;
  }

  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });

  return `${meta.symbol}${formatted}`;
}

/**
 * Format a compact USD value (K/M/B) in the target currency.
 * e.g. formatCompact(1500000000, 'PKR') => '₨417B'
 */
export function formatCompact(usdValue, currency = 'USD') {
  if (usdValue == null || isNaN(usdValue)) return '—';
  const meta      = CURRENCY_META[currency] || CURRENCY_META.USD;
  const converted = usdValue * meta.rate;

  if (converted >= 1e12) return `${meta.symbol}${(converted / 1e12).toFixed(2)}T`;
  if (converted >= 1e9)  return `${meta.symbol}${(converted / 1e9).toFixed(2)}B`;
  if (converted >= 1e6)  return `${meta.symbol}${(converted / 1e6).toFixed(2)}M`;
  if (converted >= 1e3)  return `${meta.symbol}${(converted / 1e3).toFixed(1)}K`;
  return `${meta.symbol}${converted.toFixed(2)}`;
}

/** Read currency from localStorage (set by ProfilePage on save). */
export function getStoredCurrency() {
  try { return localStorage.getItem('nexus_currency') || 'USD'; }
  catch { return 'USD'; }
}
