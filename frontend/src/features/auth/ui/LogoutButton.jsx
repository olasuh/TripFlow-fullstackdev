import { useLanguage } from "../../../shared/lib/i18n/language";
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../../entities/session/model/AuthProvider';
import { describeHttpError } from '../../../shared/api/client';
import { useToast } from '../../../shared/ui/organisms/ToastProvider';
export function LogoutButton({ className = '', compact = false, appearance = 'default' }) {
  const { t: tr } = useLanguage();
    const { logout } = useAuth();
    const { notify } = useToast();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const handleLogout = async () => {
        if (busy)
            return;
        setBusy(true);
        try {
            await logout();
            navigate('/login', { replace: true });
            notify('Berhasil keluar dari TripFlow.', 'success');
        }
        catch (error) {
            const parsed = describeHttpError(error, 'Gagal keluar. Silakan coba kembali.');
            // Expired session: route guard will redirect, never retry a POST.
            if (parsed.status === 401 || parsed.status === 419) {
                navigate('/login', { replace: true });
            }
            notify(parsed.message, 'error');
        }
        finally {
            setBusy(false);
        }
    };
    const tone = appearance === 'profile'
        ? 'bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--focus)]'
        : appearance === 'sidebar'
            ? 'text-[var(--focus)] hover:bg-[var(--surface-muted)]'
            : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]';
    return <button type="button" data-tripflow-leave="logout" onClick={handleLogout} disabled={busy} aria-label={tr(busy ? 'Sedang keluar…' : 'Keluar')} title={compact ? tr(busy ? 'Sedang keluar…' : 'Keluar') : undefined} className={`flex min-h-11 w-full items-center gap-3 rounded-xl ${compact ? "justify-center px-0" : appearance === "profile" ? "justify-center px-3" : "px-3"} py-2 text-sm font-medium ${tone} transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}><LogOut size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0"/><span className={compact ? "sr-only" : undefined}>{busy ? tr('Sedang keluar…') : tr('Keluar')}</span></button>;
}
