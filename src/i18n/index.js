import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import 'dayjs/locale/es';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/ja';
import 'dayjs/locale/hi';
import 'dayjs/locale/fr';
import 'dayjs/locale/de';
import 'dayjs/locale/it';
import 'dayjs/locale/ko';

import en from '../locales/en.json';
import ru from '../locales/ru.json';
import es from '../locales/es.json';
import zh from '../locales/zh.json';
import ja from '../locales/ja.json';
import hi from '../locales/hi.json';
import fr from '../locales/fr.json';
import de from '../locales/de.json';
import it from '../locales/it.json';
import ko from '../locales/ko.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', dayjsLocale: 'en' },
  { code: 'ru', label: 'Русский', dayjsLocale: 'ru' },
  { code: 'es', label: 'Español', dayjsLocale: 'es' },
  { code: 'zh', label: '中文', dayjsLocale: 'zh-cn' },
  { code: 'ja', label: '日本語', dayjsLocale: 'ja' },
  { code: 'hi', label: 'हिन्दी', dayjsLocale: 'hi' },
  { code: 'fr', label: 'Français', dayjsLocale: 'fr' },
  { code: 'de', label: 'Deutsch', dayjsLocale: 'de' },
  { code: 'it', label: 'Italiano', dayjsLocale: 'it' },
  { code: 'ko', label: '한국어', dayjsLocale: 'ko' },
];

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

const resources = {
  en: { translation: en },
  ru: { translation: ru },
  es: { translation: es },
  zh: { translation: zh },
  ja: { translation: ja },
  hi: { translation: hi },
  fr: { translation: fr },
  de: { translation: de },
  it: { translation: it },
  ko: { translation: ko },
};

export function normalizeLanguageCode(code) {
  if (!code || typeof code !== 'string') return 'en';
  const base = code.toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_CODES.has(base) ? base : 'en';
}

export function getDeviceLanguage() {
  try {
    const locales = Localization.getLocales();
    if (locales && locales.length > 0 && locales[0].languageCode) {
      return normalizeLanguageCode(locales[0].languageCode);
    }
  } catch (e) {}
  return 'en';
}

function syncDayjsLocale(langCode) {
  const normalized = normalizeLanguageCode(langCode);
  const entry = SUPPORTED_LANGUAGES.find((l) => l.code === normalized);
  dayjs.locale(entry ? entry.dayjsLocale : 'en');
}

if (!i18n.isInitialized) {
  const initialLang = getDeviceLanguage();
  i18n.use(initReactI18next).init({
    resources,
    lng: initialLang,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
  syncDayjsLocale(initialLang);
  i18n.on('languageChanged', (lng) => {
    syncDayjsLocale(lng);
  });
}

export default i18n;
