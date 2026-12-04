<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Models\Bill;
use App\Models\PaymentSubmission;
use App\Models\Trip;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** UC-15: status is visible to trip members; payment attempts remain party-private. */
final class PaymentStatusController extends Controller
{
    private function memberId(Request $request, Trip $trip): int
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);
        abort_unless($trip->trip_type === 'group', 404);
        abort_unless($trip->memberships()->where('user_id', $actor->getKey())->exists(), 404);
        return (int) $actor->getKey();
    }

    /** Summary is across the whole trip, independently of page and active filter. */
    private function summary(Trip $trip): array
    {
        $latest = DB::table('payment_submissions')->select('bill_id')
            ->selectRaw('MAX(attempt_no) AS latest_attempt')->groupBy('bill_id');
        $record = DB::table('bills AS b')
            ->join('shared_expenses AS e', 'e.id', '=', 'b.shared_expense_id')
            ->leftJoinSub($latest, 'l', fn (JoinClause $join) => $join->on('l.bill_id', '=', 'b.id'))
            ->leftJoin('payment_submissions AS s', function (JoinClause $join): void {
                $join->on('s.bill_id', '=', 'b.id')->on('s.attempt_no', '=', 'l.latest_attempt');
            })
            ->where('e.trip_id', $trip->id)
            ->selectRaw('COUNT(*) AS total_bills')
            ->selectRaw("SUM(CASE WHEN s.id IS NULL THEN 1 ELSE 0 END) AS unpaid")
            ->selectRaw("SUM(CASE WHEN s.status = 'pending_confirmation' THEN 1 ELSE 0 END) AS pending_confirmation")
            ->selectRaw("SUM(CASE WHEN s.status = 'rejected' THEN 1 ELSE 0 END) AS rejected")
            ->selectRaw("SUM(CASE WHEN s.status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed")
            ->selectRaw("COALESCE(SUM(CASE WHEN s.status = 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS confirmed_total_idr")
            ->selectRaw("COALESCE(SUM(CASE WHEN s.status = 'confirmed' THEN 0 ELSE b.amount_idr END), 0) AS outstanding_total_idr")
            ->first();

        return [
            'total_bills' => (int) $record->total_bills,
            'unpaid' => (int) $record->unpaid,
            'pending_confirmation' => (int) $record->pending_confirmation,
            'rejected' => (int) $record->rejected,
            'confirmed' => (int) $record->confirmed,
            // MySQL DECIMAL is transported as string; do not round Rupiah through float.
            'confirmed_total_idr' => (string) $record->confirmed_total_idr,
            'outstanding_total_idr' => (string) $record->outstanding_total_idr,
        ];
    }

    public function index(Request $request, Trip $trip): JsonResponse
    {
        $actorId = $this->memberId($request, $trip);
        $validated = $request->validate([
            'status' => ['sometimes', Rule::in(['all', 'unpaid', 'pending_confirmation', 'confirmed', 'rejected'])],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);
        $filter = $validated['status'] ?? 'all';
        $query = Bill::query()
            ->whereHas('sharedExpense', fn ($q) => $q->where('trip_id', $trip->id));

        if ($filter === 'unpaid') {
            $query->whereDoesntHave('latestSubmission');
        } elseif ($filter !== 'all') {
            $query->whereHas('latestSubmission', fn ($q) => $q->where('status', $filter));
        }

        $page = $query->with([
            'debtor:id,name',
            'sharedExpense:id,trip_id,paid_by_user_id,description,expense_date',
            'sharedExpense.payer:id,name',
            'latestSubmission:id,bill_id,attempt_no,status,rejection_reason',
        ])->orderByDesc('id')->paginate(20);

        return response()->json(['data' => [
            'payments' => $page->getCollection()->map(function (Bill $bill) use ($actorId): array {
                $submission = $bill->latestSubmission;
                $creditorId = (int) $bill->sharedExpense->paid_by_user_id;
                $debtorId = (int) $bill->debtor_user_id;
                $party = $actorId === $debtorId || $actorId === $creditorId;
                $status = $submission?->status ?? 'unpaid';
                return [
                    'bill_id' => (int) $bill->id,
                    'description' => $bill->sharedExpense->description,
                    'expense_date' => $bill->sharedExpense->expense_date?->format('Y-m-d'),
                    'amount_idr' => (string) $bill->amount_idr,
                    'debtor_name' => $bill->debtor->name,
                    'creditor_name' => $bill->sharedExpense->payer->name,
                    'status' => $status,
                    'remaining_amount_idr' => $status === 'confirmed' ? '0' : (string) $bill->amount_idr,
                    'rejection_reason' => $party && $status === 'rejected' ? $submission->rejection_reason : null,
                    'can_view_history' => $party,
                    'can_submit' => $actorId === $debtorId && in_array($status, ['unpaid', 'rejected'], true),
                ];
            })->values()->all(),
            'summary' => $this->summary($trip),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** Only debtor and creditor may inspect attempt metadata, rejection reasons or proof IDs. */
    public function show(Request $request, Trip $trip, Bill $bill): JsonResponse
    {
        $actorId = $this->memberId($request, $trip);
        $bill->loadMissing(['sharedExpense', 'debtor:id,name', 'sharedExpense.payer:id,name']);
        $expense = $bill->sharedExpense;
        abort_unless($expense && (int) $expense->trip_id === (int) $trip->id, 404);
        abort_unless(in_array($actorId, [(int) $bill->debtor_user_id, (int) $expense->paid_by_user_id], true), 404);

        $attempts = PaymentSubmission::query()
            ->where('bill_id', $bill->id)
            ->with('proof:id,payment_submission_id,mime_type')
            ->orderByDesc('attempt_no')->get();
        $current = $attempts->first();
        $status = $current?->status ?? 'unpaid';
        return response()->json(['data' => [
            'bill_id' => (int) $bill->id,
            'description' => $expense->description,
            'amount_idr' => (string) $bill->amount_idr,
            'debtor_name' => $bill->debtor->name,
            'creditor_name' => $expense->payer->name,
            'status' => $status,
            'remaining_amount_idr' => $status === 'confirmed' ? '0' : (string) $bill->amount_idr,
            'attempts' => $attempts->map(fn (PaymentSubmission $attempt) => [
                'id' => (int) $attempt->id,
                'attempt_no' => (int) $attempt->attempt_no,
                'status' => $attempt->status,
                'amount_idr' => (string) $attempt->amount_idr,
                'payment_date' => $attempt->payment_date?->format('Y-m-d'),
                'payment_method' => $attempt->payment_method,
                'reference_number' => $attempt->reference_number,
                'submitted_at' => $attempt->submitted_at?->toIso8601String(),
                'reviewed_at' => $attempt->reviewed_at?->toIso8601String(),
                'rejection_reason' => $attempt->rejection_reason,
                'proof_available' => $attempt->proof !== null,
                'proof_mime_type' => $attempt->proof?->mime_type,
            ])->values()->all(),
        ]])->header('Cache-Control', 'private, no-store');
    }
}
