<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSharedExpenseRequest;
use App\Http\Requests\UpdateSharedExpenseRequest;
use App\Http\Resources\SharedExpenseResource;
use App\Models\SharedExpense;
use App\Models\Trip;
use App\Services\SharedExpenseService;
use App\Services\ReceiptOcrService;
use Illuminate\Validation\ValidationException;
use App\Support\PersonalExpenseCategories;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;

final class SharedExpenseController extends Controller
{
    private function authorizeMember(Request $request, Trip $trip, string $ability): int
    {
        $user = $request->user();
        abort_unless($user?->role === 'user', 403);
        abort_unless($trip->trip_type === 'group', 404);
        // Hide trip financial resources from unaffiliated users.
        abort_unless($trip->memberships()->where('user_id', $user->getKey())->exists(), 404);
        Gate::authorize($ability, $trip);
        return (int) $user->getKey();
    }

    public function index(Request $request, Trip $trip, SharedExpenseService $service): JsonResponse
    {
        $actorId = $this->authorizeMember($request, $trip, 'viewSharedExpenses');
        $page = SharedExpense::query()->where('trip_id', $trip->getKey())
            ->with(['creator:id,name', 'payer:id,name', 'trip:id,owner_user_id,status',
                'itineraryItem' => fn ($query) => $query->where('trip_id', $trip->getKey()),
                'items.shares', 'charges.shares',
                'allocations.user:id,name', 'bills.debtor:id,name', 'bills.latestSubmission'])
            ->orderByDesc('expense_date')->orderByDesc('id')->paginate(20);
        $members = $trip->memberships()->with('user:id,name')->orderBy('user_id')->get()
            ->map(fn ($member): array => [
                'id' => (int) $member->user_id,
                'name' => $member->user->name,
                'is_owner' => (int) $member->user_id === (int) $trip->owner_user_id,
            ])->all();
        return response()->json(['data' => [
            'expenses' => SharedExpenseResource::collection($page->getCollection())->resolve(),
            'members' => $members,
            'categories' => PersonalExpenseCategories::list(),
            'summary' => $this->summary($trip, $actorId),
            'can_create' => $trip->status === 'active' && count($members) >= 2,
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** Whole-trip totals; never aggregate the paginated expense resources. */
    private function summary(Trip $trip, int $actorId): array
    {
        $expenses = DB::table('shared_expenses')->where('trip_id', $trip->getKey());
        $categories = (clone $expenses)
            ->selectRaw("COALESCE(category, 'other') AS category, SUM(total_amount_idr) AS total_idr")
            ->groupByRaw("COALESCE(category, 'other')")
            ->orderByDesc('total_idr')->orderBy('category')->get()
            ->map(fn ($row) => ['category' => $row->category, 'total_idr' => (string) $row->total_idr])->all();
        $share = DB::table('bill_allocations as a')->join('shared_expenses as e', 'e.id', '=', 'a.shared_expense_id')
            ->where('e.trip_id', $trip->getKey())->where('a.user_id', $actorId)->sum('a.share_amount_idr');
        $latest = DB::table('payment_submissions')->select('bill_id')
            ->selectRaw('MAX(attempt_no) AS latest_attempt')->groupBy('bill_id');
        $bills = DB::table('bills as b')->join('shared_expenses as e', 'e.id', '=', 'b.shared_expense_id')
            ->leftJoinSub($latest, 'l', 'l.bill_id', '=', 'b.id')
            ->leftJoin('payment_submissions as s', function ($join): void {
                $join->on('s.bill_id', '=', 'b.id')->on('s.attempt_no', '=', 'l.latest_attempt');
            })->where('e.trip_id', $trip->getKey())
            ->where(fn ($q) => $q->where('e.paid_by_user_id', $actorId)->orWhere('b.debtor_user_id', $actorId))
            ->selectRaw('COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? THEN b.amount_idr ELSE 0 END), 0) AS advanced_idr', [$actorId])
            ->selectRaw("COALESCE(SUM(CASE WHEN b.debtor_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS outgoing_idr", [$actorId])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN b.amount_idr ELSE 0 END), 0) AS incoming_idr", [$actorId])
            ->selectRaw("COALESCE(SUM(CASE WHEN b.debtor_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN 1 ELSE 0 END), 0) AS outgoing_count", [$actorId])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND COALESCE(s.status, 'unpaid') <> 'confirmed' THEN 1 ELSE 0 END), 0) AS incoming_count", [$actorId])
            ->selectRaw("COALESCE(SUM(CASE WHEN e.paid_by_user_id = ? AND s.status = 'pending_confirmation' THEN 1 ELSE 0 END), 0) AS pending_incoming", [$actorId])
            ->first();
        return [
            'total_idr' => (string) (clone $expenses)->sum('total_amount_idr'),
            'own_share_idr' => (string) $share,
            'advanced_idr' => (string) $bills->advanced_idr,
            'outgoing_idr' => (string) $bills->outgoing_idr,
            'incoming_idr' => (string) $bills->incoming_idr,
            'outgoing_count' => (int) $bills->outgoing_count,
            'incoming_count' => (int) $bills->incoming_count,
            'pending_incoming' => (int) $bills->pending_incoming,
            'by_category' => $categories,
        ];
    }

    public function show(Request $request, Trip $trip, SharedExpense $expense, SharedExpenseService $service): SharedExpenseResource
    {
        $this->authorizeMember($request, $trip, 'viewSharedExpenses');
        abort_unless((int) $expense->trip_id === (int) $trip->getKey(), 404);
        return new SharedExpenseResource($service->load($expense));
    }

    public function scan(Request $request, Trip $trip, ReceiptOcrService $service): JsonResponse
    {
        $this->authorizeMember($request, $trip, 'createSharedExpense');
        if ($trip->status !== 'active') {
            return response()->json(['code' => 'TRIP_ENDED', 'message' => 'Perjalanan telah berakhir.'], 409);
        }
        if ($trip->memberships()->count() < 2) {
            throw ValidationException::withMessages(['image' => 'Perjalanan kelompok membutuhkan minimal dua anggota.']);
        }
        $request->validate(['image' => ['required','file','max:5120','mimetypes:image/jpeg,image/png']]);
        if (array_diff(array_keys($request->all()), ['image'])) {
            throw ValidationException::withMessages(['image' => 'Kirim hanya satu gambar struk.']);
        }
        $file = $request->file('image');
        $bytes = file_get_contents($file->getRealPath());
        $size = $bytes === false ? false : @getimagesizefromstring($bytes);
        if ($bytes === false || strlen($bytes) > 5242880 || ! $size || ! in_array($size[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG],true)
            || $size[0]<1 || $size[1]<1 || $size[0]>4000 || $size[1]>4000 || $size[0]*$size[1]>16000000) {
            throw ValidationException::withMessages(['image' => 'Gunakan JPG/PNG valid, maksimal 5 MiB dan 4000 piksel per sisi.']);
        }
        // PHP owns the transient upload; neither service stores it beyond this request.
        $draft = $service->scan($bytes, $size['mime']);
        return response()->json(['data'=>$draft])->header('Cache-Control','no-store');
    }

    public function preview(StoreSharedExpenseRequest $request, Trip $trip, SharedExpenseService $service): JsonResponse
    {
        $userId = $this->authorizeMember($request, $trip, 'createSharedExpense');
        return response()->json(['data' => $service->preview($trip, $userId, $request->validated())]);
    }

    public function update(UpdateSharedExpenseRequest $request, Trip $trip, SharedExpense $expense, SharedExpenseService $service): SharedExpenseResource
    {
        $userId = $this->authorizeMember($request, $trip, 'viewSharedExpenses');
        abort_unless((int) $expense->trip_id === (int) $trip->getKey(), 404);
        return new SharedExpenseResource($service->update($trip, $expense, $userId, $request->validated()));
    }

    public function destroy(Request $request, Trip $trip, SharedExpense $expense, SharedExpenseService $service): JsonResponse
    {
        $userId = $this->authorizeMember($request, $trip, 'viewSharedExpenses');
        abort_unless((int) $expense->trip_id === (int) $trip->getKey(), 404);
        $service->destroy($trip, $expense, $userId);
        return response()->json(['message' => 'Pengeluaran bersama berhasil dihapus.']);
    }

    public function store(StoreSharedExpenseRequest $request, Trip $trip, SharedExpenseService $service): JsonResponse
    {
        $userId = $this->authorizeMember($request, $trip, 'createSharedExpense');
        $expense = $service->store($trip, $userId, $request->validated());
        return (new SharedExpenseResource($expense))->response()->setStatusCode(201);
    }
}
