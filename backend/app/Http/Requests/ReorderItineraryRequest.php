<?php

namespace App\Http\Requests;

use App\Models\Trip;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

class ReorderItineraryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $trip = $this->route('trip');
        $user = $this->user();
        if (! $trip instanceof Trip || ! $user || $user->role !== 'user') {
            return false;
        }
        $isOwner = (int) $trip->owner_user_id === (int) $user->getKey();
        if (! $isOwner && ! $trip->memberships()->where('user_id', $user->getKey())->exists()) {
            abort(404);
        }
        return Gate::forUser($user)->allows('manageItinerary', $trip);
    }

    public function rules(): array
    {
        return [
            'activity_date' => ['required', 'date_format:Y-m-d'],
            'item_ids' => ['required', 'array', 'min:1', 'max:1000'],
            'item_ids.*' => ['required', 'integer', 'distinct', 'min:1'],
        ];
    }
}
