import { useEffect, useState } from 'react';
import { useAuth } from '../../../entities/session/model/AuthProvider';
import { useLanguage } from '../../../shared/lib/i18n/language';

export function greetingForHour(hour) {
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Presentation only; no network, session mutation or persisted identity. */
export function PageIntroduction({ description, mobileTitle }) {
  const { user } = useAuth();
  const { t: tr } = useLanguage();
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'hidden') setHour(new Date().getHours());
    };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    refresh();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const name = typeof user?.name === 'string' ? user.name.trim().split(/\s+/)[0] : '';
  const greeting = tr(greetingForHour(hour));
  return <div className="min-w-0">
    {mobileTitle && <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)] lg:hidden">{tr(mobileTitle)}</h1>}
    <p data-page-greeting="true" className={`${mobileTitle ? "hidden lg:block" : ""} font-editorial italic font-normal break-words text-[24px] leading-[1.2] tracking-[-0.03em] text-[var(--text)] lg:text-[34px] lg:tracking-[-0.04em]`}>{greeting}{name ? `, ${name}` : ''}.</p>
    <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--muted)]">{tr(description)}</p>
  </div>;
}
