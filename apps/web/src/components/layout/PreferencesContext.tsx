'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { computeDailyPrayers, type CurrencyCode, type DailyPrayerSchedule } from '@vintago/shared';
import { apiFetch, getStoredUser, getToken, setAuthSession, type AuthUser } from '@/lib/api';
import { getLocaleDir, type LocaleCode } from '@/lib/i18n';
import { readOfflineBundle, saveOfflineBundle, type OfflineBundle } from '@/lib/offlineSync';
import { applyTheme, initTheme, type ThemeMode } from '@/lib/theme';
import { useOnlineStatus } from '@/lib/useOnlineStatus';

export type TravelerPersona = 'halal_tourist' | 'christian_pilgrim' | 'foreign_tourist';

interface PreferencesContextValue {
  user: AuthUser | null;
  authReady: boolean;
  locale: LocaleCode;
  setLocale: (loc: LocaleCode) => void;
  currency: CurrencyCode;
  setCurrency: (cur: CurrencyCode) => void;
  persona: TravelerPersona;
  setPersona: (p: TravelerPersona) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  isOnline: boolean;
  prayers: DailyPrayerSchedule;
  offlineBundle: OfflineBundle | null;
  syncBundleNow: () => Promise<boolean>;
  favoriteIds: string[];
  setFavoriteIds: React.Dispatch<React.SetStateAction<string[]>>;
  userCoords: { lat: number; lng: number };
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const LOCAL_FAVS_KEY = 'vintago_guest_favorites_v1';

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [locale, setLocaleState] = useState<LocaleCode>('en');
  const [currency, setCurrencyState] = useState<CurrencyCode>('PHP');
  const [persona, setPersonaState] = useState<TravelerPersona>('halal_tourist');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [offlineBundle, setOfflineBundle] = useState<OfflineBundle | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [userCoords, setUserCoords] = useState({ lat: 6.9147, lng: 122.06 });
  const [prayers, setPrayers] = useState<DailyPrayerSchedule>(() => computeDailyPrayers(new Date()));

  const syncBundleNow = useCallback(async (): Promise<boolean> => {
    try {
      const res = await apiFetch<{ success: boolean; data: OfflineBundle }>('/sync/bundle');
      if (res.success && res.data) {
        saveOfflineBundle(res.data);
        setOfflineBundle(res.data);
        return true;
      }
    } catch {
      // Offline — retain existing local snapshot
    }
    return false;
  }, []);

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);
    const initialTheme = initTheme(stored?.themePreference);
    setTheme(initialTheme);

    try {
      const savedLoc = (window.localStorage.getItem('vintago_locale_v1') as LocaleCode) || stored?.locale || 'en';
      if (['en', 'ms', 'ar'].includes(savedLoc)) {
        setLocaleState(savedLoc);
        document.documentElement.dir = getLocaleDir(savedLoc);
        document.documentElement.lang = savedLoc;
      }
      const savedCur = (window.localStorage.getItem('vintago_currency_v1') as CurrencyCode) || stored?.currency || 'PHP';
      if (['PHP', 'MYR', 'USD'].includes(savedCur)) setCurrencyState(savedCur);
      const savedPersona = (window.localStorage.getItem('vintago_persona_v1') as TravelerPersona) || stored?.persona || 'halal_tourist';
      if (['halal_tourist', 'christian_pilgrim', 'foreign_tourist'].includes(savedPersona)) setPersonaState(savedPersona);

      const guestFavs = window.localStorage.getItem(LOCAL_FAVS_KEY);
      if (guestFavs) setFavoriteIds(JSON.parse(guestFavs));
    } catch {
      // Ignore storage errors
    }

    const cachedBundle = readOfflineBundle();
    if (cachedBundle) setOfflineBundle(cachedBundle);

    setAuthReady(true);

    // Refresh auth user and favorites if signed in
    const token = getToken();
    if (token) {
      apiFetch<{ success: boolean; data: AuthUser }>('/auth/me')
        .then((res) => {
          if (res.data) {
            setAuthSession(token, res.data);
            setUser(res.data);
          }
        })
        .catch(() => {});

      apiFetch<{ success: boolean; data: Array<{ poiId: string }> }>('/my/favorites')
        .then((res) => {
          if (Array.isArray(res.data)) {
            setFavoriteIds(res.data.map((f) => f.poiId));
          }
        })
        .catch(() => {});
    }

    // Background sync offline discovery bundle
    void syncBundleNow();

    // Non-blocking geolocation check if already permitted
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator && 'permissions' in navigator) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((perm) => {
          if (perm.state === 'granted') {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setUserCoords(coords);
                setPrayers(computeDailyPrayers(new Date(), coords.lat, coords.lng));
              },
              () => {},
              { maximumAge: 600_000, timeout: 5000 }
            );
          }
        })
        .catch(() => {});
    }

    const onAuthChange = () => {
      const next = getStoredUser();
      setUser(next);
      if (next) {
        setFavoriteIds([]);
        apiFetch<{ success: boolean; data: Array<{ poiId: string }> }>('/my/favorites')
          .then((res) => {
            if (Array.isArray(res.data)) setFavoriteIds(res.data.map((f) => f.poiId));
          })
          .catch(() => {});
      } else {
        setFavoriteIds([]);
        try {
          window.localStorage.removeItem(LOCAL_FAVS_KEY);
        } catch {}
      }
    };
    window.addEventListener('vg-auth-change', onAuthChange);

    return () => {
      window.removeEventListener('vg-auth-change', onAuthChange);
    };
  }, [syncBundleNow]);

  useEffect(() => {
    setPrayers(computeDailyPrayers(new Date(), userCoords.lat, userCoords.lng));
    const timer = setInterval(() => {
      setPrayers(computeDailyPrayers(new Date(), userCoords.lat, userCoords.lng));
    }, 60_000);
    return () => clearInterval(timer);
  }, [userCoords.lat, userCoords.lng]);

  const setLocale = useCallback((loc: LocaleCode) => {
    setLocaleState(loc);
    if (typeof document !== 'undefined') {
      document.documentElement.dir = getLocaleDir(loc);
      document.documentElement.lang = loc;
    }
    try {
      window.localStorage.setItem('vintago_locale_v1', loc);
    } catch {}
    if (getToken()) {
      apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ locale: loc }) }).catch(() => {});
    }
  }, []);

  const setCurrency = useCallback((cur: CurrencyCode) => {
    setCurrencyState(cur);
    try {
      window.localStorage.setItem('vintago_currency_v1', cur);
    } catch {}
    if (getToken()) {
      apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ currency: cur }) }).catch(() => {});
    }
  }, []);

  const setPersona = useCallback((p: TravelerPersona) => {
    setPersonaState(p);
    try {
      window.localStorage.setItem('vintago_persona_v1', p);
    } catch {}
    if (getToken()) {
      apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ persona: p }) }).catch(() => {});
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      if (getToken()) {
        apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify({ themePreference: next }) }).catch(() => {});
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!authReady || user || typeof window === 'undefined') return;
    try {
      if (favoriteIds.length === 0) {
        window.localStorage.removeItem(LOCAL_FAVS_KEY);
      } else {
        window.localStorage.setItem(LOCAL_FAVS_KEY, JSON.stringify(favoriteIds));
      }
    } catch {}
  }, [authReady, favoriteIds, user]);

  return (
    <PreferencesContext.Provider
      value={{
        user,
        authReady,
        locale,
        setLocale,
        currency,
        setCurrency,
        persona,
        setPersona,
        theme,
        toggleTheme,
        isOnline,
        prayers,
        offlineBundle,
        syncBundleNow,
        favoriteIds,
        setFavoriteIds,
        userCoords,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
