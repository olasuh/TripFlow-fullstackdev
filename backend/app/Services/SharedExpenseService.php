<?php

namespace App\Services;

use App\Models\SharedExpense;
use App\Models\ItineraryItem;
use App\Models\PaymentSubmission;
use App\Models\Trip;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/** UC-11 write boundary. Never trust a client-supplied member list or computed bill. */
final class SharedExpenseService
{
    public function __construct(private readonly SharedExpenseSplitCalculator $calculator) {}

    /** @return array<string, mixed> */
    public function preview(Trip $trip, int $recorderId, array $payload): array
    {
        // A preview never persists anything, and does not issue a bill.
        if ($trip->status !== 'active') $this->ended();
        $this->validateItineraryInTrip($trip, $payload);
        $members = $trip->memberships()->orderBy('user_id')->pluck('user_id')->map(fn ($id) => (int) $id)->all();
        return $this->split($members, $payload, $recorderId);
    }

    public function store(Trip $trip, int $recorderId, array $payload): SharedExpense
    {
        return DB::transaction(function () use ($trip, $recorderId, $payload): SharedExpense {
            // Same lock used by join/end: members cannot change during a write.
            $locked = Trip::query()->whereKey($trip->getKey())->lockForUpdate()->firstOrFail();
            if ($locked->status !== 'active') $this->ended();
            if ($locked->trip_type !== 'group') abort(404);
            $memberIds = $locked->memberships()->orderBy('user_id')
                ->pluck('user_id')->map(fn ($id) => (int) $id)->all();
            abort_unless(in_array($recorderId, $memberIds, true), 404);

            // All business validation precedes the first write. DB transaction also
            // rolls back all nested rows if a later insert fails unexpectedly.
            $split = $this->split($memberIds, $payload, $recorderId);
            $this->validateItineraryInTrip($locked, $payload, true);
            $expense = SharedExpense::query()->create([
                'trip_id' => $locked->getKey(),
                'itinerary_item_id' => $payload['itinerary_item_id'] ?? null,
                'created_by_user_id' => $recorderId,
                'paid_by_user_id' => $split['paid_by_user_id'],
                'description' => $payload['description'],
                'category' => $payload['category'] ?? 'other',
                'expense_date' => $payload['expense_date'],
                'total_amount_idr' => $split['total_amount_idr'],
                'split_method' => $split['method'],
            ]);

            $this->persistSplit($expense, $split);
            return $this->load($expense);
        }, 3);
    }

    /**
     * Full replacement of an unpaid shared expense. The locked trip, expense and bills
     * serialize concurrent edits; a historical payment attempt permanently locks it.
     * The recorder remains the original creator, even when the trip owner edits.
     */
    public function update(Trip $trip, SharedExpense $expense, int $actorId, array $payload): SharedExpense
    {
        return DB::transaction(function () use ($trip, $expense, $actorId, $payload): SharedExpense {
            [$lockedTrip, $current, $billIds] = $this->lockForMutation($trip, $expense, $actorId);
            $memberIds = $lockedTrip->memberships()->orderBy('user_id')->pluck('user_id')
                ->map(fn ($id) => (int) $id)->all();
            // Preserve created_by: the owner may modify another member's expense,
            // but may not change who originally recorded it.
            $split = $this->split($memberIds, $payload, (int) $current->created_by_user_id);
            $this->validateItineraryInTrip($lockedTrip, $payload, true);

            $this->deleteChildren($current, $billIds);
            $current->forceFill([
                'itinerary_item_id' => $payload['itinerary_item_id'] ?? null,
                'paid_by_user_id' => $split['paid_by_user_id'],
                'description' => $payload['description'],
                'category' => $payload['category'] ?? 'other',
                'expense_date' => $payload['expense_date'],
                'total_amount_idr' => $split['total_amount_idr'],
                'split_method' => $split['method'],
            ])->save();
            $this->persistSplit($current, $split);
            return $this->load($current);
        }, 3);
    }

    /** Delete the expense and all unpaid children atomically, never payment history. */
    public function destroy(Trip $trip, SharedExpense $expense, int $actorId): void
    {
        DB::transaction(function () use ($trip, $expense, $actorId): void {
            [, $current, $billIds] = $this->lockForMutation($trip, $expense, $actorId);
            $this->deleteChildren($current, $billIds);
            $current->delete();
        }, 3);
    }

    /** @return array{Trip, SharedExpense, array<int, int>} */
    private function lockForMutation(Trip $trip, SharedExpense $expense, int $actorId): array
    {
        $lockedTrip = Trip::query()->whereKey($trip->getKey())->lockForUpdate()->firstOrFail();
        if ($lockedTrip->trip_type !== 'group') abort(404);
        abort_unless($lockedTrip->memberships()->where('user_id', $actorId)->exists(), 404);
        $current = SharedExpense::query()->where('trip_id', $lockedTrip->getKey())
            ->whereKey($expense->getKey())->lockForUpdate()->firstOrFail();
        abort_unless((int) $current->created_by_user_id === $actorId ||
            (int) $lockedTrip->owner_user_id === $actorId, 403);
        if ($lockedTrip->status !== 'active') $this->ended();

        // Lock existing bills before checking payment attempts. Future UC-13 writes
        // must take the same locks; FK RESTRICT is the final guard against races.
        $billIds = $current->bills()->orderBy('id')->lockForUpdate()
            ->pluck('id')->map(fn ($id) => (int) $id)->all();
        if ($billIds !== [] && PaymentSubmission::query()->whereIn('bill_id', $billIds)->exists()) {
            $this->lockedByPayment();
        }
        return [$lockedTrip, $current, $billIds];
    }

    /** Remove old children in FK-safe order, within the caller's transaction. */
    private function deleteChildren(SharedExpense $expense, array $billIds): void
    {
        // An unexpected concurrent payment insert makes FK RESTRICT reject this
        // deletion; Laravel rolls back the complete update rather than losing history.
        if ($billIds !== []) {
            try {
                $expense->bills()->whereIn('id', $billIds)->delete();
            } catch (QueryException $exception) {
                // MySQL FK RESTRICT: a payment was submitted concurrently.
                if ((int) ($exception->errorInfo[1] ?? 0) === 1451) $this->lockedByPayment();
                throw $exception;
            }
        }
        // Charge children have RESTRICT FKs, just like item shares.
        $chargeIds = $expense->charges()->pluck('id')->all();
        if ($chargeIds !== []) DB::table('expense_charge_shares')->whereIn('expense_charge_id', $chargeIds)->delete();
        $expense->charges()->delete();
        $expense->allocations()->delete();
        $itemIds = $expense->items()->pluck('id')->all();
        if ($itemIds !== []) DB::table('expense_item_shares')->whereIn('expense_item_id', $itemIds)->delete();
        $expense->items()->delete();
    }

    /** Persist one authoritative calculator result, avoiding double counting. */
    private function persistSplit(SharedExpense $expense, array $split): void
    {
        foreach ($split['items'] as $item) {
            $record = $expense->items()->create([
                'name' => $item['name'],
                'unit_price_idr' => $item['unit_price_idr'],
                'quantity' => $item['quantity'],
            ]);
            foreach ($item['shares'] as $share) $record->shares()->create($share);
        }
        foreach ($split['additional_charges'] as $charge) {
            $record = $expense->charges()->create([
                'charge_type' => $charge['type'],
                'amount_idr' => $charge['amount_idr'],
            ]);
            foreach ($charge['shares'] as $share) $record->shares()->create($share);
        }
        foreach ($split['allocations'] as $allocation) $expense->allocations()->create($allocation);
        foreach ($split['bills'] as $bill) {
            $expense->bills()->create([
                'debtor_user_id' => $bill['debtor_user_id'],
                'amount_idr' => $bill['amount_idr'],
            ]);
        }
    }

    private function lockedByPayment(): never
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Pengeluaran tidak dapat diubah atau dihapus karena sudah ada pengajuan pembayaran, termasuk yang ditolak.',
            'code' => 'SHARED_EXPENSE_PAYMENT_LOCKED',
        ], 409));
    }

    public function load(SharedExpense $expense): SharedExpense
    {
        return $expense->load([
            'creator:id,name', 'payer:id,name', 'trip:id,owner_user_id,status',
            'itineraryItem' => fn ($query) => $query->where('trip_id', $expense->trip_id),
            'items.shares', 'charges.shares', 'allocations.user:id,name',
            'bills.debtor:id,name', 'bills.latestSubmission',
        ]);
    }

    /**
     * A link is optional. Never accept another trip's item, even if its ID is known.
     * For writes, lock the item in the same transaction before inserting any rows.
     */
    private function validateItineraryInTrip(Trip $trip, array $payload, bool $lock = false): void
    {
        $id = $payload['itinerary_item_id'] ?? null;
        if ($id === null) return;
        $query = ItineraryItem::query()->where('trip_id', $trip->getKey())->whereKey($id);
        if ($lock) $query->lockForUpdate();
        if ($query->first(['id']) === null) {
            throw ValidationException::withMessages([
                'itinerary_item_id' => 'Kegiatan itinerary tidak ditemukan pada perjalanan ini.',
            ]);
        }
    }

    /** @param list<int> $memberIds */
    private function split(array $memberIds, array $payload, int $recorderId): array
    {
        try {
            return $this->calculator->calculate($memberIds, [
                'method' => $payload['split_method'],
                'total_amount_idr' => $payload['total_amount_idr'],
                'created_by_user_id' => $recorderId,
                'paid_by_user_id' => $payload['paid_by_user_id'],
                'participant_user_ids' => $payload['participant_user_ids'],
                ...($payload['split_method'] === 'item' ? ['items' => $payload['items']] : []),
                ...(array_key_exists('additional_charges', $payload) ? ['additional_charges' => $payload['additional_charges']] : []),
                ...($payload['split_method'] === 'custom' ? ['custom_allocations' => $payload['custom_allocations']] : []),
            ]);
        } catch (InvalidArgumentException $exception) {
            $message = $exception->getMessage();
            $field = 'split_method'; // Preserve existing error key for legacy failures.
            if (str_starts_with($message, 'total_amount_idr')) {
                $field = 'total_amount_idr';
            } elseif (preg_match('/^additional_charges\[([0-9]+)\](?:\.(type|amount_idr))?/', $message, $match)) {
                $field = 'additional_charges.'.$match[1].(isset($match[2]) ? '.'.$match[2] : '');
            } elseif (str_starts_with($message, 'additional_charges')) {
                $field = 'additional_charges';
            }
            throw ValidationException::withMessages([$field => $message]);
        }
    }

    private function ended(): never
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Perjalanan berakhir. Pengeluaran bersama hanya dapat dibaca.',
            'code' => 'TRIP_ENDED',
        ], 409));
    }
}
