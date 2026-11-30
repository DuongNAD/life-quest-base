import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { getDatabase } from '@/data/db/client';
import { setSetting } from '@/data/repositories/settingsRepository';
import type { AppLanguage } from '@/i18n/languages';
import { isAppLanguage } from '@/i18n/languages';
import { en } from '@/locales/en';
import { vi } from '@/locales/vi';
import { useSettingsStore } from '@/stores/settingsStore';

const deviceLanguage: AppLanguage = getLocales()[0]?.languageCode === 'vi' ? 'vi' : 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    vi: { translation: vi },
  },
  lng: deviceLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export async function applySavedLanguage(language: AppLanguage): Promise<void> {
  await i18n.changeLanguage(language);
  useSettingsStore.getState().setLanguage(language);
}

export async function setAppLanguage(language: AppLanguage): Promise<void> {
  await applySavedLanguage(language);
  const db = await getDatabase();
  await setSetting(db, 'language', language);
}

export { i18n, isAppLanguage };
