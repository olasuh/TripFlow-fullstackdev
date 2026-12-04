<?php

namespace App\Http\Requests;

use App\Models\PersonalExpense;
use App\Models\Trip;
use Illuminate\Foundation\Http\FormRequest;
use App\Support\IdrAmount;
use Illuminate\Validation\Validator;

abstract class PersonalFinanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $trip = $this->route('trip');
        if (! $user || ! $trip instanceof Trip || $user->role !== 'user') {
            return false;
        }
        if ((int) $trip->owner_user_id !== (int) $user->getKey()
            && ! $trip->memberships()->where('user_id', $user->getKey())->exists()) {
            abort(404);
        }
        $expense = $this->route('expense');
        if ($expense instanceof PersonalExpense && (
            (int) $expense->trip_id !== (int) $trip->getKey()
            || (int) $expense->user_id !== (int) $user->getKey()
        )) {
            abort(404);
        }
        return true;
    }

    protected function prepareForValidation(): void
    {
        $fields = [];
        foreach (['amount_idr', 'description', 'category', 'expense_date'] as $key) {
            if ($this->exists($key) && is_string($this->input($key))) {
                $fields[$key] = trim($this->input($key));
            }
        }
        $this->merge($fields);
    }

    protected function validateAmount(Validator $validator, bool $allowZero): void
    {
        $value = $this->input('amount_idr');
        if ($value === null || $validator->errors()->has('amount_idr')) {
            return;
        }
        // JSON bool/float values are not integer Rupiah, even if castable to digits.
        if (! is_string($value) && ! is_int($value)) {
            $validator->errors()->add('amount_idr', 'Nominal harus dikirim sebagai angka bulat atau string digit Rupiah.');
            return;
        }
        if (! IdrAmount::fitsBigint($value)) {
            $validator->errors()->add('amount_idr', 'Nominal melebihi batas bilangan Rupiah yang didukung.');
        } elseif (! $allowZero && IdrAmount::compare($value, '0') === 0) {
            $validator->errors()->add('amount_idr', 'Pengeluaran harus lebih besar dari Rp0.');
        }
    }
}
