import { BedDouble, Camera, CarFront, Coffee, Compass, Landmark, ShoppingBag, UtensilsCrossed, Waves } from 'lucide-react';

// Stable values match Laravel's allowed category keys. Labels are presentation-only.
export const ITINERARY_CATEGORIES = [
  { value: 'restaurant', label: 'Restoran', Icon: UtensilsCrossed, example: 'Rumah Makan Bu Inem', detail: 'Makan siang atau malam bersama' },
  { value: 'cafe', label: 'Kafe', Icon: Coffee, example: 'Kafe Senja', detail: 'Ngopi dan istirahat' },
  { value: 'beach', label: 'Pantai', Icon: Waves, example: 'Pantai Air Manis', detail: 'Bermain di pantai dan melihat sunset' },
  { value: 'museum', label: 'Museum', Icon: Landmark, example: 'Museum Adityawarman', detail: 'Melihat koleksi dan sejarah daerah' },
  { value: 'sightseeing', label: 'Jalan-jalan', Icon: Camera, example: 'Keliling Kota Tua', detail: 'Jalan santai dan berfoto' },
  { value: 'accommodation', label: 'Penginapan', Icon: BedDouble, example: 'Hotel Pesisir', detail: 'Check-in dan istirahat' },
  { value: 'transport', label: 'Transportasi', Icon: CarFront, example: 'Berangkat ke pantai', detail: 'Perjalanan menggunakan mobil' },
  { value: 'shopping', label: 'Belanja', Icon: ShoppingBag, example: 'Pasar Raya', detail: 'Belanja oleh-oleh' },
  { value: 'other', label: 'Lainnya', Icon: Compass, example: 'Kegiatan lainnya', detail: 'Tuliskan tujuan atau rencana kegiatan' },
];

export function itineraryCategory(value) {
  return ITINERARY_CATEGORIES.find((category) => category.value === value)
    ?? ITINERARY_CATEGORIES[ITINERARY_CATEGORIES.length - 1];
}
