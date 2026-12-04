<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaymentProof extends Model
{
    protected $fillable = ['payment_submission_id', 'disk', 'private_path', 'original_name', 'mime_type', 'size_bytes', 'sha256', 'stored_at'];

    protected $hidden = ['disk', 'private_path', 'original_name', 'mime_type', 'size_bytes', 'sha256', 'stored_at'];

    protected function casts(): array
    {
        return ['size_bytes' => 'string', 'stored_at' => 'datetime'];
    }

    public function submission(): BelongsTo
    {
        return $this->belongsTo(PaymentSubmission::class, 'payment_submission_id');
    }
}
