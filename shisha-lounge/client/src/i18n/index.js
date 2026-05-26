import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import fr from './locales/fr.json';
import ar from './locales/ar.json';
import am from './locales/am.json';
import ti from './locales/ti.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
      ar: { translation: ar },
      am: { translation: am },
      ti: { translation: ti },
    },
    fallbackLng: 'en',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
    },
    interpolation: { escapeValue: false },
  });

export default i18n;

export const LANGUAGES = [
  { code: 'en', label: 'English',  dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية',  dir: 'rtl' },
  { code: 'am', label: 'አማርኛ',    dir: 'ltr' },
  { code: 'ti', label: 'ትግርኛ',    dir: 'ltr' },
];
