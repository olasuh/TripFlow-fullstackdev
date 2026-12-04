<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SharedExpense extends Model
{
    protected $fillable = ['trip_id', 'itinerary_item_id', 'created_by_user_id', 'paid_by_user_id', 'description', 'category', 'expense_date', 'total_amount_idr', 'split_method'];

    protected function casts(): array
    {
        return ['expense_date' => 'date:Y-m-d', 'total_amount_idr' => 'string'];
    }

    public function trip(): BelongsTo
    {
        return $this->belongsTo(Trip::class);
    }

    public function itineraryItem(): BelongsTo
    {
        return $this->belongsTo(ItineraryItem::class, 'itinerary_item_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function payer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by_user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(ExpenseItem::class);
    }

    public function charges(): HasMany
    {
        return $this->hasMany(ExpenseCharge::class);
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(BillAllocation::class);
    }

    public function bills(): HasMany
    {
        return $this->hasMany(Bill::class);
    }
}
