<?php

namespace App\Services;

use App\Models\Trip;
use App\Models\User;
use Illuminate\Support\Facades\DB;

final class TripArchiveService
{
    public function delete(Trip $trip, User $actor): void
    {
        abort_unless($actor->role === 'user', 403);
        DB::transaction(function () use ($trip, $actor): void {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            abort_unless((int) $locked->owner_user_id === (int) $actor->id, 403);
            $this->requireEnded($locked);
            // Same trip lock as expense and payment mutations. The latest attempt
            // must be confirmed for EVERY bill, not just one historical attempt.
            $unsettled = DB::table('bills as b')->join('shared_expenses as e', 'e.id', '=', 'b.shared_expense_id')
                ->where('e.trip_id', $locked->id)
                ->whereNotExists(function ($q): void {
                    $q->selectRaw('1')->from('payment_submissions as s')
                        ->whereColumn('s.bill_id', 'b.id')->where('s.status', 'confirmed')
                        ->whereRaw('s.attempt_no = (SELECT MAX(latest.attempt_no) FROM payment_submissions AS latest WHERE latest.bill_id = b.id)');
                })->exists();
            abort_if($unsettled, 409, 'Masih ada tagihan yang belum terkonfirmasi. Selesaikan seluruh tagihan sebelum menghapus perjalanan.');
            // Soft delete only: no cascading removal of members, expenses or proofs.
            $locked->delete();
        });
    }

    public function setHidden(Trip $trip, User $actor, bool $hidden): void
    {
        abort_unless($actor->role === 'user', 403);
        DB::transaction(function () use ($trip, $actor, $hidden): void {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $membership = $locked->memberships()->where('user_id', $actor->id)->lockForUpdate()->firstOrFail();
            $this->requireEnded($locked);
            abort_unless($locked->trip_type === 'group', 409, 'Hanya perjalanan kelompok selesai yang dapat disembunyikan.');
            if (($membership->hidden_at !== null) !== $hidden) {
                $membership->forceFill(['hidden_at' => $hidden ? now('UTC') : null])->save();
            }
        });
    }

    private function requireEnded(Trip $trip): void
    {
        abort_unless($trip->status === 'ended', 409, 'Akhiri perjalanan terlebih dahulu.');
    }
}
