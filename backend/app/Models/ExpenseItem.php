<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ExpenseItem extends Model
{
    protected $fillable = ['shared_expense_id', 'name', 'unit_price_idr', 'quantity'];

    protected function casts(): array
    {
        return ['unit_price_idr' => 'string', 'quantity' => 'integer'];
    }

    public function sharedExpense(): BelongsTo
    {
        return $this->belongsTo(SharedExpense::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(ExpenseItemShare::class);
    }
}
