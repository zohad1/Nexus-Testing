import { create } from 'zustand';

const API_URL = 'http://localhost:8000';

// Local fallback feature maps — used if server doesn't return features
const PLAN_FEATURES = {
  analyst: {
    dashboard:          true,
    market_hub:         true,
    sentiment_view:     true,
    sentiment_filter:   false,
    anomaly_view:       true,
    anomaly_acknowledge:false,
    technical_basic:    true,
    technical_full:     false,
    ai_signals:         false,
    trading_terminal:   false,
    portfolio_view:     true,
    portfolio_optimize: false,
    decision_engine:    false,
    forecast:           false,
    reports:            false,
    audit_trail:        false,
    email_alerts:       false,
    sms_alerts:         false,
    binance_connect:    false,
  },
  trader: {
    dashboard:          true,
    market_hub:         true,
    sentiment_view:     true,
    sentiment_filter:   true,
    anomaly_view:       true,
    anomaly_acknowledge:true,
    technical_basic:    true,
    technical_full:     true,
    ai_signals:         true,
    trading_terminal:   true,
    portfolio_view:     true,
    portfolio_optimize: true,
    decision_engine:    true,
    forecast:           true,
    reports:            true,
    audit_trail:        true,
    email_alerts:       true,
    sms_alerts:         true,
    binance_connect:    true,
  },
  portfolio_manager: {
    dashboard:          true,
    market_hub:         true,
    sentiment_view:     true,
    sentiment_filter:   true,
    anomaly_view:       true,
    anomaly_acknowledge:true,
    technical_basic:    true,
    technical_full:     true,
    ai_signals:         true,
    trading_terminal:   true,
    portfolio_view:     true,
    portfolio_optimize: true,
    decision_engine:    true,
    forecast:           true,
    reports:            true,
    audit_trail:        true,
    email_alerts:       true,
    sms_alerts:         true,
    binance_connect:    true,
  },
  admin: {
    dashboard:          true,
    market_hub:         true,
    sentiment_view:     true,
    sentiment_filter:   true,
    anomaly_view:       true,
    anomaly_acknowledge:true,
    technical_basic:    true,
    technical_full:     true,
    ai_signals:         true,
    trading_terminal:   true,
    portfolio_view:     true,
    portfolio_optimize: true,
    decision_engine:    true,
    forecast:           true,
    reports:            true,
    audit_trail:        true,
    email_alerts:       true,
    sms_alerts:         true,
    binance_connect:    true,
  },
};

const PLAN_DISPLAY = {
  analyst:           'Analyst (Free)',
  trader:            'Trader',
  portfolio_manager: 'Portfolio Manager',
  admin:             'Administrator',
};

const PLAN_PRICE = {
  analyst:           'Free',
  trader:            '$29/mo',
  portfolio_manager: '$99/mo',
  admin:             'Custom',
};

const usePlanStore = create((set, get) => ({
  role:      '',
  planName:  '',
  planPrice: '',
  features:  {},
  loaded:    false,
  loading:   false,
  error:     null,

  loadPlan: async () => {
    // Prevent double-fetch but allow refresh to override
    if (get().loading) return;

    const token = sessionStorage.getItem('nexus_token');
    if (!token) {
      set({ loaded: true, loading: false, role: '', planName: '', planPrice: '', features: {} });
      return;
    }

    set({ loading: true, error: null });

    try {
      const res = await fetch(`${API_URL}/users/my-plan`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });

      if (!res.ok) {
        set({ loading: false, loaded: true, error: 'Failed to load plan' });
        return;
      }

      const data = await res.json();
      const role = data.role || 'analyst';
      const features = data.features || PLAN_FEATURES[role] || PLAN_FEATURES.analyst;

      set({
        role,
        planName:  data.plan_name  || PLAN_DISPLAY[role] || 'Analyst (Free)',
        planPrice: data.plan_price || PLAN_PRICE[role]   || 'Free',
        features,
        loaded:  true,
        loading: false,
        error:   null,
      });

    } catch (err) {
      set({ loading: false, loaded: true, error: err.message });
    }
  },

  refreshPlan: async () => {
    set({ loading: false, loaded: false });
    const token = sessionStorage.getItem('nexus_token');
    if (!token) return;

    set({ loading: true });
    try {
      const res = await fetch(`${API_URL}/users/my-plan`, {
        headers: { Authorization: `Bearer ${token}` },
        cache:   'no-store',
      });
      if (!res.ok) { set({ loading: false }); return; }

      const data = await res.json();
      const role = data.role || 'analyst';
      const features = data.features || PLAN_FEATURES[role] || PLAN_FEATURES.analyst;

      set({
        role,
        planName:  data.plan_name  || PLAN_DISPLAY[role] || 'Analyst (Free)',
        planPrice: data.plan_price || PLAN_PRICE[role]   || 'Free',
        features,
        loaded:  true,
        loading: false,
        error:   null,
      });
    } catch {
      set({ loading: false, loaded: true });
    }
  },

  hasFeature: (feature) => {
    const { features, role } = get();

    // Admin always has everything
    if (role === 'admin' || role === 'portfolio_manager') return true;

    // Check features from server response
    if (features && typeof features[feature] === 'boolean') {
      return features[feature];
    }

    // Fallback to local definition
    const localFeatures = PLAN_FEATURES[role] || PLAN_FEATURES.analyst;
    return localFeatures[feature] === true;
  },

  clearPlan: () => set({
    role:      '',
    planName:  '',
    planPrice: '',
    features:  {},
    loaded:    false,
    loading:   false,
    error:     null,
  }),
}));

export default usePlanStore;
