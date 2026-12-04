<?php

namespace App\Services;

use App\Models\Trip;
use App\Models\TripMember;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

final class TripJoinService
{
    public function join(User $user, string $code): TripMember
    {
        try {
            // Joining and ending a trip synchronize on the same trip row.
            // The database unique constraint on (trip_id,user_id) remains the last defense.
            return DB::transaction(function () use ($user, $code): TripMember {
                $trip = Trip::query()->where('invitation_code', $code)->lockForUpdate()->first();
                if (! $trip || $trip->trip_type !== 'group' || $trip->status !== 'active') {
                    $this->invalidCode();
                }

                if ((int) $trip->owner_user_id === (int) $user->getKey()
                    || $trip->memberships()->where('user_id', $user->getKey())->exists()) {
                    $this->alreadyMember();
                }

                // New participant is never made an owner; owner_user_id is untouched.
                return $trip->memberships()->create([
                    'user_id' => $user->getKey(),
                    'joined_at' => now('UTC'),
                ]);
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            // Concurrent requests can race; the DB constraint prevents duplicate rows.
            // This service only inserts a trip_members row with one unique (trip_id,user_id).
            $this->alreadyMember();
        }
    }

    private function invalidCode(): never
    {
        $message = 'Kode undangan tidak valid atau perjalanan tidak menerima anggota baru.';
        throw new HttpResponseException(response()->json([
            'message' => $message,
            'code' => 'INVITATION_INVALID',
            'errors' => ['invitation_code' => [$message]],
        ], 422));
    }

    private function alreadyMember(): never
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Kamu sudah menjadi anggota perjalanan ini.',
            'code' => 'ALREADY_MEMBER',
        ], 409));
    }
}
