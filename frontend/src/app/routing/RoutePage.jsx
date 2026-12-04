import { Component, Suspense } from 'react';
import { motion } from 'motion/react';
import { useCoastalMotion } from '../../shared/lib/coastalMotion';
import { useLanguage } from '../../shared/lib/i18n/language';
import { Spinner } from '../../shared/ui/atoms/Spinner';
import { Button } from '../../shared/ui/atoms/Button';

function PageLoading() {
  const { t } = useLanguage();
  return <div role="status" aria-live="polite" className="flex min-h-40 items-center justify-center gap-3 px-4 text-sm text-[var(--muted)]"><Spinner /><span>{t('Memuat halaman…')}</span></div>;
}
function PageError() {
  const { t } = useLanguage();
  return <div role="alert" className="mx-auto flex min-h-40 max-w-lg flex-col items-center justify-center gap-3 p-5 text-center">
    <p>{t('Halaman gagal dimuat. Silakan coba lagi.')}</p>
    <Button variant="outline" onClick={() => window.location.reload()}>{t('Coba lagi')}</Button>
  </div>;
}
class PageBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <PageError /> : this.props.children; }
}
// Each route has its own stable key. Keep authenticated shells mounted while a
// nested page loads; do not key by URL (trip tabs share their stateful page).
export function RoutePage({ children, animateContent = true }) {
  const { enter } = useCoastalMotion();
  // No URL key or exit animation: preserve nested trip drafts and shell lifetime.
  return <PageBoundary><Suspense fallback={<PageLoading />}>{animateContent
    ? <motion.div className="min-w-0" {...enter({ duration: .46, distance: 0, opacity: .25 })}>{children}</motion.div>
    : children}</Suspense></PageBoundary>;
}
