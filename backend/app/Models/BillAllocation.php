<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BillAllocation extends Model
{
    protected $fillable = ['shared_expense_id', 'user_id', 'share_amount_idr'];

    protected function casts(): array
    {
        return ['share_amount_idr' => 'string'];
    }

    public function sharedExpense(): BelongsTo
    {
        return $this->belongsTo(SharedExpense::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
