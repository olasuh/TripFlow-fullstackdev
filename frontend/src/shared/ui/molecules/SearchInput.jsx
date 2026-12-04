import { useLanguage } from "../../lib/i18n/language";
import { Search, X } from "lucide-react";
import { IconButton } from "../atoms/IconButton";
import { Input } from "../atoms/Input";
export function SearchInput({ value, onChange, placeholder = "Cari...", label = "Cari", }) {
  const { t: tr } = useLanguage();
    return (<div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]"/>
      <Input type="search" aria-label={tr(label)} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="pl-10 pr-10"/>
      {value && (<IconButton label={tr("Hapus pencarian")} icon={<X size={16}/>} onClick={() => onChange("")} className="absolute right-0.5 top-0.5 size-10"/>)}
    </div>);
}
