<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonalBudget extends Model
{
    protected $fillable = ['trip_id', 'user_id', 'amount_idr'];

    protected function casts(): array
    {
        return ['amount_idr' => 'string'];
    }

    public function trip(): BelongsTo
    {
        return $this->belongsTo(Trip::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
