<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Http\Requests\ItineraryItemRequest;
use App\Http\Requests\ReorderItineraryRequest;
use App\Http\Resources\ItineraryItemResource;
use App\Models\ItineraryItem;
use App\Models\Trip;
use App\Services\ItineraryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class ItineraryController extends Controller
{
    private function authorizeVisible(Request $request, Trip $trip, string $ability): void
    {
        $user = $request->user();
        abort_unless($user?->role === 'user', 403);
        $owner = (int) $trip->owner_user_id === (int) $user->getKey();
        abort_unless($owner || $trip->memberships()->where('user_id', $user->getKey())->exists(), 404);
        Gate::authorize($ability, $trip);
    }

    private function itemInTrip(Trip $trip, ItineraryItem $item): void
    {
        abort_unless((int) $item->trip_id === (int) $trip->getKey(), 404);
    }

    public function index(Request $request, Trip $trip, ItineraryService $service): AnonymousResourceCollection
    {
        $this->authorizeVisible($request, $trip, 'viewItinerary');
        $validated = Validator::make($request->query(), ['date' => ['sometimes', 'required', 'date_format:Y-m-d']])->validate();
        $date = $validated['date'] ?? null;
        if ($date !== null && ($date < $trip->start_date->format('Y-m-d') || $date > $trip->end_date->format('Y-m-d'))) {
            throw ValidationException::withMessages(['date' => 'Tanggal harus berada dalam rentang perjalanan.']);
        }
        $query = $service->orderedQuery($trip);
        if ($date !== null) {
            $query->whereDate('activity_date', $date);
        }
        return ItineraryItemResource::collection($service->addConflictWarnings($query->get()));
    }

    /** Compact monthly totals for the interactive trip calendar; never exposes other trips. */
    public function calendar(Request $request, Trip $trip): JsonResponse
    {
        $this->authorizeVisible($request, $trip, 'viewItinerary');
        $validated = Validator::make($request->query(), [
            'month' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
        ])->validate();
        $month = $validated['month'];
        $first = $month.'-01';
        $last = date('Y-m-t', strtotime($first));
        if ($last < $trip->start_date->format('Y-m-d') || $first > $trip->end_date->format('Y-m-d')) {
            throw ValidationException::withMessages(['month' => 'Bulan harus berada dalam rentang perjalanan.']);
        }

        $days = DB::table('itinerary_items')
            ->where('trip_id', $trip->getKey())
            ->whereBetween('activity_date', [$first, $last])
            ->select('activity_date')
            ->selectRaw('COUNT(*) AS total, SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed')
            ->groupBy('activity_date')
            ->orderBy('activity_date')
            ->get()
            ->map(fn ($row) => [
                'date' => (string) $row->activity_date,
                'total' => (int) $row->total,
                'completed' => (int) $row->completed,
            ])->all();
        $total = array_sum(array_column($days, 'total'));
        $completed = array_sum(array_column($days, 'completed'));

        return response()->json([
            'month' => $month,
            'days' => $days,
            'totals' => [
                'total' => $total,
                'completed' => $completed,
                'remaining' => $total - $completed,
            ],
        ]);
    }

    public function store(ItineraryItemRequest $request, Trip $trip, ItineraryService $service): JsonResponse
    {
        $this->authorizeVisible($request, $trip, 'createItinerary');
        $item = $service->store($trip, $request->user()->getKey(), $request->validated());
        $day = $service->addConflictWarnings($service->orderedQuery($trip)->whereDate('activity_date', $item->activity_date->format('Y-m-d'))->get());
        return (new ItineraryItemResource($day->firstWhere('id', $item->id)))->response()->setStatusCode(201);
    }

    public function update(ItineraryItemRequest $request, Trip $trip, ItineraryItem $item, ItineraryService $service): ItineraryItemResource
    {
        $this->itemInTrip($trip, $item);
        $this->authorizeVisible($request, $trip, 'manageItinerary');
        $item = $service->update($trip, $item, $request->validated());
        $day = $service->addConflictWarnings($service->orderedQuery($trip)->whereDate('activity_date', $item->activity_date->format('Y-m-d'))->get());
        return new ItineraryItemResource($day->firstWhere('id', $item->id));
    }

    public function completion(Request $request, Trip $trip, ItineraryItem $item, ItineraryService $service): ItineraryItemResource
    {
        $this->itemInTrip($trip, $item);
        $this->authorizeVisible($request, $trip, 'completeItinerary');
        $validated = $request->validate([
            'is_completed' => ['required', 'boolean'],
            'trip_id' => ['prohibited'],
            'created_by_user_id' => ['prohibited'],
            'sort_order' => ['prohibited'],
        ], [
            'is_completed.required' => 'Status selesai wajib diisi.',
            'is_completed.boolean' => 'Status selesai harus berupa boolean.',
        ]);
        $updated = $service->setCompletion($trip, $item, (bool) $validated['is_completed']);
        $day = $service->addConflictWarnings($service->orderedQuery($trip)
            ->whereDate('activity_date', $updated->activity_date->format('Y-m-d'))->get());
        return new ItineraryItemResource($day->firstWhere('id', $updated->id));
    }

    public function destroy(Request $request, Trip $trip, ItineraryItem $item, ItineraryService $service): \Illuminate\Http\Response
    {
        $this->itemInTrip($trip, $item);
        $this->authorizeVisible($request, $trip, 'manageItinerary');
        $service->delete($trip, $item);
        return response()->noContent();
    }

    public function reorder(ReorderItineraryRequest $request, Trip $trip, ItineraryService $service): AnonymousResourceCollection
    {
        $this->authorizeVisible($request, $trip, 'manageItinerary');
        $values = $request->validated();
        if ($values['activity_date'] < $trip->start_date->format('Y-m-d') || $values['activity_date'] > $trip->end_date->format('Y-m-d')) {
            throw ValidationException::withMessages(['activity_date' => 'Tanggal harus berada dalam rentang perjalanan.']);
        }
        $items = $service->reorder($trip, $values['activity_date'], $values['item_ids']);
        return ItineraryItemResource::collection($service->addConflictWarnings($items));
    }
}
