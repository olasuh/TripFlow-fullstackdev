<?php

namespace App\Http\Requests;

use Illuminate\Validation\Validator;

final class PersonalBudgetRequest extends PersonalFinanceRequest
{
    public function rules(): array
    {
        return [
            'amount_idr' => ['required', 'regex:/^(0|[1-9][0-9]*)$/D'],
            'trip_id' => ['prohibited'],
            'user_id' => ['prohibited'],
            'id' => ['prohibited'],
            'expenses' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(fn (Validator $validator) => $this->validateAmount($validator, true));
    }

    public function messages(): array
    {
        return [
            'amount_idr.required' => 'Anggaran wajib diisi, termasuk bila Rp0.',
            'amount_idr.regex' => 'Anggaran harus bilangan Rupiah bulat minimal 0, tanpa titik.',
        ];
    }
}
