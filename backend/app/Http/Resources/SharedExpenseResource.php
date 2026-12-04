<?php

namespace App\Http\Resources;

use App\Support\IdrAmount;
use App\Models\ExpenseCharge;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Read model is scoped by controller: only members of this trip can see it. */
final class SharedExpenseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $allocated = '0';
        $allocations = $this->allocations->map(function ($row) use (&$allocated): array {
            $amount = IdrAmount::normalize($row->share_amount_idr);
            $allocated = IdrAmount::add($allocated, $amount);
            return [
                'user_id' => (int) $row->user_id,
                'user_name' => $row->user?->name,
                'share_amount_idr' => $amount,
                'is_payer_share' => (int) $row->user_id === (int) $this->paid_by_user_id,
            ];
        })->sortBy('user_id')->values()->all();

        $billTotal = '0';
        $bills = $this->bills->map(function ($bill) use (&$billTotal): array {
            $amount = IdrAmount::normalize($bill->amount_idr);
            $billTotal = IdrAmount::add($billTotal, $amount);
            return [
                'id' => (int) $bill->id,
                'debtor_user_id' => (int) $bill->debtor_user_id,
                'debtor_name' => $bill->debtor?->name,
                'creditor_user_id' => (int) $this->paid_by_user_id,
                'creditor_name' => $this->payer?->name,
                'amount_idr' => $amount,
                'payment_status' => $bill->latestSubmission?->status ?? 'unpaid',
            ];
        })->sortBy('debtor_user_id')->values()->all();

        $items = $this->items->map(fn ($item): array => [
            'id' => (int) $item->id,
            'name' => $item->name,
            'unit_price_idr' => IdrAmount::normalize($item->unit_price_idr),
            'quantity' => $item->quantity,
            'shares' => $item->shares->sortBy('user_id')->values()->map(fn ($share): array => [
                'user_id' => (int) $share->user_id,
                'amount_idr' => IdrAmount::normalize($share->amount_idr),
            ])->all(),
        ])->all();

        // Item price × quantity and subtotal were range-checked by the calculator
        // before persistence. Derive the subtotal from the stored item snapshot.
        $subtotal = null;
        if ($this->split_method === 'item') {
            $subtotal = '0';
            foreach ($this->items as $item) {
                $subtotal = IdrAmount::add($subtotal, (string) ((int) $item->unit_price_idr * (int) $item->quantity));
            }
        }
        $typeOrder = array_flip(ExpenseCharge::TYPES);
        $charges = $this->charges->sortBy(fn ($charge) => $typeOrder[$charge->charge_type])
            ->values()->map(fn ($charge): array => [
                'type' => $charge->charge_type,
                // BIGINT casts preserve the signed integer string (rounding).
                'amount_idr' => $charge->amount_idr,
                'shares' => $charge->shares->sort(fn ($a, $b) => (int) $a->user_id <=> (int) $b->user_id)
                    ->values()->map(fn ($share): array => [
                        'user_id' => (int) $share->user_id,
                        'amount_idr' => $share->amount_idr,
                    ])->all(),
            ])->all();

        // Never serialize itinerary metadata from another trip or private user finance.
        $activity = $this->relationLoaded('itineraryItem') ? $this->itineraryItem : null;
        $canManage = $this->relationLoaded('trip')
            && $this->trip?->status === 'active'
            && $request->user()?->role === 'user'
            && ((int) $request->user()->getKey() === (int) $this->created_by_user_id
                || (int) $request->user()->getKey() === (int) $this->trip->owner_user_id)
            && $this->bills->every(fn ($bill): bool => $bill->latestSubmission === null);
        return [
            'can_manage' => $canManage,
            'id' => (int) $this->id,
            'itinerary_item_id' => $activity?->id,
            'itinerary' => $activity ? [
                'id' => (int) $activity->id,
                'title' => $activity->title,
                'activity_date' => $activity->activity_date?->format('Y-m-d'),
                'location' => $activity->location,
            ] : null,
            'trip_id' => (int) $this->trip_id,
            'description' => $this->description,
            'category' => $this->category ?? 'other',
            'expense_date' => $this->expense_date?->format('Y-m-d'),
            'total_amount_idr' => IdrAmount::normalize($this->total_amount_idr),
            'split_method' => $this->split_method,
            'created_by_user_id' => (int) $this->created_by_user_id,
            'created_by_name' => $this->creator?->name,
            'paid_by_user_id' => (int) $this->paid_by_user_id,
            'paid_by_name' => $this->payer?->name,
            'total_allocated_idr' => $allocated,
            'total_bills_idr' => $billTotal,
            'payer_share_amount_idr' => IdrAmount::subtract($allocated, $billTotal),
            'allocations' => $allocations,
            'bills' => $bills,
            'items' => $items,
            'items_subtotal_idr' => $subtotal,
            'additional_charges' => $charges,
        ];
    }
}
