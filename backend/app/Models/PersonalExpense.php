<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonalExpense extends Model
{
    protected $fillable = ['trip_id', 'user_id', 'itinerary_item_id', 'description', 'category', 'expense_date', 'amount_idr'];

    protected function casts(): array
    {
        return ['expense_date' => 'date:Y-m-d', 'amount_idr' => 'string'];
    }

    public function trip(): BelongsTo
    {
        return $this->belongsTo(Trip::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function itineraryItem(): BelongsTo
    {
        return $this->belongsTo(ItineraryItem::class, 'itinerary_item_id');
    }
}
