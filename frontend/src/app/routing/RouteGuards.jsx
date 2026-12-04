import { useLanguage } from "../../shared/lib/i18n/language";
import { Navigate, Outlet, useLocation } from 'react-router';
import { Spinner } from '../../shared/ui/atoms/Spinner';
import { useAuth } from '../../entities/session/model/AuthProvider';
import { safeRedirect } from '../../entities/session/model/safeRedirect';
export function SessionLoading() {
  const { t: tr } = useLanguage();
    return <main className="flex min-h-screen items-center justify-center bg-[var(--canvas)] text-[var(--text)]" role="status" aria-live="polite">
    <div className="flex items-center gap-3 text-sm font-medium text-[var(--muted)]"><Spinner />{" " + tr("Memeriksa sesi TripFlow…")}</div>
  </main>;
}
export function Protected({ role }) {
    const { status, user } = useAuth();
    const location = useLocation();
    if (status === 'loading')
        return <SessionLoading />;
    if (status !== 'authenticated' || !user) {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }}/>;
    }
    if (user.role !== role)
        return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace/>;
    return <Outlet />;
}
export function GuestOnly({ children }) {
    const location = useLocation();
    const { status, user } = useAuth();
    if (status === 'loading')
        return <SessionLoading />;
    if (user)
        return <Navigate to={safeRedirect(location.pathname === "/login" ? location.state?.from : undefined, user)} replace/>;
    return <>{children}</>;
}
export function HomeRoute({ children }) {
    return <GuestOnly>{children}</GuestOnly>;
}
