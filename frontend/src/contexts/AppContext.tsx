import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '@/services/api';
import { UI_TRANSLATIONS, type UiLanguage } from '@/lib/i18n';
import type { BatterStats, BowlerStats, User, VoiceLang } from '@/types/cricket';

export type EffectTheme = 'cyber-stadium' | 'aurora-emerald' | 'crimson-fire' | 'solar-gold';
export type CursorMode = 'ball' | 'bat' | 'native';

export interface SelectedPlayerPayload {
  name: string;
  liveBatter?: BatterStats;
  liveBowler?: BowlerStats;
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  setUserSession: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  uiLang: UiLanguage;
  setUiLang: (lang: UiLanguage) => void;
  t: (key: string) => string;
  silentMode: boolean;
  setSilentMode: (v: boolean) => void;
  grandparentMode: boolean;
  setGrandparentMode: (v: boolean) => void;
  voiceLanguage: VoiceLang;
  setVoiceLanguage: (lang: VoiceLang) => void;
  radioEnabled: boolean;
  setRadioEnabled: (v: boolean) => void;
  radioSpeed: number;
  setRadioSpeed: (v: number) => void;
  voiceAlerts: { wickets: boolean; boundaries: boolean; milestones: boolean };
  setVoiceAlerts: React.Dispatch<React.SetStateAction<{ wickets: boolean; boundaries: boolean; milestones: boolean }>>;
  authModalOpen: boolean;
  setAuthModalOpen: (v: boolean) => void;
  effectTheme: EffectTheme;
  setEffectTheme: (t: EffectTheme) => void;
  cursorMode: CursorMode;
  setCursorMode: (m: CursorMode) => void;
  selectedPlayer: SelectedPlayerPayload | null;
  openPlayerBio: (payload: SelectedPlayerPayload) => void;
  closePlayerBio: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [uiLang, setUiLang] = useState<UiLanguage>(() => (localStorage.getItem('krik_lang') === 'te' ? 'te' : 'en'));
  const [silentMode, setSilentMode] = useState<boolean>(() => localStorage.getItem('krik_silent') === 'true');
  const [grandparentMode, setGrandparentMode] = useState<boolean>(() => localStorage.getItem('krik_grandparent') === 'true');
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLang>('auto');
  const [radioEnabled, setRadioEnabled] = useState<boolean>(false);
  const [radioSpeed, setRadioSpeed] = useState<number>(1.0);
  const [voiceAlerts, setVoiceAlerts] = useState({ wickets: true, boundaries: true, milestones: true });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [effectTheme, setEffectTheme] = useState<EffectTheme>(
    () => (localStorage.getItem('krik_fx_theme') as EffectTheme | null) ?? 'cyber-stadium'
  );
  const [cursorMode, setCursorModeState] = useState<CursorMode>(() => {
    const saved = localStorage.getItem('krik_cursor_mode');
    return saved === 'bat' || saved === 'native' ? saved : 'ball';
  });
  const setCursorMode = (m: CursorMode) => {
    setCursorModeState(m);
    localStorage.setItem('krik_cursor_mode', m);
  };
  const [selectedPlayer, setSelectedPlayer] = useState<SelectedPlayerPayload | null>(null);

  const refreshUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  useEffect(() => {
    localStorage.setItem('krik_lang', uiLang);
  }, [uiLang]);

  useEffect(() => {
    localStorage.setItem('krik_silent', String(silentMode));
  }, [silentMode]);

  useEffect(() => {
    localStorage.setItem('krik_grandparent', String(grandparentMode));
  }, [grandparentMode]);

  useEffect(() => {
    localStorage.setItem('krik_fx_theme', effectTheme);
  }, [effectTheme]);

  const setUserSession = (token: string, nextUser: User) => {
    setAuthToken(token);
    setUser(nextUser);
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  const t = (key: string) => UI_TRANSLATIONS[uiLang]?.[key] ?? UI_TRANSLATIONS.en[key] ?? key;

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        setUserSession,
        logout,
        refreshUser,
        uiLang,
        setUiLang,
        t,
        silentMode,
        setSilentMode,
        grandparentMode,
        setGrandparentMode,
        voiceLanguage,
        setVoiceLanguage,
        radioEnabled,
        setRadioEnabled,
        radioSpeed,
        setRadioSpeed,
        voiceAlerts,
        setVoiceAlerts,
        authModalOpen,
        setAuthModalOpen,
        effectTheme,
        setEffectTheme,
        cursorMode,
        setCursorMode,
        selectedPlayer,
        openPlayerBio: (payload) => setSelectedPlayer(payload),
        closePlayerBio: () => setSelectedPlayer(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
