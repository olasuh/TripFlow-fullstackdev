<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;
    protected $fillable = ['name', 'email', 'password'];

    protected $hidden = ['password', 'remember_token', 'account_deleted_at'];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'account_deleted_at' => 'datetime'];
    }

    // Registration is not implemented at Step 07. The public user DTO must never accept role.
    public function setEmailAttribute(string $value): void
    {
        $this->attributes['email'] = mb_strtolower(trim($value));
    }

    public function ownedTrips(): HasMany
    {
        return $this->hasMany(Trip::class, 'owner_user_id');
    }

    public function tripMemberships(): HasMany
    {
        return $this->hasMany(TripMember::class);
    }

    public function trips(): BelongsToMany
    {
        return $this->belongsToMany(Trip::class, 'trip_members')->withPivot(['id', 'joined_at'])->withTimestamps();
    }

    public function createdItineraryItems(): HasMany
    {
        return $this->hasMany(ItineraryItem::class, 'created_by_user_id');
    }

    public function personalBudgets(): HasMany
    {
        return $this->hasMany(PersonalBudget::class);
    }

    public function personalExpenses(): HasMany
    {
        return $this->hasMany(PersonalExpense::class);
    }

    public function createdSharedExpenses(): HasMany
    {
        return $this->hasMany(SharedExpense::class, 'created_by_user_id');
    }

    public function paidSharedExpenses(): HasMany
    {
        return $this->hasMany(SharedExpense::class, 'paid_by_user_id');
    }

    public function itemShares(): HasMany
    {
        return $this->hasMany(ExpenseItemShare::class);
    }

    public function billAllocations(): HasMany
    {
        return $this->hasMany(BillAllocation::class);
    }

    public function billsAsDebtor(): HasMany
    {
        return $this->hasMany(Bill::class, 'debtor_user_id');
    }

    public function submittedPayments(): HasMany
    {
        return $this->hasMany(PaymentSubmission::class, 'submitted_by_user_id');
    }

    public function reviewedPayments(): HasMany
    {
        return $this->hasMany(PaymentSubmission::class, 'reviewed_by_user_id');
    }
}
