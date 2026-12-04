<?php

namespace App\Http\Requests;

use App\Support\PersonalExpenseCategories;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

final class PersonalExpenseRequest extends PersonalFinanceRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';
        return [
            'description' => [$required, 'required', 'string', 'max:255'],
            'category' => ['sometimes', 'nullable', 'string', Rule::in(PersonalExpenseCategories::keys())],
            'expense_date' => [$required, 'required', 'date_format:Y-m-d'],
            'amount_idr' => [$required, 'required', 'regex:/^[1-9][0-9]*$/D'],
            'itinerary_item_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'user_id' => ['prohibited'],
            'trip_id' => ['prohibited'],
            'id' => ['prohibited'],
            'created_at' => ['prohibited'],
            'updated_at' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $this->validateAmount($validator, false);
            // Do not silently coerce JSON booleans or floats into itinerary IDs.
            $itemId = $this->input('itinerary_item_id');
            if ($itemId !== null && (is_bool($itemId) || is_float($itemId))) {
                $validator->errors()->add('itinerary_item_id', 'Kegiatan itinerary tidak valid.');
            }
            $date = $this->input('expense_date');
            if ($date !== null && ! $validator->errors()->has('expense_date')
                && $date > now('Asia/Jakarta')->toDateString()) {
                $validator->errors()->add('expense_date', 'Tanggal pengeluaran tidak boleh di masa depan (WIB).');
            }
        });
    }

    public function messages(): array
    {
        return [
            'description.required' => 'Nama pengeluaran wajib diisi.',
            'description.max' => 'Nama pengeluaran maksimal 255 karakter.',
            'expense_date.required' => 'Tanggal pengeluaran wajib diisi.',
            'expense_date.date_format' => 'Tanggal harus YYYY-MM-DD.',
            'amount_idr.required' => 'Nominal pengeluaran wajib diisi.',
            'amount_idr.regex' => 'Nominal pengeluaran harus Rupiah bulat lebih besar dari 0.',
            'category.in' => 'Pilih salah satu kategori sistem.',
            'itinerary_item_id.integer' => 'Kegiatan itinerary tidak valid.',
            'itinerary_item_id.min' => 'Kegiatan itinerary tidak valid.',
        ];
    }
}
