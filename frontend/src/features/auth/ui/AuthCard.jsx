import { useLanguage, LanguageSwitch } from "../../../shared/lib/i18n/language";
import { Link } from 'react-router';
import { ArrowLeft, Check, Compass } from 'lucide-react';
import { Brand } from '../../../shared/ui/atoms/Brand';

export function AuthCard({ title, subtitle, children, footer }) {
  const { t: tr, language } = useLanguage();
  return <div className="auth-pearl">
    <aside className="auth-photo">
      <div className="auth-photo-brand"><Brand inverse/></div>
      <div className="auth-photo-copy">
        <p className="auth-photo-eyebrow"><Compass size={15} aria-hidden="true"/>{tr("Perjalanan yang lebih terencana")}</p>
        <h2 className="font-editorial">{tr("Perjalanan terbaik dimulai dengan rencana yang jelas.")}</h2>
        <p className="auth-photo-description">{tr("Susun itinerary, kelola pengeluaran, dan atur perjalanan bersama—semua di satu tempat.")}</p>
        <div className="auth-photo-checks">
          <span><Check size={16} aria-hidden="true"/>{tr("Itinerary terstruktur")}</span>
          <span><Check size={16} aria-hidden="true"/>{tr("Keuangan lebih transparan")}</span>
        </div>
      </div>
      <p className="auth-photo-credit">
        {language === 'en' ? 'Photography: ' : 'Fotografi: '}
        <a href="https://www.pexels.com/photo/beach-on-sea-shore-23408174/" target="_blank" rel="noopener noreferrer">Maria Clariza Barba / Pexels</a>
        {' · '}<a href="https://www.pexels.com/license/" target="_blank" rel="noopener noreferrer">Pexels License</a>
      </p>
    </aside>
    <main className="auth-main">
      <header className="auth-header">
        <Link to="/" className="auth-home"><ArrowLeft size={16} aria-hidden="true"/>{tr("Beranda")}</Link>
        <LanguageSwitch />
      </header>
      <div className="auth-content">
        <div className="auth-mobile-brand"><Brand /></div>
        <p className="auth-eyebrow">{tr("Selamat datang di TripFlow")}</p>
        <h1 className="auth-title">{tr(title)}</h1>
        <p className="auth-subtitle">{tr(subtitle)}</p>
        <div className="auth-fields">{children}</div>
        <div className="auth-footer">{footer}</div>
      </div>
    </main>
  </div>;
}
