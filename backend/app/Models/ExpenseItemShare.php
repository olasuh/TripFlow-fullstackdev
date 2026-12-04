<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ExpenseItemShare extends Model
{
    protected $fillable = ['expense_item_id', 'user_id', 'amount_idr'];

    protected function casts(): array
    {
        return ['amount_idr' => 'string'];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(ExpenseItem::class, 'expense_item_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
