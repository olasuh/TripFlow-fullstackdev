import { useLanguage } from "../../../shared/lib/i18n/language";
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { Input } from '../../../shared/ui/atoms/Input';
import { IconButton } from '../../../shared/ui/atoms/IconButton';
export function PasswordField({ id, label, value, onChange, error, autoComplete }) {
  const { t: tr } = useLanguage();
    const [visible, setVisible] = useState(false);
    return <FormField id={id} label={tr(label)} required error={error}>
    <div className="relative"><Input id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={e => onChange(e.target.value)} required minLength={8} invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="pr-12"/>
      <div className="absolute right-1 top-0.5"><IconButton type="button" label={visible ? tr(`Sembunyikan ${label.toLowerCase()}`) : tr(`Tampilkan ${label.toLowerCase()}`)} icon={visible ? <EyeOff size={18}/> : <Eye size={18}/>} onClick={() => setVisible(v => !v)}/></div>
    </div>
  </FormField>;
}
