import { useLanguage } from "../../shared/lib/i18n/language";
import { useState } from "react";
import { ArrowRight, Bell, CalendarDays, ShieldCheck } from "lucide-react";
import { Button } from "../../shared/ui/atoms/Button";
import { Badge } from "../../shared/ui/atoms/Badge";
import { Input } from "../../shared/ui/atoms/Input";
import { Label } from "../../shared/ui/atoms/Label";
import { IconButton } from "../../shared/ui/atoms/IconButton";
import { Spinner } from "../../shared/ui/atoms/Spinner";
import { Skeleton } from "../../shared/ui/atoms/Skeleton";
import { FormField } from "../../shared/ui/molecules/FormField";
import { SearchInput } from "../../shared/ui/molecules/SearchInput";
import { DateRangeField } from "../../shared/ui/molecules/DateRangeField";
import { EmptyState } from "../../shared/ui/molecules/EmptyState";
import { Modal } from "../../shared/ui/organisms/Modal";
import { ConfirmDialog } from "../../shared/ui/organisms/ConfirmDialog";
import { useToast } from "../../shared/ui/organisms/ToastProvider";
export function UIShowcasePage() {
  const { t: tr } = useLanguage();
    const [query, setQuery] = useState(""), [start, setStart] = useState(""), [end, setEnd] = useState("");
    const [dialog, setDialog] = useState(false), [confirm, setConfirm] = useState(false);
    const { notify } = useToast();
    return (<div className="space-y-8">
      <div>
        <Badge>UI TESTING ONLY</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{tr("Komponen TripFlow")}</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{tr("Pratinjau komponen generik. Tidak ada data backend yang dibuat atau dimodifikasi.")}</p>
      </div>
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="mb-5 text-lg font-bold">Atoms & feedback</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => notify("Tampilan toast berfungsi. Tidak ada data yang disimpan.", "success")}>{tr("Contoh toast") + " "}<ArrowRight size={16}/>
          </Button>
          <Button variant="secondary" onClick={() => setDialog(true)}>
            Modal
          </Button>
          <Button variant="outline" onClick={() => setConfirm(true)}>
            Confirm dialog
          </Button>
          <Button variant="ghost">Ghost button</Button>
          <Button variant="danger">Danger</Button>
          <IconButton icon={<Bell size={18}/>} label="Lihat ikon notifikasi (contoh)" onClick={() => notify("Ini contoh notifikasi UI.")}/>
          <Badge>{tr("Netral")}</Badge>
          <Badge tone="success">{tr("Sukses")}</Badge>
          <Badge tone="warning">{tr("Menunggu")}</Badge>
          <Badge tone="danger">{tr("Ditolak")}</Badge>
          <Spinner size="sm"/>
        </div>
        <div className="mt-6 flex flex-col gap-3">
          <Skeleton className="h-4 w-2/3"/>
          <Skeleton className="h-4 w-1/2"/>
        </div>
      </section>
      <section className="grid gap-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 md:grid-cols-2">
        <div className="space-y-5">
          <h2 className="text-lg font-bold">Forms & fields</h2>
          <FormField id="showcase-name" label={tr("Nama perjalanan")} helper="Contoh field, belum ada penyimpanan.">
            <Input id="showcase-name" placeholder={tr("Mis. Liburan akhir pekan")}/>
          </FormField>
          <div className="space-y-2">
            <Label htmlFor="showcase-search">{tr("Pencarian")}</Label>
            <SearchInput label={tr("Cari contoh komponen")} value={query} onChange={setQuery} placeholder={tr("Cari aktivitas...")}/>
          </div>
          <DateRangeField start={start} end={end} onStartChange={setStart} onEndChange={setEnd}/>
        </div>
        <div>
          <h2 className="mb-5 text-lg font-bold">Empty state</h2>
          <EmptyState title={tr("Belum ada data")} description="Komponen tetap jelas bahkan saat belum ada konten untuk ditampilkan." icon={<CalendarDays size={23}/>}/>
        </div>
      </section>
      <Modal open={dialog} onClose={() => setDialog(false)} title={tr("Contoh modal")} description="Dialog ini hanya demonstrasi komponen yang dapat ditutup dengan Escape.">
        <p className="mb-6 text-sm leading-6 text-[var(--muted)]">{tr("Konten modal tidak terhubung ke fitur bisnis.")}</p>
        <Button variant="outline" onClick={() => setDialog(false)}>{tr("Tutup modal")}</Button>
      </Modal>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => notify("Contoh konfirmasi diterima. Tidak ada data berubah.", "success")} title="Konfirmasi contoh" description="Ini hanya simulasi perilaku UI, tanpa operasi database." confirmLabel={tr("Ya, lanjut")}/>
      <p className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <ShieldCheck size={16}/>{" " + tr("Akses halaman ini hanya untuk mengecek desain dan interaksi UI.")}</p>
    </div>);
}
