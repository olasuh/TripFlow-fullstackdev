<?php

namespace App\Http\Controllers;

use App\Http\Resources\TripResource;
use App\Models\Trip;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Read-only dashboard, scoped to the authenticated ordinary user. */
final class DashboardController extends Controller
{
    /** Paginated, read-only breakdown of the same global finance categories as show(). */
    public function financeDetails(Request $request, string $category): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);
        abort_unless(in_array($category, ['outgoing', 'incoming', 'personal', 'shared', 'pending-outgoing', 'pending-incoming'], true), 404);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:1000000']]);
        $id = (int) $actor->getKey();
        $accessible = Trip::query()->where(function (Builder $query) use ($id): void {
            $query->where('owner_user_id', $id)
                ->orWhereHas('memberships', fn (Builder $members) => $members->where('user_id', $id));
        });
        if ($category === 'personal') {
            $query = DB::table('personal_expenses as p')->join('trips as t', 't.id', '=', 'p.trip_id')
                ->where('p.user_id', $id)
                ->whereIn('p.trip_id', (clone $accessible)->select('trips.id')->toBase());
            $amount = 'p.amount_idr';
            $date = 'p.expense_date';
            $key = 'p.id';
            $query->select('p.id', 'p.trip_id', 't.title as trip_title', 'p.description', 'p.expense_date', 'p.amount_idr');
        } elseif ($category === 'shared') {
            $query = DB::table('bill_allocations as a')->join('shared_expenses as e', 'e.id', '=', 'a.shared_expense_id')
                ->join('trips as t', 't.id', '=', 'e.trip_id')->where('a.user_id', $id)
                ->whereIn('e.trip_id', (clone $accessible)->where('trip_type', 'group')->select('trips.id')->toBase());
            $amount = 'a.share_amount_idr';
            $date = 'e.expense_date';
            $key = 'e.id';
            $query->select('e.id', 'e.trip_id', 't.title as trip_title', 'e.description', 'e.expense_date', 'a.share_amount_idr as amount_idr');
        } else {
            $latest = DB::table('payment_submissions')->select('bill_id')
                ->selectRaw('MAX(attempt_no) AS latest_attempt')->groupBy('bill_id');
            $outgoing = in_array($category, ['outgoing', 'pending-outgoing'], true);
            $pending = str_starts_with($category, 'pending-');
            $query = DB::table('bills as b')->join('shared_expenses as e', 'e.id', '=', 'b.shared_expense_id')
                ->join('trips as t', 't.id', '=', 'e.trip_id')
                ->whereIn('e.trip_id', (clone $accessible)->where('trip_type', 'group')->select('trips.id')->toBase())
                ->where($outgoing ? 'b.debtor_user_id' : 'e.paid_by_user_id', $id)
                ->leftJoinSub($latest, 'l', 'l.bill_id', '=', 'b.id')
                ->leftJoin('payment_submissions as s', function (JoinClause $join): void {
                    $join->on('s.bill_id', '=', 'b.id')->on('s.attempt_no', '=', 'l.latest_attempt');
                });
            if ($pending) {
                $query->where('s.status', 'pending_confirmation');
            } else {
                $query->whereRaw("COALESCE(s.status, 'unpaid') <> 'confirmed'");
            }
            $amount = 'b.amount_idr';
            $date = 'e.expense_date';
            $key = 'b.id';
            $query->select('b.id', 'e.trip_id', 't.title as trip_title', 'e.description', 'e.expense_date', 'b.amount_idr')
                ->selectRaw("COALESCE(s.status, 'unpaid') AS status");
        }
        $total = (string) (clone $query)->sum($amount);
        $page = $query->orderByDesc($date)->orderByDesc($key)->paginate(25);
        $rows = $page->getCollection()->map(fn ($row) => array_merge((array) $row, [
            'amount_idr' => (string) $row->amount_idr,
        ]));
        return response()->json(['data' => [
            'category' => $category,
            'total_idr' => $total,
            'records' => $rows,
            'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** Calendar activities from trips visible to the authenticated user. */
    public function calendarActivities(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);

        $validated = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $from = \Carbon\CarbonImmutable::createFromFormat('!Y-m-d', $validated['from']);
        $to = \Carbon\CarbonImmutable::createFromFormat('!Y-m-d', $validated['to']);
        abort_if($from->diffInDays($to) > 62, 422, 'Rentang tanggal terlalu panjang.');

        $id = (int) $actor->getKey();
        $visible = Trip::query()
            ->where(function (Builder $query) use ($id): void {
                $query->where('owner_user_id', $id)
                    ->orWhereHas('memberships', fn (Builder $members) => $members->where('user_id', $id));
            })
            ->notHiddenFor($id);

        $activities = DB::table('itinerary_items as i')
            ->join('trips as t', 't.id', '=', 'i.trip_id')
            ->whereIn('i.trip_id', $visible->select('trips.id')->toBase())
            ->whereBetween('i.activity_date', [$validated['from'], $validated['to']])
            ->orderBy('i.activity_date')
            ->orderBy('i.start_time')
            ->orderBy('i.sort_order')
            ->orderBy('i.id')
            ->get([
                'i.id', 'i.trip_id', 'i.title', 'i.activity_date',
                'i.start_time', 'i.end_time', 'i.is_completed', 't.title as trip_title',
            ]);

        return response()->json(['data' => $activities])
            ->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);
        $id = (int) $actor->getKey();
        $now = now('Asia/Jakarta');
        $today = $now->toDateString();
        $accessible = Trip::query()->where(function (Builder $query) use ($id): void {
            $query->where('owner_user_id', $id)
                ->orWhereHas('memberships', fn (Builder $members) => $members->where('user_id', $id));
        });
        $visible = (clone $accessible)->notHiddenFor($id);
        $active = (clone $visible)->where('status', 'active');
        // Use the same calendar filters as the trip list; keep the open
        // lifecycle query for budget/itinerary eligibility, not status labels.
        $upcoming = (clone $visible)->scheduleStatus('upcoming', $today);
        $ongoing = (clone $visible)->scheduleStatus('active', $today);
        $summary = [
            'active' => (clone $ongoing)->count(),
            'ongoing' => (clone $ongoing)->count(),
            'upcoming' => (clone $upcoming)->count(),
            'ended' => (clone $visible)->scheduleStatus('completed', $today)->count(),
        ];
        $ongoingTrips = (clone $ongoing)->withCount('memberships')
            ->orderBy('start_date')->orderBy('id')->limit(3)->get();
        $upcomingTrips = (clone $upcoming)->withCount('memberships')
            ->orderBy('start_date')->orderBy('id')->limit(3)->get();
        $recentTrips = (clone $visible)->withCount('memberships')
            ->orderByDesc('created_at')->orderByDesc('id')->limit(6)->get();

        $activities = DB::table('itinerary_items as i')->join('trips as t', 't.id', '=', 'i.trip_id')
            ->whereIn('i.trip_id', (clone $active)->select('trips.id')->toBase())
            ->where('i.is_completed', false)
            ->where(function ($query) use ($today, $now): void {
                $query->where('i.activity_date', '>', $today)
                    ->orWhere(fn ($sameDay) => $sameDay->where('i.activity_date', $today)
                        ->where('i.start_time', '>=', $now->format('H:i:s')));
            })
            ->orderBy('i.activity_date')->orderBy('i.start_time')->orderBy('i.sort_order')->orderBy('i.id')
            ->limit(5)->get(['i.id', 'i.trip_id', 'i.title', 'i.activity_date', 'i.start_time', 't.title as trip_title']);

        // Aggregate expenses by trip before joining budgets, avoiding fan-out.
        // Only personal records owned by the session user ever participate.
        $spending = DB::table('personal_expenses')->where('user_id', $id)
            ->select('trip_id')->selectRaw('SUM(amount_idr) AS spent')->groupBy('trip_id');
        $budget = DB::table('trips as t')
            ->whereIn('t.id', (clone $active)->select('trips.id')->toBase())
            ->leftJoin('personal_budgets as p', function (JoinClause $join) use ($id): void {
                $join->on('p.trip_id', '=', 't.id')->where('p.user_id', '=', $id);
            })->leftJoinSub($spending, 'x', 'x.trip_id', '=', 't.id')
            ->selectRaw('COUNT(p.id) AS configured_count')
            ->selectRaw('COALESCE(SUM(p.amount_idr), 0) AS budget_idr')
            ->selectRaw('COALESCE(SUM(x.spent), 0) AS total_spent_idr')
            ->selectRaw('COALESCE(SUM(CASE WHEN p.id IS NOT NULL THEN COALESCE(x.spent, 0) ELSE 0 END), 0) AS budgeted_spent_idr')
            ->selectRaw('COALESCE(SUM(CASE WHEN p.id IS NOT NULL THEN p.amount_idr - COALESCE(x.spent, 0) ELSE 0 END), 0) AS remaining_idr')
            ->first();
        $configured = (int) $budget->configured_count;

        // Follow UC-15: latest attempt alone determines status, confirmed alone
        // settles a bill. Include ended trips, and never net incoming/outgoing.
        $latest = DB::table('payment_submissions')->select('bill_id')
            ->selectRaw('MAX(attempt_no) AS latest_attempt')->groupBy('bill_id');
        $payments = DB::table('bills as b')->join('shared_expenses as e', 'e.id', '=', 'b.shared_expense_id')
            ->whereIn('e.trip_id', (clone $accessible)->where('trip_type', 'group')->select('trips.id')->toBase())
            ->where(fn ($q) => $q->where('b.debtor_user_id', $id)->orWhere('e.paid_by_user_id', $id))
            ->leftJoinSub($latest, 'l', 'l.bill_id', '=', 'b.id')
            ->leftJoin('payment_submissions as s', function (JoinClause $join): void {
                $join->on('s.bill_id', '=', 'b.id')->on('s.attempt_no', '=', 'l.latest_attempt');
            })
            ->selectRaw("COALESCE(SUM(CASE WHEN b.debtor_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS outgoing_idr", [$id])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS incoming_idr", [$id])
            ->selectRaw("COALESCE(SUM(CASE WHEN b.debtor_user_id = ? AND s.status = 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS paid_idr", [$id])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND s.status = 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS received_idr", [$id])
            ->selectRaw("COALESCE(SUM(CASE WHEN b.debtor_user_id = ? AND s.status = 'pending_confirmation' THEN 1 ELSE 0 END), 0) AS pending_outgoing", [$id])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND s.status = 'pending_confirmation' THEN 1 ELSE 0 END), 0) AS pending_incoming", [$id])
            ->first();

        // Global finance includes all accessible trips, even ended/hidden ones.
        // The allocation is the user's own share (including the initial payer's
        // share), independent of bill settlement. Never add payment amounts to it.
        $personalTotal = DB::table('personal_expenses as p')->where('p.user_id', $id)
            ->whereIn('p.trip_id', (clone $accessible)->select('trips.id')->toBase())
            ->selectRaw('COALESCE(SUM(p.amount_idr), 0) AS amount')->first();
        $sharedTotal = DB::table('bill_allocations as a')->join('shared_expenses as e', 'e.id', '=', 'a.shared_expense_id')
            ->where('a.user_id', $id)
            ->whereIn('e.trip_id', (clone $accessible)->where('trip_type', 'group')->select('trips.id')->toBase())
            ->selectRaw('COALESCE(SUM(a.share_amount_idr), 0) AS amount')->first();

        // Actual records, not an invented audit log. No other member's expenses.
        $recentExpenses = DB::table('personal_expenses as p')->join('trips as t', 't.id', '=', 'p.trip_id')
            ->where('p.user_id', $id)->whereIn('p.trip_id', (clone $visible)->select('trips.id')->toBase())
            ->orderByDesc('p.created_at')->orderByDesc('p.id')->limit(5)
            ->get(['p.id', 'p.trip_id', 'p.description', 'p.expense_date', 'p.amount_idr', 't.title as trip_title'])
            ->map(fn ($row) => array_merge((array) $row, ['amount_idr' => (string) $row->amount_idr]));

        return response()->json(['data' => [
            'summary' => $summary,
            'ongoing_trips' => TripResource::collection($ongoingTrips)->resolve($request),
            'upcoming_trips' => TripResource::collection($upcomingTrips)->resolve($request),
            'recent_trips' => TripResource::collection($recentTrips)->resolve($request),
            'upcoming_activities' => $activities,
            'personal_budget' => [
                'configured_count' => $configured,
                'unconfigured_count' => (clone $active)->count() - $configured,
                'budget_idr' => $configured ? (string) $budget->budget_idr : null,
                'budgeted_spent_idr' => (string) $budget->budgeted_spent_idr,
                'total_spent_idr' => (string) $budget->total_spent_idr,
                'remaining_idr' => $configured ? (string) $budget->remaining_idr : null,
            ],
            'finance_summary' => [
                'personal_expenses_idr' => (string) $personalTotal->amount,
                'shared_share_idr' => (string) $sharedTotal->amount,
            ],
            'payments' => [
                'outgoing_idr' => (string) $payments->outgoing_idr,
                'incoming_idr' => (string) $payments->incoming_idr,
                'paid_idr' => (string) $payments->paid_idr,
                'received_idr' => (string) $payments->received_idr,
                'pending_outgoing' => (int) $payments->pending_outgoing,
                'pending_incoming' => (int) $payments->pending_incoming,
            ],
            'recent_personal_expenses' => $recentExpenses,
        ]])->header('Cache-Control', 'private, no-store');
    }
}
