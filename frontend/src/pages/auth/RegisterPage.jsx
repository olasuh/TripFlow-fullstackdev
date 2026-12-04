import { useLanguage } from "../../shared/lib/i18n/language";
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { AuthCard } from '../../features/auth/ui/AuthCard';
import { PasswordField } from '../../features/auth/ui/PasswordField';
import { FormField } from '../../shared/ui/molecules/FormField';
import { Input } from '../../shared/ui/atoms/Input';
import { Button } from '../../shared/ui/atoms/Button';
import { describeHttpError } from '../../shared/api/client';
import { useAuth } from '../../entities/session/model/AuthProvider';
export function RegisterPage() {
  const { t: tr } = useLanguage();
    const navigate = useNavigate();
    const { register } = useAuth();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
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
        const emailInput = e.currentTarget.elements.namedItem('register-email');

        if (!name.trim()) {
            nextErrors.name = 'Nama wajib diisi.';
        } else if (name.trim().length > 120) {
            nextErrors.name = 'Nama maksimal 120 karakter.';
        }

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

        if (!confirmation) {
            nextErrors.password_confirmation = 'Konfirmasi kata sandi wajib diisi.';
        } else if (password !== confirmation) {
            nextErrors.password_confirmation = 'Konfirmasi kata sandi tidak sesuai.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setErrors(nextErrors);
            return;
        }
        setLoading(true);
        try {
            await register({
                name: name.trim(),
                email: email.trim(),
                password,
                password_confirmation: confirmation,
            });
            navigate('/login', {
                replace: true,
                state: {
                    registered: true,
                    email: email.trim().toLowerCase(),
                },
            });
        }
        catch (error) {
            const parsed = describeHttpError(error, 'Pendaftaran gagal. Periksa data yang dimasukkan.');
            const fieldErrors = { ...parsed.errors };
            if (fieldErrors.email &&
                /already been taken/i.test(fieldErrors.email)) {
                fieldErrors.email = 'Alamat email sudah digunakan.';
            }
            setErrors(fieldErrors);
            // Pesan validasi field hanya tampil di bawah kolom terkait.
            setMessage(Object.keys(fieldErrors).length > 0
                ? ''
                : parsed.message);
        }
        finally {
            setLoading(false);
        }
    }
    return (<AuthCard title={tr("Mulai perjalananmu.")} subtitle={tr("Buat akun gratis untuk menyusun itinerary dan merencanakan biaya perjalanan.")} footer={<>{tr("Sudah punya akun?")}{' '}
          <Link to="/login" className="auth-switch-link">{tr("Masuk di sini")}</Link>
        </>}>
      <form onSubmit={submit} className="auth-form" noValidate>
        {message && (<div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {tr(message)}
          </div>)}

        <FormField id="register-name" label={tr("Nama lengkap")} required error={errors.name}>
          <Input id="register-name" autoComplete="name" autoFocus placeholder={tr("Nama kamu")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} invalid={!!errors.name} aria-describedby={errors.name ? 'register-name-error' : undefined}/>
        </FormField>

        <FormField id="register-email" label={tr("Alamat email")} required error={errors.email}>
          <Input id="register-email" type="email" autoComplete="email" placeholder={tr("nama@email.com")} value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} invalid={!!errors.email} aria-describedby={errors.email ? 'register-email-error' : undefined}/>
        </FormField>

        <PasswordField id="register-password" label={tr("Kata sandi")} value={password} onChange={setPassword} autoComplete="new-password" error={errors.password}/>

        <PasswordField id="register-confirmation" label={tr("Konfirmasi kata sandi")} value={confirmation} onChange={setConfirmation} autoComplete="new-password" error={errors.password_confirmation}/>

        <Button type="submit" size="lg" className="w-full" loading={loading}>{tr("Buat akun") + " "}<ArrowRight size={17}/>
        </Button>

        <p className="auth-form-note">{tr("Minimal 8 karakter. Setelah mendaftar, silakan masuk.")}</p>
      </form>
    </AuthCard>);
}
