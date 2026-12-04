import { useLanguage } from "../../shared/lib/i18n/language";
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthCard } from '../../features/auth/ui/AuthCard';
import { PasswordField } from '../../features/auth/ui/PasswordField';
import { FormField } from '../../shared/ui/molecules/FormField';
import { Input } from '../../shared/ui/atoms/Input';
import { Button } from '../../shared/ui/atoms/Button';
import { describeHttpError } from '../../shared/api/client';
import { useAuth, } from '../../entities/session/model/AuthProvider';
import { safeRedirect } from '../../entities/session/model/safeRedirect';
export function LoginPage() {
  const { t: tr } = useLanguage();
    const location = useLocation();
    const state = (location.state ?? null);
    const navigate = useNavigate();
    const { login } = useAuth();
    const [email, setEmail] = useState(state?.email ?? '');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    async function submit(e) {
        e.preventDefault();
        if (loading)
            return;
        setErrors({});
        setMessage('');

        const nextErrors = {};
        const emailInput = e.currentTarget.elements.namedItem('login-email');

        if (!email.trim()) {
            nextErrors.email = 'Alamat email wajib diisi.';
        } else if (email.trim().length > 254) {
            nextErrors.email = 'Alamat email maksimal 254 karakter.';
        } else if (!email.includes('@')) {
            nextErrors.email = 'Alamat email harus mengandung karakter @.';
        } else if (emailInput.validity.typeMismatch) {
            nextErrors.email = 'Format alamat email tidak valid.';
        }

        if (!password) {
            nextErrors.password = 'Kata sandi wajib diisi.';
        } else if (password.length < 8) {
            nextErrors.password = 'Kata sandi minimal 8 karakter.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }

        setLoading(true);
        try {
            const user = await login({
                email: email.trim(),
                password,
            });
            navigate(safeRedirect(state?.from, user), {
                replace: true,
            });
        }
        catch (error) {
            const parsed = describeHttpError(error, 'Gagal masuk. Periksa email dan kata sandi.');
            const credentialError = 'Email atau kata sandi salah.';
            const isCredentialError = parsed.message === credentialError ||
                parsed.errors.email === credentialError ||
                parsed.errors.password === credentialError;
            if (isCredentialError) {
                setErrors({});
                setMessage(credentialError);
            }
            else {
                setErrors(parsed.errors);
                setMessage(Object.keys(parsed.errors).length > 0
                    ? ''
                    : parsed.message);
            }
        }
        finally {
            setLoading(false);
        }
    }
    return (<AuthCard title={tr("Masuk ke akunmu.")} subtitle={tr("Lanjutkan merencanakan perjalanan yang berarti.")} footer={<>{tr("Belum punya akun?")}{' '}
          <Link className="auth-switch-link" to="/register">{tr("Daftar sekarang")}</Link>
        </>}>
      {state?.registered && (<div role="status" className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-4 py-3 text-sm leading-6">
          <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={19}/>{tr("Registrasi berhasil. Silakan masuk menggunakan akunmu.")}</div>)}

      <form onSubmit={submit} className="auth-form" noValidate>
        <FormField id="login-email" label={tr("Alamat email")} required error={errors.email}>
          <Input id="login-email" type="email" autoComplete="email" autoFocus placeholder={tr("nama@email.com")} value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} invalid={!!errors.email} aria-describedby={errors.email ? 'login-email-error' : undefined}/>
        </FormField>

        <PasswordField id="login-password" label={tr("Kata sandi")} value={password} onChange={setPassword} autoComplete="current-password" error={errors.password}/>

        {message && (<p role="alert" className="text-sm text-red-600 dark:text-red-300">
            {tr(message)}
          </p>)}

        <Button type="submit" size="lg" className="w-full" loading={loading}>{tr("Masuk") + " "}<ArrowRight size={17}/>
        </Button>
      </form>

      <p className="auth-form-note">{tr("Satu akun untuk pengguna dan Admin.")}</p>
    </AuthCard>);
}
