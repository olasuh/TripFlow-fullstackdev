<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PaymentSubmission extends Model
{
    protected $fillable = ['bill_id', 'attempt_no', 'submitted_by_user_id', 'status', 'amount_idr', 'payment_date', 'payment_method', 'reference_number', 'note', 'submitted_at', 'reviewed_at', 'reviewed_by_user_id', 'rejection_reason'];

    protected $hidden = ['payment_date', 'payment_method', 'reference_number', 'note', 'rejection_reason'];

    protected function casts(): array
    {
        return ['attempt_no' => 'integer', 'amount_idr' => 'string', 'payment_date' => 'date:Y-m-d', 'submitted_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }

    public function bill(): BelongsTo
    {
        return $this->belongsTo(Bill::class);
    }

    public function submittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by_user_id');
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_user_id');
    }

    public function proof(): HasOne
    {
        return $this->hasOne(PaymentProof::class);
    }
}
