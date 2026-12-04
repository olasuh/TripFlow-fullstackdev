<?php

namespace App\Http\Requests;

use App\Models\SharedExpense;
use App\Models\Trip;

/** Full replacement of a shared expense; same validation rules as creation. */
final class UpdateSharedExpenseRequest extends StoreSharedExpenseRequest
{
    public function authorize(): bool
    {
        if (! parent::authorize()) return false;
        $trip = $this->route('trip');
        $expense = $this->route('expense');
        $user = $this->user();
        if (! $trip instanceof Trip || ! $expense instanceof SharedExpense || ! $user) return false;
        abort_unless((int) $expense->trip_id === (int) $trip->getKey(), 404);
        return (int) $expense->created_by_user_id === (int) $user->getKey()
            || (int) $trip->owner_user_id === (int) $user->getKey();
    }
}
