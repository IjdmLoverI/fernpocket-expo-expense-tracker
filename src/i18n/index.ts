import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { en } from './en';
import { uk } from './uk';

export const LANGUAGES = ['en', 'uk'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', uk: 'Українська' };

/** BCP 47 tags for Intl formatting of money and dates. */
export const INTL_LOCALE: Record<Language, string> = { en: 'en-US', uk: 'uk-UA' };

export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'uk' ? 'uk' : 'en';
}

/** One app-wide instance; react-i18next picks it up through initReactI18next. */
const i18n = createInstance();

export function initI18n(language: Language = deviceLanguage()) {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: { en: { translation: en }, uk: { translation: uk } },
      lng: language,
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  } else if (i18n.language !== language) {
    void i18n.changeLanguage(language);
  }
  return i18n;
}

export { i18n };
