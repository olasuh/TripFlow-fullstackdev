<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TripResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewerId = $request->user()?->getKey();

        return [
            'id' => $this->id,
            'cover_preset' => $this->cover_preset,
            'title' => $this->title,
            'destination' => $this->destination,
            'description' => $this->description,
            'trip_type' => $this->trip_type,
            'status' => $this->status,
            'schedule_status' => $this->resource->scheduleStatus(),
            'ended_at' => $this->ended_at?->copy()->utc()->toIso8601String(),
            'start_date' => $this->start_date?->format('Y-m-d'),
            'end_date' => $this->end_date?->format('Y-m-d'),
            'is_owner' => (int) $this->owner_user_id === (int) $viewerId,
            'chat_available' => $this->when(array_key_exists('chat_available', $this->resource->getAttributes()), fn () => (bool) $this->chat_available),
            'member_count' => $this->whenCounted('memberships'),
            'is_hidden' => $this->when(array_key_exists('hidden_for_viewer', $this->resource->getAttributes()), fn () => (bool) $this->hidden_for_viewer),
            // Invitation codes are NEVER present in general TripResource payloads.
            'members' => $this->whenLoaded('memberships', function (): array {
                return $this->memberships->map(fn ($membership): array => [
                    'id' => $membership->user->id,
                    'name' => $membership->user->name,
                    'is_owner' => (int) $membership->user_id === (int) $this->owner_user_id,
                ])->all();
            }),
        ];
    }
}
