<?php

namespace App\Policies;

use App\Models\Trip;
use App\Models\User;

final class TripPolicy
{
    // Ended state is checked separately to return TRIP_ENDED (409), not a misleading 403.
    public function update(User $user, Trip $trip): bool
    {
        return $user->role === 'user' && (int) $trip->owner_user_id === (int) $user->getKey();
    }

    public function end(User $user, Trip $trip): bool
    {
        return $this->update($user, $trip);
    }

    /** Personal finances are always scoped to the signed-in user, not to the trip owner. */
    public function viewPersonalFinance(User $user, Trip $trip): bool
    {
        return $this->viewItinerary($user, $trip);
    }

    public function managePersonalFinance(User $user, Trip $trip): bool
    {
        return $this->viewPersonalFinance($user, $trip);
    }

    /** Members of a group can read shared expenses; ended trips remain readable. */
    public function viewSharedExpenses(User $user, Trip $trip): bool
    {
        return $trip->trip_type === 'group' && $this->viewItinerary($user, $trip);
    }

    /** Writes also require an active trip, checked under a DB lock by the service. */
    public function createSharedExpense(User $user, Trip $trip): bool
    {
        return $this->viewSharedExpenses($user, $trip);
    }

    /** Owner and registered group members can read itinerary, including ended trips. */
    public function viewItinerary(User $user, Trip $trip): bool
    {
        return $user->role === 'user' && (
            (int) $trip->owner_user_id === (int) $user->getKey()
            || $trip->memberships()->where('user_id', $user->getKey())->exists()
        );
    }

    public function createItinerary(User $user, Trip $trip): bool
    {
        return $this->viewItinerary($user, $trip);
    }

    /** All trip participants can check/uncheck activities; ended trips remain read-only. */
    public function completeItinerary(User $user, Trip $trip): bool
    {
        return $this->viewItinerary($user, $trip);
    }

    /** Owner-only editing, deletion and ordering; active-state is checked under DB lock. */
    public function manageItinerary(User $user, Trip $trip): bool
    {
        return $this->update($user, $trip);
    }
}
