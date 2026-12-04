<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ExpenseCharge extends Model
{
    public const TYPES = ['tax', 'service', 'admin', 'rounding'];
    public const MAX_ABS_ROUNDING_IDR = 1000;

    protected $fillable = ['shared_expense_id', 'charge_type', 'amount_idr'];

    protected function casts(): array
    {
        return ['amount_idr' => 'string'];
    }

    public function sharedExpense(): BelongsTo
    {
        return $this->belongsTo(SharedExpense::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(ExpenseChargeShare::class);
    }
}
