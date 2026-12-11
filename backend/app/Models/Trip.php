<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Builder;

class Trip extends Model
{
    use HasFactory, SoftDeletes;

    public function scopeNotHiddenFor(Builder $query, int $userId): Builder
    {
        return $query->whereDoesntHave('memberships', fn (Builder $members) => $members
            ->where('user_id', $userId)->whereNotNull('hidden_at'));
    }
    /** Calendar-only classification. Never mutate the lifecycle or its permissions. */
    public function scheduleStatus(?string $todayWib = null): string
    {
        $todayWib ??= now('Asia/Jakarta')->toDateString();
        if ($this->status === 'ended' || $this->end_date->toDateString() < $todayWib) {
            return 'completed';
        }
        return $this->start_date->toDateString() > $todayWib ? 'upcoming' : 'active';
    }

    public function scopeScheduleStatus(Builder $query, string $status, string $todayWib): Builder
    {
        return match ($status) {
            'upcoming' => $query->where('status', 'active')->where('start_date', '>', $todayWib),
            'active' => $query->where('status', 'active')->where('start_date', '<=', $todayWib)->where('end_date', '>=', $todayWib),
            'completed' => $query->where(fn (Builder $q) => $q->where('status', 'ended')
                ->orWhere(fn (Builder $open) => $open->where('status', 'active')->where('end_date', '<', $todayWib))),
        };
    }

    protected $fillable = ['cover_preset', 'owner_user_id', 'title', 'description', 'destination', 'start_date', 'end_date', 'trip_type', 'status', 'invitation_code', 'ended_at'];

    protected function casts(): array
    {
        return ['start_date' => 'date:Y-m-d', 'end_date' => 'date:Y-m-d', 'ended_at' => 'datetime'];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(TripMember::class);
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'trip_members')->withPivot(['id', 'joined_at'])->withTimestamps();
    }

    public function itineraryItems(): HasMany
    {
        return $this->hasMany(ItineraryItem::class);
    }

    public function personalBudgets(): HasMany
    {
        return $this->hasMany(PersonalBudget::class);
    }

    public function personalExpenses(): HasMany
    {
        return $this->hasMany(PersonalExpense::class);
    }

    public function sharedExpenses(): HasMany
    {
        return $this->hasMany(SharedExpense::class);
    }
}
