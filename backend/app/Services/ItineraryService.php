<?php

namespace App\Services;

use App\Models\ItineraryItem;
use App\Models\Trip;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ItineraryService
{
    public function requireActive(Trip $trip): void
    {
        if ($trip->status !== 'active') {
            throw new HttpResponseException(response()->json([
                'message' => 'Perjalanan sudah berakhir. Itinerary bersifat hanya-baca.',
                'code' => 'TRIP_ENDED',
            ], 409));
        }
    }

    private function assertDateWithinTrip(Trip $trip, string $date): void
    {
        if ($date < $trip->start_date->format('Y-m-d') || $date > $trip->end_date->format('Y-m-d')) {
            throw ValidationException::withMessages([
                'activity_date' => 'Tanggal kegiatan harus berada dalam rentang perjalanan.',
            ]);
        }
    }

    /** Automatic days use sort_order=0 and chronological start_time. Manually sorted days use 1..N. */
    public function orderedQuery(Trip $trip)
    {
        return $trip->itineraryItems()->orderBy('activity_date')->orderBy('sort_order')
            ->orderBy('start_time')->orderBy('id');
    }

    public function store(Trip $trip, int $userId, array $fields): ItineraryItem
    {
        return DB::transaction(function () use ($trip, $userId, $fields): ItineraryItem {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $date = $fields['activity_date'];
            $this->assertDateWithinTrip($locked, $date);
            $max = (int) $locked->itineraryItems()->whereDate('activity_date', $date)->max('sort_order');
            return $locked->itineraryItems()->create($fields + [
                'created_by_user_id' => $userId,
                'sort_order' => $max > 0 ? $max + 1 : 0,
            ]);
        }, 3);
    }

    public function update(Trip $trip, ItineraryItem $item, array $fields): ItineraryItem
    {
        return DB::transaction(function () use ($trip, $item, $fields): ItineraryItem {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $current = $locked->itineraryItems()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            $date = $fields['activity_date'] ?? $current->activity_date->format('Y-m-d');
            $this->assertDateWithinTrip($locked, $date);
            if ($date !== $current->activity_date->format('Y-m-d')) {
                $max = (int) $locked->itineraryItems()->whereDate('activity_date', $date)->max('sort_order');
                $fields['sort_order'] = $max > 0 ? $max + 1 : 0;
            }
            $current->fill($fields)->save();
            return $current;
        }, 3);
    }

    /** Explicit set (rather than toggle) is idempotent and safe for repeated client requests. */
    public function setCompletion(Trip $trip, ItineraryItem $item, bool $completed): ItineraryItem
    {
        return DB::transaction(function () use ($trip, $item, $completed): ItineraryItem {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $current = $locked->itineraryItems()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            if ((bool) $current->is_completed !== $completed) {
                $current->forceFill(['is_completed' => $completed])->save();
            }
            return $current;
        }, 3);
    }

    public function delete(Trip $trip, ItineraryItem $item): void
    {
        DB::transaction(function () use ($trip, $item): void {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $locked->itineraryItems()->whereKey($item->id)->delete();
        }, 3);
    }

    public function reorder(Trip $trip, string $date, array $ids): Collection
    {
        return DB::transaction(function () use ($trip, $date, $ids): Collection {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $this->assertDateWithinTrip($locked, $date);
            $day = $locked->itineraryItems()->whereDate('activity_date', $date)->lockForUpdate()->get();
            $existing = $day->pluck('id')->map(fn ($id) => (int) $id)->sort()->values()->all();
            $submitted = collect($ids)->map(fn ($id) => (int) $id)->sort()->values()->all();
            if ($existing !== $submitted) {
                throw ValidationException::withMessages([
                    'item_ids' => 'Urutan harus memuat semua kegiatan pada hari ini tepat sekali.',
                ]);
            }
            foreach ($ids as $index => $id) {
                $day->firstWhere('id', (int) $id)->forceFill(['sort_order' => $index + 1])->save();
            }
            return $this->orderedQuery($locked)->whereDate('activity_date', $date)->get();
        }, 3);
    }

    /** A missing end time is treated as an instant; conflicts are warnings, never blockers. */
    public function addConflictWarnings(Collection $items): Collection
    {
        foreach ($items as $item) {
            $item->setAttribute('has_time_conflict', false);
        }
        foreach ($items as $index => $left) {
            foreach ($items as $otherIndex => $right) {
                if ($otherIndex <= $index || $left->activity_date->format('Y-m-d') !== $right->activity_date->format('Y-m-d')) {
                    continue;
                }
                $a = substr($left->start_time, 0, 5);
                $b = substr($right->start_time, 0, 5);
                $aEnd = $left->end_time === null ? null : substr($left->end_time, 0, 5);
                $bEnd = $right->end_time === null ? null : substr($right->end_time, 0, 5);
                $overlap = $a === $b
                    || ($aEnd !== null && $bEnd !== null && $a < $bEnd && $b < $aEnd)
                    || ($aEnd !== null && $bEnd === null && $a <= $b && $b < $aEnd)
                    || ($bEnd !== null && $aEnd === null && $b <= $a && $a < $bEnd);
                if ($overlap) {
                    $left->setAttribute('has_time_conflict', true);
                    $right->setAttribute('has_time_conflict', true);
                }
            }
        }
        return $items;
    }
}
