<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ItineraryItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'trip_id' => $this->trip_id,
            'title' => $this->title,
            'category' => $this->category ?? 'other',
            'location' => $this->location,
            'activity_date' => $this->activity_date->format('Y-m-d'),
            'start_time' => substr($this->start_time, 0, 5),
            'end_time' => $this->end_time === null ? null : substr($this->end_time, 0, 5),
            'estimated_cost_idr' => $this->estimated_cost_idr,
            'notes' => $this->notes,
            'sort_order' => $this->sort_order,
            'is_completed' => (bool) $this->is_completed,
            'created_by_user_id' => $this->created_by_user_id,
            'warnings' => $this->resource->getAttribute('has_time_conflict')
                ? ['Kegiatan ini memiliki waktu yang bertabrakan dengan kegiatan lain.'] : [],
        ];
    }
}
