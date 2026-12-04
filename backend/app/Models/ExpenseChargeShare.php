<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExpenseChargeShare extends Model
{
    protected $fillable = ['expense_charge_id', 'user_id', 'amount_idr'];

    protected function casts(): array
    {
        return ['amount_idr' => 'string'];
    }

    public function charge(): BelongsTo
    {
        return $this->belongsTo(ExpenseCharge::class, 'expense_charge_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
