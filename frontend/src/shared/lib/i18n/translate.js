import { en } from './catalog.js';

// Pattern rules apply only to system-generated presentation messages. Captured
// names, values and user-entered descriptions are preserved verbatim.
const patterns = [
  [/^Buka detail (.+)$/s, 'Open details for $1'],
  [/^Lihat detail (.+)$/s, 'View details for $1'],
  [/^Kelola perjalanan (.+)$/s, 'Manage trip $1'],
  [/^Aksi (.+)$/s, 'Actions for $1'],
  [/^Aktivitas (.+)$/s, 'Activity $1'],
  [/^Anggota #(\d+)$/, 'Member #$1'],
  [/^Bagian (.+) \(Rp\)$/s, '$1’s share (Rp)'],
  [/^Nama item (\d+)$/, 'Item name $1'],
  [/^Hapus item (\d+)$/, 'Remove item $1'],
  [/^Hapus (.+)$/s, 'Delete $1'],
  [/^Ubah (.+)$/s, 'Edit $1'],
  [/^Naikkan (.+)$/s, 'Move up $1'],
  [/^Turunkan (.+)$/s, 'Move down $1'],
  [/^Tandai selesai: (.+)$/s, 'Mark complete: $1'],
  [/^Batalkan status selesai: (.+)$/s, 'Mark incomplete: $1'],
  [/^Sembunyikan (kata sandi|konfirmasi kata sandi|password|confirm password)$/i, (_, v) => `Hide ${translate('en', v.toLowerCase()==='kata sandi'?'Kata sandi':v.toLowerCase()==='konfirmasi kata sandi'?'Konfirmasi kata sandi':v).toLowerCase()}`],
  [/^Tampilkan (kata sandi|konfirmasi kata sandi|password|confirm password)$/i, (_, v) => `Show ${translate('en', v.toLowerCase()==='kata sandi'?'Kata sandi':v.toLowerCase()==='konfirmasi kata sandi'?'Konfirmasi kata sandi':v).toLowerCase()}`],
  [/^(.+), format 24 jam$/s, '$1, 24-hour format'],
  [/^(.+) - jam$/s, '$1 - hour'],
  [/^(.+) - menit$/s, '$1 - minute'],
  [/^Contoh ([^:]+): (.+)$/s, (_, category, example) => `Example ${translate('en', category.charAt(0).toUpperCase()+category.slice(1)).toLowerCase()}: ${translate('en', example)}`],
  [/^Contoh: (.+)$/s, (_, example) => `Example: ${translate('en', example)}`],
  [/^Tanggal (.+)$/s, 'Date $1'],
  [/^Terakhir diperiksa: (.+) WIB$/s, 'Last checked: $1 WIB'],
  [/^(\d+) item terdeteksi$/, '$1 items detected'],
  [/^(\d+) item$/, '$1 items'],
  [/^(\d+) transaksi$/, '$1 transactions'],
  [/^(.+), di luar perjalanan$/s, '$1, outside trip dates'],
  [/^(.+), (\d+) kegiatan, (\d+) selesai$/s, '$1, $2 activities, $3 completed'],
  [/^Masukkan nominal bagian (.+)\.$/s, 'Enter the share amount for $1.'],
  [/^Nominal bagian (.+) harus berupa Rupiah bulat, minimal Rp0\.$/s, '$1’s share must be whole Rupiah, at least Rp0.'],
  [/^Isi nama item ke-(\d+)\.$/, 'Enter a name for item #$1.'],
  [/^Harga item ke-(\d+) harus berupa Rupiah bulat, minimal Rp0\.$/, 'Price of item #$1 must be whole Rupiah, at least Rp0.'],
  [/^Jumlah item ke-(\d+) harus bilangan bulat lebih dari nol\.$/, 'Quantity of item #$1 must be a positive whole number.'],
  [/^Pilih peserta item ke-(\d+) tanpa anggota ganda\.$/, 'Choose participants for item #$1 without duplicates.'],
  [/^Total alokasi (.+) belum sesuai dengan total pengeluaran (.+)\. (Kurang|Lebih) (.+)\.$/s, (_,a,b,c,d) => `Allocation total ${a} does not match expense total ${b}. ${translate('en',c)} ${d}.`],
  [/^Kegiatan “(.+)” akan dihapus dari itinerary\.$/s, 'Activity “$1” will be deleted from the itinerary.'],
  [/^Pengeluaran “(.+)” akan dihapus dari catatan pribadimu\.$/s, 'Expense “$1” will be deleted from your personal records.'],
  [/^Pengeluaran “(.+)” \((.+)\) beserta seluruh alokasi dan tagihan terkait akan dihapus permanen\. Tindakan ini tidak dapat dibatalkan\.$/s, 'Expense “$1” ($2), all allocations and related bills will be permanently deleted. This action cannot be undone.'],
  [/^Pengeluaran “(.+)” beserta alokasi dan tagihan terkait berhasil dihapus\.$/s, 'Expense “$1”, its allocations and related bills were deleted.'],
  [/^Pengeluaran "(.+)" berhasil (diperbarui|disimpan)\.$/s, (_, name, action) => `Expense "${name}" successfully ${action==='diperbarui'?'updated':'saved'}.`],
  [/^Pembayar akan menerima alasan penolakan: (.+)$/s, 'The payer will receive the rejection reason: $1'],
  [/^Periksa pembayaran dari (.+)$/s, 'Review payment from $1'],
  [/^Perjalanan (.+) akan hilang (dari daftar dan akses semua anggota|dari daftar dan aksesmu)\. Data tersimpan di sistem tetapi tidak dapat dipulihkan dari aplikasi\. Semua tagihan harus terkonfirmasi\.$/s, (_,n,who)=>`Trip ${n} will be removed ${who==='dari daftar dan akses semua anggota'?'from all members’ lists and access':'from your list and access'}. Data remains in the system but cannot be restored in the app. All bills must be confirmed.`],
  [/^Perjalanan (.+) akan kembali tampil di daftar Selesai dan Beranda\.$/s, 'Trip $1 will appear again in Completed and Home.'],
  [/^Perjalanan (.+) hanya disembunyikan dari Beranda dan daftar perjalananmu\. Anggota lain tidak terpengaruh; Keuangan dan kewajiban tetap tersedia\. Kamu dapat menampilkannya kembali\.$/s, 'Trip $1 is hidden only from your Home and trip list. Other members are unaffected; finances and obligations remain available. You can restore it.'],
  [/^(.+) dari (.+) telah digunakan\.$/s, '$1 of $2 has been used.'],
  [/^Selisih (kurang|lebih) (.+) — periksa kembali$/s, (_,dir,value)=>`Difference ${dir==='kurang'?'short by':'over by'} ${value} — review again`],
  [/^Waktu (.+): (.+) sampai (.+) WIB$/s, 'Time $1: $2 to $3 WIB'],
  [/^Waktu (.+): (.+) WIB, selesai fleksibel$/s, 'Time $1: $2 WIB, flexible end'],
];

export function translate(language, value) {
  if (language !== 'en' || typeof value !== 'string' || !value.trim()) return value;
  const key = value.trim();
  const prefix = value.match(/^\s*/)[0];
  const suffix = value.match(/\s*$/)[0];
  if (Object.hasOwn(en, key)) return prefix + en[key] + suffix;
  for (const [pattern, replacement] of patterns) {
    if (pattern.test(key)) return prefix + key.replace(pattern, replacement) + suffix;
  }
  // Unknown server/OCR messages remain intact rather than inventing a meaning.
  return value;
}
