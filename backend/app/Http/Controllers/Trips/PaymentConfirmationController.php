<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Models\Bill;
use App\Models\PaymentSubmission;
use App\Models\SharedExpense;
use App\Models\Trip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/** UC-14. The creditor reviews submitted payments; the debtor cannot decide. */
final class PaymentConfirmationController extends Controller
{
    private function recipientId(Request $request, Trip $trip): int
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);
        abort_unless($trip->trip_type === 'group', 404);
        abort_unless($trip->memberships()->where('user_id', $actor->getKey())->exists(), 404);
        return (int) $actor->getKey();
    }

    private function scopedSubmission(Trip $trip, PaymentSubmission $submission): PaymentSubmission
    {
        $submission->loadMissing(['bill.sharedExpense.trip']);
        abort_unless($submission->bill?->sharedExpense
            && (int) $submission->bill->sharedExpense->trip_id === (int) $trip->id, 404);
        Gate::authorize('view', $submission);
        return $submission;
    }

    /** Inbox includes only pending payments whose actual creditor is this member. */
    public function index(Request $request, Trip $trip): JsonResponse
    {
        $actorId = $this->recipientId($request, $trip);
        $page = PaymentSubmission::query()
            ->where('status', 'pending_confirmation')
            ->whereHas('bill.sharedExpense', fn ($query) => $query
                ->where('trip_id', $trip->id)->where('paid_by_user_id', $actorId))
            ->with([
                'bill:id,shared_expense_id,debtor_user_id,amount_idr',
                'bill.debtor:id,name',
                'bill.sharedExpense:id,trip_id,paid_by_user_id,description,expense_date',
            ])
            ->orderBy('submitted_at')->orderBy('id')->paginate(20);

        return response()->json(['data' => [
            'payments' => $page->getCollection()->map(fn (PaymentSubmission $entry) => [
                'id' => (int) $entry->id,
                'bill_id' => (int) $entry->bill_id,
                'attempt_no' => (int) $entry->attempt_no,
                'debtor_name' => $entry->bill->debtor->name,
                'description' => $entry->bill->sharedExpense->description,
                'amount_idr' => (string) $entry->amount_idr,
                'submitted_at' => $entry->submitted_at?->toIso8601String(),
                'status' => 'pending_confirmation',
            ])->values()->all(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** The protected proof URL is deliberately not exposed in serialized data. */
    public function show(Request $request, Trip $trip, PaymentSubmission $submission): JsonResponse
    {
        $this->recipientId($request, $trip);
        $this->scopedSubmission($trip, $submission);
        $submission->loadMissing(['bill.debtor:id,name', 'proof:id,payment_submission_id,mime_type']);
        $bill = $submission->bill;
        $expense = $bill->sharedExpense;

        return response()->json(['data' => [
            'id' => (int) $submission->id,
            'bill_id' => (int) $bill->id,
            'attempt_no' => (int) $submission->attempt_no,
            'debtor_name' => $bill->debtor->name,
            'description' => $expense->description,
            'expense_date' => $expense->expense_date?->format('Y-m-d'),
            'amount_idr' => (string) $submission->amount_idr,
            'payment_date' => $submission->payment_date?->format('Y-m-d'),
            'payment_method' => $submission->payment_method,
            'reference_number' => $submission->reference_number,
            'note' => $submission->note,
            'submitted_at' => $submission->submitted_at?->toIso8601String(),
            'status' => $submission->status,
            'reviewed_at' => $submission->reviewed_at?->toIso8601String(),
            'rejection_reason' => $submission->rejection_reason,
            'proof' => [
                'available' => $submission->proof !== null,
                'mime_type' => $submission->proof?->mime_type,
            ],
        ]])->header('Cache-Control', 'private, no-store');
    }

    public function approve(Request $request, Trip $trip, PaymentSubmission $submission): JsonResponse
    {
        $request->validate([
            'rejection_reason' => ['prohibited'],
            'status' => ['prohibited'],
            'reviewed_by_user_id' => ['prohibited'],
            'bill_id' => ['prohibited'],
        ]);

        return $this->decide($request, $trip, $submission, 'confirmed', null);
    }

    public function reject(Request $request, Trip $trip, PaymentSubmission $submission): JsonResponse
    {
        $data = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:10', 'max:1000', 'regex:/\S/u'],
            'status' => ['prohibited'],
            'reviewed_by_user_id' => ['prohibited'],
            'bill_id' => ['prohibited'],
        ], [
            'rejection_reason.required' => 'Alasan penolakan wajib diisi.',
            'rejection_reason.min' => 'Jelaskan alasan penolakan sedikitnya 10 karakter.',
        ]);
        $reason = trim($data['rejection_reason']);
        if (mb_strlen($reason) < 10) {
            throw ValidationException::withMessages([
                'rejection_reason' => 'Jelaskan alasan penolakan sedikitnya 10 karakter.',
            ]);
        }

        return $this->decide($request, $trip, $submission, 'rejected', $reason);
    }

    private function decide(Request $request, Trip $trip, PaymentSubmission $submission, string $status, ?string $reason): JsonResponse
    {
        $recipientId = $this->recipientId($request, $trip);
        $this->scopedSubmission($trip, $submission);

        // Same lock order as UC-13 submit and SharedExpenseService mutation:
        // trip -> shared_expense -> bill -> payment_submission.
        $result = DB::transaction(function () use ($trip, $submission, $recipientId, $status, $reason): PaymentSubmission {
            $lockedTrip = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedTrip->trip_type === 'group'
                && $lockedTrip->memberships()->where('user_id', $recipientId)->exists(), 404);

            $lockedExpense = SharedExpense::query()
                ->whereKey($submission->bill->shared_expense_id)->where('trip_id', $trip->id)
                ->lockForUpdate()->firstOrFail();
            $lockedBill = Bill::query()->whereKey($submission->bill_id)
                ->where('shared_expense_id', $lockedExpense->id)->lockForUpdate()->firstOrFail();
            $lockedSubmission = PaymentSubmission::query()->whereKey($submission->id)
                ->where('bill_id', $lockedBill->id)->lockForUpdate()->firstOrFail();

            Gate::authorize('review', $lockedSubmission);
            // The bill lock also serializes UC-13 resubmissions; no stale attempt can be approved.
            $latestId = PaymentSubmission::query()->where('bill_id', $lockedBill->id)
                ->orderByDesc('attempt_no')->value('id');
            if ((int) $latestId !== (int) $lockedSubmission->id
                || $lockedSubmission->status !== 'pending_confirmation') {
                abort(409, 'Pembayaran ini sudah diproses atau tidak lagi menunggu konfirmasi. Muat ulang daftar.');
            }
            if (! $lockedSubmission->proof()->exists()) {
                abort(409, 'Bukti pembayaran tidak tersedia untuk diperiksa.');
            }

            $changed = PaymentSubmission::query()->whereKey($lockedSubmission->id)
                ->where('status', 'pending_confirmation')
                ->update([
                    'status' => $status,
                    'reviewed_at' => now('UTC'),
                    'reviewed_by_user_id' => $recipientId,
                    'rejection_reason' => $reason,
                ]);
            abort_unless($changed === 1, 409, 'Keputusan pembayaran sudah diproses. Muat ulang daftar.');
            return $lockedSubmission->fresh();
        }, 3);

        return response()->json(['data' => [
            'id' => (int) $result->id,
            'bill_id' => (int) $result->bill_id,
            'status' => $result->status,
            'reviewed_at' => $result->reviewed_at?->toIso8601String(),
            'rejection_reason' => $result->rejection_reason,
            'message' => $status === 'confirmed'
                ? 'Pembayaran berhasil dikonfirmasi.'
                : 'Pembayaran ditolak. Pembayar dapat memperbaiki dan mengajukan ulang bukti.',
        ]])->header('Cache-Control', 'private, no-store');
    }
}
