import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { SITE, setRuntimeWhatsAppNumber } from '../config/site.js';

const DEFAULT_SETTINGS = {
  phoneDisplay: SITE.phoneDisplay,
  whatsappNumber: SITE.whatsappNumber,
  email: SITE.email,
  location: SITE.location,
  address: SITE.address,
  hours: SITE.hours,
  facebookUrl: '',
  instagramUrl: '',
};

const SiteSettingsContext = createContext(null);

export function SiteSettingsProvider({ children }) {
  const [settings, setSettingsState] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const applySettings = useCallback((incoming) => {
    const merged = { ...DEFAULT_SETTINGS, ...(incoming || {}) };
    setRuntimeWhatsAppNumber(merged.whatsappNumber);
    setSettingsState(merged);
    return merged;
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiRequest('/settings');
      if (data?.settings) return applySettings(data.settings);
    } catch {
      // keep defaults silently on transient failure
    } finally {
      setLoading(false);
    }
    return DEFAULT_SETTINGS;
  }, [applySettings]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        loading,
        setSettings: applySettings,
        refreshSettings,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    return {
      settings: DEFAULT_SETTINGS,
      loading: false,
      setSettings: () => {},
      refreshSettings: async () => DEFAULT_SETTINGS,
    };
  }
  return ctx;
}
