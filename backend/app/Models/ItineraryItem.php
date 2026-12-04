<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ItineraryItem extends Model
{
    protected $fillable = ['trip_id', 'created_by_user_id', 'title', 'category', 'location', 'activity_date', 'start_time', 'end_time', 'estimated_cost_idr', 'notes', 'sort_order'];

    protected function casts(): array
    {
        return ['activity_date' => 'date:Y-m-d', 'estimated_cost_idr' => 'string', 'sort_order' => 'integer', 'is_completed' => 'boolean'];
    }

    public function trip(): BelongsTo
    {
        return $this->belongsTo(Trip::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
