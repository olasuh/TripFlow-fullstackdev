<?php

namespace App\Http\Requests;

use App\Models\Trip;
use App\Services\ExpenseChargeCalculator;
use App\Support\IdrAmount;
use App\Support\PersonalExpenseCategories;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Input shape only. The domain calculator checks semantic invariants with a locked membership snapshot. */
class StoreSharedExpenseRequest extends FormRequest
{
    public function authorize(): bool
    {
        // The controller also checks membership before reading anything. For writes,
        // FormRequest authorization prevents outsiders from seeing field validation.
        $trip = $this->route('trip');
        $user = $this->user();
        return $trip instanceof Trip && $trip->trip_type === 'group'
            && $user?->role === 'user'
            && $trip->memberships()->where('user_id', $user->getKey())->exists();
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('description'))) {
            $this->merge(['description' => trim($this->input('description'))]);
        }
    }

    public function rules(): array
    {
        return [
            'description' => ['required', 'string', 'max:255'],
            'category' => ['sometimes', 'nullable', 'string', Rule::in(PersonalExpenseCategories::keys())],
            'expense_date' => ['required', 'date_format:Y-m-d'],
            'itinerary_item_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'total_amount_idr' => ['required', 'regex:/^[1-9][0-9]*$/D'],
            'paid_by_user_id' => ['required', 'integer', 'min:1'],
            'split_method' => ['required', Rule::in(['equal', 'item', 'custom'])],
            'participant_user_ids' => ['required', 'array', 'min:1', 'list'],
            'participant_user_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'items' => ['required_if:split_method,item', 'prohibited_unless:split_method,item', 'array', 'min:1', 'list'],
            'items.*' => ['required', 'array:name,unit_price_idr,quantity,participant_user_ids'],
            'items.*.name' => ['required', 'string', 'max:160'],
            'items.*.unit_price_idr' => ['required', 'regex:/^(0|[1-9][0-9]*)$/D'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:4294967295'],
            'items.*.participant_user_ids' => ['required', 'array', 'min:1', 'list'],
            'items.*.participant_user_ids.*' => ['required', 'integer', 'min:1'],
            'custom_allocations' => ['required_if:split_method,custom', 'prohibited_unless:split_method,custom', 'array', 'min:1', 'list'],
            'custom_allocations.*' => ['required', 'array:user_id,share_amount_idr'],
            'custom_allocations.*.user_id' => ['required', 'integer', 'min:1', 'distinct'],
            'custom_allocations.*.share_amount_idr' => ['required', 'regex:/^(0|[1-9][0-9]*)$/D'],
            'additional_charges' => ['sometimes', 'array', 'list', 'max:4'],
            'additional_charges.*' => ['required', 'array:type,amount_idr'],
            'additional_charges.*.type' => ['bail', 'required', 'string', Rule::in(ExpenseChargeCalculator::TYPES), 'distinct:strict'],
            'additional_charges.*.amount_idr' => ['bail', 'required', 'string', 'regex:/^(0|-?[1-9][0-9]*)$/D'],
            // Identity and data ownership always come from the session and nested route.
            'trip_id' => ['prohibited'],
            'created_by_user_id' => ['prohibited'],
            'id' => ['prohibited'],
            'bills' => ['prohibited'],
            'allocations' => ['prohibited'],
            'status' => ['prohibited'],
            'created_at' => ['prohibited'],
            'updated_at' => ['prohibited'],
        ];
    }

    /** User-facing validation for all three methods (including Equal Split). */
    public function messages(): array
    {
        return [
            'description.required' => 'Masukkan deskripsi pengeluaran.',
            'description.max' => 'Deskripsi pengeluaran maksimal 255 karakter.',
            'category.in' => 'Kategori pengeluaran tidak tersedia.',
            'expense_date.required' => 'Pilih tanggal pengeluaran.',
            'expense_date.date_format' => 'Tanggal pengeluaran harus berformat YYYY-MM-DD.',
            'total_amount_idr.required' => 'Masukkan total pengeluaran.',
            'total_amount_idr.regex' => 'Total pengeluaran harus Rupiah bulat lebih dari Rp0.',
            'paid_by_user_id.required' => 'Pilih pembayar awal.',
            'paid_by_user_id.integer' => 'Pembayar awal tidak valid.',
            'split_method.required' => 'Pilih metode pembagian.',
            'split_method.in' => 'Metode pembagian tidak dikenal.',
            'participant_user_ids.required' => 'Pilih minimal satu peserta pengeluaran.',
            'participant_user_ids.array' => 'Daftar peserta pengeluaran tidak valid.',
            'participant_user_ids.min' => 'Pilih minimal satu peserta pengeluaran.',
            'participant_user_ids.*.distinct' => 'Peserta pengeluaran tidak boleh dipilih dua kali.',
            'participant_user_ids.*.integer' => 'Anggota yang dipilih tidak valid.',
            'items.required_if' => 'Tambahkan minimal satu item untuk Itemized Split.',
            'items.*.name.required' => 'Masukkan nama untuk setiap item.',
            'items.*.unit_price_idr.required' => 'Masukkan harga untuk setiap item.',
            'items.*.unit_price_idr.regex' => 'Harga item harus Rupiah bulat, minimal Rp0.',
            'items.*.quantity.required' => 'Masukkan jumlah untuk setiap item.',
            'items.*.quantity.integer' => 'Jumlah item harus bilangan bulat.',
            'items.*.participant_user_ids.required' => 'Pilih peserta pada setiap item.',
            'items.*.participant_user_ids.min' => 'Pilih minimal satu peserta untuk setiap item.',
            'custom_allocations.required_if' => 'Masukkan alokasi untuk setiap peserta Custom Split.',
            'custom_allocations.*.share_amount_idr.required' => 'Masukkan nominal bagian setiap anggota.',
            'custom_allocations.*.share_amount_idr.regex' => 'Nominal bagian harus Rupiah bulat, minimal Rp0.',
            'additional_charges.array' => 'Biaya tambahan harus berupa daftar.',
            'additional_charges.list' => 'Biaya tambahan harus berupa daftar berurutan.',
            'additional_charges.max' => 'Maksimal empat jenis biaya tambahan.',
            'additional_charges.*.array' => 'Biaya hanya menerima jenis dan nominal, bukan alokasi client.',
            'additional_charges.*.type.in' => 'Jenis biaya tambahan tidak dikenal.',
            'additional_charges.*.type.distinct' => 'Jenis biaya tidak boleh berulang.',
            'additional_charges.*.amount_idr.string' => 'Nominal biaya harus berupa string integer Rupiah.',
            'additional_charges.*.amount_idr.regex' => 'Nominal biaya harus berupa integer Rupiah yang valid.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $permitted = array_keys($this->rules());
            $permitted = array_filter($permitted, fn (string $name): bool => ! str_contains($name, '*'));
            foreach (array_keys($this->all()) as $key) {
                if (! in_array($key, $permitted, true)) {
                    $validator->errors()->add($key, 'Field tidak dikenal pada pengeluaran bersama.');
                }
            }
            $this->validateAdditionalCharges($validator);
            // Reject JSON boolean/float even if PHP's coercion changes type.
            $activityId = $this->input('itinerary_item_id');
            if ($activityId !== null && (is_bool($activityId) || is_float($activityId))) {
                $validator->errors()->add('itinerary_item_id', 'Kegiatan itinerary tidak valid.');
            }
            $date = $this->input('expense_date');
            if (is_string($date) && ! $validator->errors()->has('expense_date')
                && $date > now('Asia/Jakarta')->toDateString()) {
                $validator->errors()->add('expense_date', 'Tanggal pengeluaran tidak boleh di masa depan (WIB).');
            }
            foreach (['total_amount_idr' => $this->input('total_amount_idr')] as $key => $value) {
                if (! is_string($value) && ! is_int($value) || (is_string($value) || is_int($value)) && ! IdrAmount::fitsBigint($value)) {
                    $validator->errors()->add($key, 'Nominal melebihi batas BIGINT atau bukan integer Rupiah.');
                }
            }
            foreach ((array) $this->input('items', []) as $index => $item) {
                // A member may share DIFFERENT items. Reject duplicates only within
                // a single item's participants, not across the entire items array.
                $itemParticipants = is_array($item) ? ($item['participant_user_ids'] ?? null) : null;
                if (is_array($itemParticipants)) {
                    $seen = [];
                    foreach ($itemParticipants as $position => $userId) {
                        // The standard integer rule reports invalid non-scalar IDs.
                        if (! is_int($userId) && ! is_string($userId)) continue;
                        $key = (string) $userId;
                        if (isset($seen[$key])) {
                            $validator->errors()->add(
                                "items.$index.participant_user_ids.$position",
                                'Peserta tidak boleh berulang dalam item yang sama.'
                            );
                        }
                        $seen[$key] = true;
                    }
                }
                if (is_array($item) && isset($item['unit_price_idr'])) {
                    $money = $item['unit_price_idr'];
                    if ((! is_int($money) && ! is_string($money)) || ! IdrAmount::fitsBigint($money)) {
                        $validator->errors()->add("items.$index.unit_price_idr", 'Harga satuan tidak valid atau melebihi BIGINT.');
                    }
                }
            }
            foreach ((array) $this->input('custom_allocations', []) as $index => $row) {
                if (is_array($row) && isset($row['share_amount_idr'])) {
                    $money = $row['share_amount_idr'];
                    if ((! is_int($money) && ! is_string($money)) || ! IdrAmount::fitsBigint($money)) {
                        $validator->errors()->add("custom_allocations.$index.share_amount_idr", 'Nominal alokasi tidak valid atau melebihi BIGINT.');
                    }
                }
            }
        });
    }

    /** Preserve the strict charge wire contract, including explicit null/empty object. */
    private function validateAdditionalCharges(Validator $validator): void
    {
        if (! array_key_exists('additional_charges', $this->all())) return;
        if ($this->input('split_method') !== 'item') {
            $validator->errors()->add('additional_charges', 'Biaya tambahan hanya untuk Itemized Split.');
            return;
        }
        $charges = $this->input('additional_charges');
        // JSON objects with numeric keys and {} can otherwise become PHP lists.
        // Inspect the original wire shape/strings before TrimStrings normalization.
        if ($this->isJson()) {
            $raw = json_decode($this->getContent());
            if (! is_object($raw) || ! property_exists($raw, 'additional_charges')
                || ! is_array($raw->additional_charges)) {
                $validator->errors()->add('additional_charges', 'Biaya tambahan harus berupa array JSON.');
                return;
            }
            foreach ($raw->additional_charges as $index => $row) {
                if (! is_object($row) || ! isset($row->type, $row->amount_idr)
                    || ! is_string($row->type) || ! in_array($row->type, ExpenseChargeCalculator::TYPES, true)
                    || ! is_string($row->amount_idr) || preg_match('/^(0|-?[1-9][0-9]*)$/D', $row->amount_idr) !== 1) {
                    $validator->errors()->add("additional_charges.$index", 'Jenis dan nominal biaya harus valid tanpa normalisasi otomatis.');
                }
            }
        }
        if (! is_array($charges) || ! array_is_list($charges)) return;
        foreach ($charges as $index => $row) {
            if (! is_array($row) || ! isset($row['type'], $row['amount_idr'])
                || ! in_array($row['type'], ExpenseChargeCalculator::TYPES, true)) continue;
            $amount = $row['amount_idr'];
            if (! is_string($amount) || preg_match('/^(0|-?[1-9][0-9]*)$/D', $amount) !== 1) continue;
            $negative = str_starts_with($amount, '-');
            $absolute = $negative ? substr($amount, 1) : $amount;
            if (! IdrAmount::fitsBigint($absolute) || ($negative && $row['type'] !== 'rounding')
                || ($row['type'] === 'rounding' && IdrAmount::compare($absolute, ExpenseChargeCalculator::MAX_ABS_ROUNDING_IDR) > 0)) {
                $validator->errors()->add("additional_charges.$index.amount_idr", 'Nominal di luar batas biaya atau pembulatan.');
            }
        }
    }
}
