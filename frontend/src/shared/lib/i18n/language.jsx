import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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

export function MobileLanguageSwitch() {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    if (!open) return;

    function handleOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  return <div ref={root} className="relative z-[100]">
    <button
      type="button"
      aria-label={language === 'id' ? 'Pilih bahasa' : 'Choose language'}
      aria-expanded={open}
      onClick={() => setOpen(value => !value)}
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold text-[var(--text)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
    >
      {language.toUpperCase()} <span aria-hidden="true">⌄</span>
    </button>

    {open && <div
      role="group"
      aria-label={language === 'id' ? 'Pilihan bahasa' : 'Language options'}
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
      style={{ backgroundColor: "#f5f4f0", opacity: 1 }} className="absolute right-0 top-full z-[100] mt-2 w-40 rounded-xl border border-[var(--border)] bg-[#f5f4f0] p-1 shadow-lg"
    >
      {[{ code: 'id', label: 'Indonesia' }, { code: 'en', label: 'English' }].map(item =>
        <button
          key={item.code}
          type="button"
          lang={item.code}
          aria-pressed={language === item.code}
          onClick={() => { setLanguage(item.code); setOpen(false); }}
          className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm text-[var(--text)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
        >
          {item.label}
          {language === item.code && <span aria-hidden="true">✓</span>}
        </button>
      )}
    </div>}
  </div>;
}
