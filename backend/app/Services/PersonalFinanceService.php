<?php

namespace App\Services;

use App\Http\Resources\PersonalExpenseResource;
use App\Models\PersonalBudget;
use App\Models\PersonalExpense;
use App\Models\ItineraryItem;
use App\Models\Trip;
use App\Support\IdrAmount;
use App\Support\PersonalExpenseCategories;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\DB;

final class PersonalFinanceService
{
    /** Responses intentionally contain no user_id, member budgets, or member expense records. */
    public function overview(Trip $trip, int $userId): array
    {
        $budget = PersonalBudget::query()
            ->where('trip_id', $trip->getKey())->where('user_id', $userId)->first();
        $expenses = PersonalExpense::query()
            ->where('trip_id', $trip->getKey())->where('user_id', $userId)
            ->with(['itineraryItem' => fn ($query) => $query->where('trip_id', $trip->getKey())])
            ->orderByDesc('expense_date')->orderByDesc('id')->get();

        $byCategory = array_fill_keys(PersonalExpenseCategories::keys(), '0');
        $total = '0';
        foreach ($expenses as $expense) {
            $value = IdrAmount::normalize($expense->amount_idr);
            $category = isset(PersonalExpenseCategories::LABELS[$expense->category ?? ''])
                ? $expense->category : 'other';
            $total = IdrAmount::add($total, $value);
            $byCategory[$category] = IdrAmount::add($byCategory[$category], $value);
        }
        $amount = IdrAmount::normalize($budget?->amount_idr ?? '0');
        $breakdown = [];
        foreach (PersonalExpenseCategories::LABELS as $key => $label) {
            $breakdown[] = ['category' => $key, 'label' => $label, 'total_idr' => $byCategory[$key]];
        }

        return [
            'budget' => ['is_set' => $budget !== null, 'amount_idr' => $amount],
            'summary' => [
                'budget_idr' => $amount,
                'spent_idr' => $total,
                'remaining_idr' => IdrAmount::subtract($amount, $total),
                'over_budget' => $budget !== null && IdrAmount::compare($total, $amount) > 0,
                'expense_count' => $expenses->count(),
            ],
            'categories' => PersonalExpenseCategories::list(),
            'by_category' => $breakdown,
            'expenses' => PersonalExpenseResource::collection($expenses)->resolve(),
        ];
    }

    public function setBudget(Trip $trip, int $userId, array $validated): void
    {
        DB::transaction(function () use ($trip, $userId, $validated): void {
            $this->lockActiveTrip($trip);
            PersonalBudget::query()->updateOrCreate(
                ['trip_id' => $trip->getKey(), 'user_id' => $userId],
                ['amount_idr' => IdrAmount::normalize($validated['amount_idr'])]
            );
        }, 3);
    }

    public function storeExpense(Trip $trip, int $userId, array $validated): PersonalExpense
    {
        return DB::transaction(function () use ($trip, $userId, $validated): PersonalExpense {
            $this->lockActiveTrip($trip);
            $this->assertItineraryInTrip($trip, $validated);
            $expense = PersonalExpense::query()->create($this->attributes($validated) + [
                'trip_id' => $trip->getKey(), 'user_id' => $userId,
            ]);
            return $this->loadItinerary($expense, $trip);
        }, 3);
    }

    public function updateExpense(Trip $trip, int $userId, int $expenseId, array $validated): PersonalExpense
    {
        return DB::transaction(function () use ($trip, $userId, $expenseId, $validated): PersonalExpense {
            $this->lockActiveTrip($trip);
            $expense = PersonalExpense::query()->whereKey($expenseId)
                ->where('trip_id', $trip->getKey())->where('user_id', $userId)
                ->lockForUpdate()->firstOrFail();
            $this->assertItineraryInTrip($trip, $validated);
            $expense->fill($this->attributes($validated));
            $expense->save();
            return $this->loadItinerary($expense, $trip);
        }, 3);
    }

    public function deleteExpense(Trip $trip, int $userId, int $expenseId): void
    {
        DB::transaction(function () use ($trip, $userId, $expenseId): void {
            $this->lockActiveTrip($trip);
            PersonalExpense::query()->whereKey($expenseId)
                ->where('trip_id', $trip->getKey())->where('user_id', $userId)
                ->lockForUpdate()->firstOrFail()->delete();
        }, 3);
    }

    /** The itinerary is shared with trip members, but only the authenticated expense owner can link it. */
    private function assertItineraryInTrip(Trip $trip, array $validated): void
    {
        if (! array_key_exists('itinerary_item_id', $validated) || $validated['itinerary_item_id'] === null) {
            return;
        }
        $found = ItineraryItem::query()->where('trip_id', $trip->getKey())
            ->whereKey($validated['itinerary_item_id'])->lockForUpdate()->first(['id']) !== null;
        if (! $found) {
            throw ValidationException::withMessages([
                'itinerary_item_id' => 'Kegiatan tidak ditemukan pada perjalanan ini.',
            ]);
        }
    }

    private function loadItinerary(PersonalExpense $expense, Trip $trip): PersonalExpense
    {
        $expense->load(['itineraryItem' => fn ($query) => $query->where('trip_id', $trip->getKey())]);
        return $expense;
    }

    private function attributes(array $data): array
    {
        if (array_key_exists('category', $data)) {
            $data['category'] = $data['category'] ?: 'other';
        }
        if (array_key_exists('amount_idr', $data)) {
            $data['amount_idr'] = IdrAmount::normalize($data['amount_idr']);
        }
        return $data;
    }

    private function lockActiveTrip(Trip $trip): void
    {
        $locked = Trip::query()->whereKey($trip->getKey())->lockForUpdate()->firstOrFail();
        if ($locked->status !== 'active') {
            throw new HttpResponseException(response()->json([
                'message' => 'Perjalanan berakhir. Anggaran dan pengeluaran pribadi bersifat hanya-baca.',
                'code' => 'TRIP_ENDED',
            ], 409));
        }
    }
}
