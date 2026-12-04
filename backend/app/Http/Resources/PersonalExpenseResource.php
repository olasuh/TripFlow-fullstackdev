<?php

namespace App\Http\Resources;

use App\Support\PersonalExpenseCategories;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

final class PersonalExpenseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $category = $this->category ?: 'other';
        // Caller eager-loads the relation scoped to the requested trip.
        // Never serialize the creator or any other user's personal finance.
        $item = $this->relationLoaded('itineraryItem') ? $this->itineraryItem : null;
        return [
            'id' => $this->id,
            'itinerary_item_id' => $item?->id,
            'itinerary' => $item ? [
                'id' => $item->id,
                'title' => $item->title,
                'activity_date' => $item->activity_date?->format('Y-m-d'),
                'location' => $item->location,
            ] : null,
            'description' => $this->description,
            'category' => array_key_exists($category, PersonalExpenseCategories::LABELS) ? $category : 'other',
            'expense_date' => $this->expense_date?->format('Y-m-d'),
            'amount_idr' => (string) $this->amount_idr,
        ];
    }
}
