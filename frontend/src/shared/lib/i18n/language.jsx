import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate } from './translate.js';

export const LANGUAGE_KEY = 'tripflow-language';
const defaultLanguage = { language: 'id', locale: 'id-ID', t: value => value, setLanguage: () => {} };
const LanguageContext = createContext(defaultLanguage);

export function readLanguage() {
  try { return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'id'; }
  catch { return 'id'; }
}

export function LanguageProvider({ children }) {
  const [language, setValue] = useState(readLanguage);
  const setLanguage = useCallback(next => {
    if (next !== 'id' && next !== 'en') return;
    setValue(next);
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Storage may be disabled. */ }
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({ language, locale: language === 'en' ? 'en-GB' : 'id-ID', setLanguage, t: text => translate(language, text) }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage();
  return <div role="group" aria-label={language === 'id' ? 'Bahasa antarmuka' : 'Interface language'} className="inline-flex shrink-0 items-center rounded-lg bg-transparent p-0.5">
    {['id', 'en'].map(code => <button key={code} type="button" lang={code} aria-label={code === 'id' ? 'Bahasa Indonesia (ID)' : 'English (EN)'} aria-pressed={language === code} onClick={() => setLanguage(code)} className={`min-h-10 min-w-10 rounded-md px-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${language === code ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'}`}>{code.toUpperCase()}</button>)}
  </div>;
}
