// Language switcher — dropdown in the customer layout header.
// Sets lang attribute on <html> and dir=rtl for Arabic.

import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../i18n';

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const current = i18n.language?.slice(0, 2) || 'en';

  const change = (code) => {
    i18n.changeLanguage(code);
    const lang = LANGUAGES.find((l) => l.code === code);
    document.documentElement.lang = code;
    document.documentElement.dir  = lang?.dir || 'ltr';
  };

  return (
    <select
      value={current}
      onChange={(e) => change(e.target.value)}
      className="text-xs bg-transparent border border-stone-700 rounded-md px-2 py-1 text-stone-300 hover:border-amber-500 focus:outline-none cursor-pointer"
      aria-label="Language"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code} className="bg-stone-900">
          {l.label}
        </option>
      ))}
    </select>
  );
}
