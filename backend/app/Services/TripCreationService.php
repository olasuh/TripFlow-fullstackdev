<?php

namespace App\Services;

use App\Models\Trip;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class TripCreationService
{
    public function create(User $creator, array $validated): Trip
    {
        $group = $validated['trip_type'] === 'group';

        for ($attempt = 0; $attempt < 8; $attempt++) {
            $code = $group ? $this->generateCode() : null;

            try {
                return DB::transaction(function () use ($creator, $validated, $code): Trip {
                    $trip = Trip::query()->create([
                        'cover_preset' => $validated['cover_preset'] ?? null,
                        'owner_user_id' => $creator->getKey(),
                        'title' => $validated['title'],
                        'destination' => $validated['destination'] ?? null,
                        'description' => $validated['description'] ?? null,
                        'start_date' => $validated['start_date'],
                        'end_date' => $validated['end_date'],
                        'trip_type' => $validated['trip_type'],
                        'status' => 'active',
                        'invitation_code' => $code,
                        'ended_at' => null,
                    ]);

                    // Trip creation and owner membership must commit or roll back together.
                    $trip->memberships()->create([
                        'user_id' => $creator->getKey(),
                        'joined_at' => now('UTC'),
                    ]);

                    return $trip;
                }, 3);
            } catch (UniqueConstraintViolationException $exception) {
                // Only a real invitation collision is retryable. Never suppress other DB errors.
                if (! $group || ! Trip::query()->where('invitation_code', $code)->exists()) {
                    throw $exception;
                }
            }
        }

        throw new RuntimeException('Tidak dapat menghasilkan kode undangan unik. Silakan coba kembali.');
    }

    private function generateCode(): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        $code = '';
        for ($i = 0; $i < 8; $i++) {
            $code .= $alphabet[random_int(0, 35)];
        }

        return $code;
    }
}
