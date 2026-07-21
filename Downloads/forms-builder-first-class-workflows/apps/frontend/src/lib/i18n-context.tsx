'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from './auth';
import { enUS } from '../locales/en-US';
import { enAU } from '../locales/en-AU';
import { zhCN } from '../locales/zh-CN';

type Language = 'en-US' | 'en-AU' | 'zh-CN';

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  timezone: string;
  setTimezone: (tz: string) => void;
}

const translations: Record<Language, Record<string, string>> = {
  'en-US': enUS,
  'en-AU': enAU,
  'zh-CN': zhCN,
};

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { user, updateProfile } = useAuth();
  const [language, setLanguageState] = useState<Language>('en-US');
  const [timezone, setTimezoneState] = useState<string>('UTC');

  useEffect(() => {
    if (user) {
      if (user.language && (user.language === 'en-US' || user.language === 'en-AU' || user.language === 'zh-CN')) {
        setLanguageState(user.language as Language);
      }
      if (user.timezone) {
        setTimezoneState(user.timezone);
      }
    }
  }, [user]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    if (user) {
      // Optimistically update and persist
      try {
        await updateProfile({ ...user, language: lang } as any);
      } catch (error) {
        console.error('Failed to update language preference', error);
      }
    }
  };

  const setTimezone = async (tz: string) => {
    setTimezoneState(tz);
    if (user) {
      try {
        await updateProfile({ ...user, timezone: tz } as any);
      } catch (error) {
        console.error('Failed to update timezone preference', error);
      }
    }
  };

  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = translations[language]?.[key] || translations['en-US'][key] || key;
    if (params && typeof text === 'string') {
      Object.entries(params).forEach(([paramKey, paramValue]) => {
        text = text.replace(`{${paramKey}}`, String(paramValue));
      });
    }
    return text;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t, timezone, setTimezone }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (context === undefined) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
