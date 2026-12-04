<?php

namespace App\Services;

use App\Models\Trip;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class TripLifecycleService
{
    public function update(Trip $trip, array $changes): Trip
    {
        return DB::transaction(function () use ($trip, $changes): Trip {
            $locked = Trip::query()->whereKey($trip->getKey())->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);

            $start = $changes['start_date'] ?? $locked->start_date->format('Y-m-d');
            $end = $changes['end_date'] ?? $locked->end_date->format('Y-m-d');
            $oldStart = $locked->start_date->format('Y-m-d');
            if ($start !== $oldStart && $start < now('Asia/Jakarta')->toDateString()) {
                throw ValidationException::withMessages(['start_date' => 'Tanggal mulai baru tidak boleh sebelum hari ini (WIB).']);
            }
            if ($end < $start) {
                throw ValidationException::withMessages(['end_date' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.']);
            }
            if ($locked->itineraryItems()->where(function ($query) use ($start, $end): void {
                $query->whereDate('activity_date', '<', $start)->orWhereDate('activity_date', '>', $end);
            })->exists()) {
                throw ValidationException::withMessages(['end_date' => 'Rentang baru harus tetap mencakup semua aktivitas itinerary yang tersimpan.']);
            }

            // Only validated mutable fields; nothing financial or membership-related is touched.
            $locked->fill($changes);
            $locked->save();
            return $locked;
        }, 3);
    }

    public function end(Trip $trip): Trip
    {
        return DB::transaction(function () use ($trip): Trip {
            $locked = Trip::query()->whereKey($trip->getKey())->lockForUpdate()->firstOrFail();
            $this->requireActive($locked);
            $locked->forceFill(['status' => 'ended', 'ended_at' => now('UTC')])->save();
            // No deletions: memberships, itinerary, bills, submissions and proof remain intact.
            return $locked;
        }, 3);
    }

    private function requireActive(Trip $trip): void
    {
        if ($trip->status !== 'active') {
            throw new HttpResponseException(response()->json([
                'message' => 'Perjalanan sudah berakhir. Informasi perencanaan tidak dapat diubah.',
                'code' => 'TRIP_ENDED',
            ], 409));
        }
    }
}
