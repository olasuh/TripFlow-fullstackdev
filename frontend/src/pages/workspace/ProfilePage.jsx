import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from "react";
import { CircleUserRound, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { useAuth } from "../../entities/session/model/AuthProvider";
import { DeleteAccount } from "../../features/account/ui/DeleteAccount";
import { LogoutButton } from "../../features/auth/ui/LogoutButton";
import { describeHttpError } from "../../shared/api/client";
import { useUnsavedChangesGuard } from "../../shared/lib/useUnsavedChangesGuard";
import { Button } from "../../shared/ui/atoms/Button";
import { Input } from "../../shared/ui/atoms/Input";
import { FormField } from "../../shared/ui/molecules/FormField";
import { useToast } from "../../shared/ui/organisms/ToastProvider";
export function ProfilePage({ admin = false }) {
  const { t: tr } = useLanguage();
    const { user, updateProfile } = useAuth();
    const { notify } = useToast();
    const isAdmin = admin || user?.role === "admin";
    const [name, setName] = useState(user?.name ?? "");
    const [email, setEmail] = useState(user?.email ?? "");
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);
    // The session identity changes after a successful update, without relogin.
    useEffect(() => {
        setName(user?.name ?? "");
        setEmail(user?.email ?? "");
    }, [user?.id, user?.name, user?.email]);
    const changed = Boolean(user && (name !== user.name || email !== user.email));
    useUnsavedChangesGuard(!isAdmin && (changed || saving));
    function discard() {
        setName(user?.name ?? "");
        setEmail(user?.email ?? "");
        setErrors({});
        setMessage("");
    }
    async function submit(event) {
        event.preventDefault();
        if (isAdmin || saving || !changed || !user)
            return;
        setErrors({});
        setMessage("");
        const nextName = name.trim();
        const nextEmail = email.trim().toLowerCase();
        const fieldErrors = {};
        if (!nextName)
            fieldErrors.name = "Nama wajib diisi.";
        else if (nextName.length > 120)
            fieldErrors.name = "Nama maksimal 120 karakter.";
        if (!nextEmail)
            fieldErrors.email = "Alamat email wajib diisi.";
        else if (nextEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
            fieldErrors.email = "Format alamat email tidak valid.";
        }
        if (Object.keys(fieldErrors).length) {
            setErrors(fieldErrors);
            return;
        }
        setSaving(true);
        try {
            await updateProfile({ name: nextName, email: nextEmail });
            notify("Profil berhasil diperbarui.", "success");
        }
        catch (error) {
            const problem = describeHttpError(error, "Profil gagal diperbarui. Silakan coba lagi.");
            setErrors(problem.errors);
            if (!Object.keys(problem.errors).length)
                setMessage(problem.message);
        }
        finally {
            setSaving(false);
        }
    }
    return (<section className="mx-auto min-w-0 max-w-2xl space-y-4 sm:space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-[.10em] text-[var(--muted)]">{isAdmin ? tr("PROFIL ADMIN") : tr("PROFIL PENGGUNA")}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{tr("Profil akun")}</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {isAdmin
            ? tr("Informasi akun Administrator hanya dapat dilihat.")
            : tr("Kelola nama dan alamat email yang digunakan untuk masuk ke TripFlow.")}
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[var(--border)] pb-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)]">
            <CircleUserRound size={24} aria-hidden="true"/>
          </span>
          <div className="min-w-0">
            <p className="break-words font-semibold">{user?.name}</p>
            <p className="text-xs text-[var(--muted)]">
              {isAdmin ? "Administrator" : tr("Pengguna TripFlow")}
            </p>
          </div>
        </div>

        {isAdmin ? (<dl className="space-y-4 text-sm">
            <div>
              <dt className="text-[var(--muted)]">{tr("Nama")}</dt>
              <dd className="mt-1 break-words font-medium">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">Email</dt>
              <dd className="mt-1 break-all font-medium">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)]">{tr("Peran")}</dt>
              <dd className="mt-1 inline-flex items-center gap-2 font-medium">
                <ShieldCheck size={16} aria-hidden="true"/> Admin
              </dd>
            </div>
          </dl>) : (<form onSubmit={submit} noValidate className="space-y-4">
            {message && (<p role="alert" className="rounded-xl border border-[var(--danger-ink)] bg-[var(--danger-surface)] px-3 py-2 text-sm text-[var(--danger-ink)]">
                {tr(message)}
              </p>)}
            <FormField id="profile-name" label={tr("Nama lengkap")} required error={errors.name}>
              <Input id="profile-name" autoComplete="name" value={name} onChange={(event) => {
                setName(event.target.value);
                setErrors((current) => ({ ...current, name: "" }));
            }} maxLength={120} invalid={Boolean(errors.name)} aria-describedby={errors.name ? "profile-name-error" : undefined} required disabled={saving}/>
            </FormField>
            <FormField id="profile-email" label={tr("Alamat email")} required error={errors.email} helper={tr("Perubahan email tidak akan mengakhiri sesi yang sedang aktif.")}>
              <Input id="profile-email" type="email" autoComplete="email" value={email} onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: "" }));
            }} maxLength={254} invalid={Boolean(errors.email)} aria-describedby={errors.email ? "profile-email-error" : "profile-email-help"} required disabled={saving}/>
            </FormField>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" className="flex-1 sm:flex-none" loading={saving} disabled={!changed}>
                <Save size={16} aria-hidden="true"/>{" " + tr("Simpan perubahan")}</Button>
              <Button type="button" variant="ghost" className="flex-1 sm:flex-none" disabled={!changed || saving} onClick={discard}>
                <RotateCcw size={16} aria-hidden="true"/>{" " + tr("Batalkan")}</Button>
            </div>
            <p className="text-xs leading-5 text-[var(--muted)]">{tr("Perubahan disimpan ke akunmu sendiri. Kata sandi dan peran tidak dapat diubah di halaman ini.")}</p>
          </form>)}

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <LogoutButton appearance="profile"/>
        </div>
      </div>
      {!isAdmin && user && <DeleteAccount disabled={changed || saving}/>}
    </section>);
}
