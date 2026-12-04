<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Bill extends Model
{
    protected $fillable = ['shared_expense_id', 'debtor_user_id', 'amount_idr'];

    protected function casts(): array
    {
        return ['amount_idr' => 'string'];
    }

    public function sharedExpense(): BelongsTo
    {
        return $this->belongsTo(SharedExpense::class);
    }

    public function debtor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'debtor_user_id');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(PaymentSubmission::class)->orderBy('attempt_no');
    }

    public function latestSubmission(): HasOne
    {
        return $this->hasOne(PaymentSubmission::class)->ofMany('attempt_no', 'max');
    }

    // Derived only; there is no `bills.status` column.
    public function paymentStatus(): string
    {
        return $this->latestSubmission?->status ?? 'unpaid';
    }
}
