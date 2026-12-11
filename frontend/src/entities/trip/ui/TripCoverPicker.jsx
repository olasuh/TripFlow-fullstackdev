import { X } from "lucide-react";
import { useLanguage } from "../../../shared/lib/i18n/language";
import beach from "../../../assets/trip-covers/beach.webp";
import mountain from "../../../assets/trip-covers/mountain.webp";
import city from "../../../assets/trip-covers/city.webp";

export const tripCoverImages = { beach, mountain, city };

const options = [
  { value: "beach", id: "Pantai", en: "Beach" },
  { value: "mountain", id: "Gunung", en: "Mountain" },
  { value: "city", id: "Kota", en: "City" },
];

export function TripCoverPicker({ value, onChange, disabled = false }) {
  const { language } = useLanguage();

  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm font-semibold">
        {language === "en" ? "Trip cover" : "Sampul perjalanan"}
      </legend>
      <p className="text-xs text-[var(--muted)]">
        {language === "en"
          ? "Choose an optional cover for your trip."
          : "Pilih gambar untuk perjalananmu. Opsional."}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {options.map(option => (
          <label
            key={option.value}
            className={`cursor-pointer overflow-hidden rounded-xl border-2 focus-within:outline-2 focus-within:outline-[var(--focus)] ${
              value === option.value
                ? "border-[var(--primary)]"
                : "border-[var(--border)]"
            }`}
          >
            <input
              type="radio"
              name="cover_preset"
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <img
              src={tripCoverImages[option.value]}
              alt=""
              className="aspect-[4/3] w-full object-cover"
            />
            <span className="block px-2 py-2 text-center text-xs font-medium">
              {language === "en" ? option.en : option.id}
              {value === option.value ? " ✓" : ""}
            </span>
          </label>
        ))}
      </div>
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          {language === "en" ? "Remove cover" : "Hapus sampul"}
        </button>
      )}
    </fieldset>
  );
}
