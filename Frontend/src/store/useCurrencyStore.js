import { create } from 'zustand';
import { getStoredCurrency, formatPrice, formatCompact, currencySymbol } from '../lib/currency';

const useCurrencyStore = create((set, get) => ({
  currency: getStoredCurrency(),

  setCurrency: (code) => {
    localStorage.setItem('nexus_currency', code);
    set({ currency: code });
  },

  // Convenience wrappers bound to current currency
  fmt:     (usd, decimals = null) => formatPrice(usd,    get().currency, decimals),
  fmtK:    (usd)                  => formatCompact(usd,  get().currency),
  symbol:  ()                     => currencySymbol(get().currency),
}));

// Listen for storage events from other tabs
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'nexus_currency' && e.newValue) {
      useCurrencyStore.getState().setCurrency(e.newValue);
    }
  });
}

export default useCurrencyStore;
