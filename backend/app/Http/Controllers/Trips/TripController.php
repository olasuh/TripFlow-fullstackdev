<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Http\Requests\IndexTripsRequest;
use App\Http\Requests\JoinTripRequest;
use App\Http\Requests\StoreTripRequest;
use App\Http\Requests\UpdateTripRequest;
use App\Http\Resources\TripResource;
use App\Models\Trip;
use App\Services\TripCreationService;
use App\Services\TripArchiveService;
use App\Services\TripLifecycleService;
use App\Services\TripJoinService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class TripController extends Controller
{
    public function index(IndexTripsRequest $request): AnonymousResourceCollection
    {
        $validated = $request->validated();
        $userId = $request->user()->getKey();
        $todayWib = now('Asia/Jakarta')->toDateString();

        $accessible = $this->visibleTo($userId);
        $visible = (clone $accessible)->notHiddenFor($userId);
        $summary = [
            'active' => (clone $visible)->scheduleStatus('active', $todayWib)->count(),
            'upcoming' => (clone $visible)->scheduleStatus('upcoming', $todayWib)->count(),
            'ended' => (clone $visible)->scheduleStatus('completed', $todayWib)->count(),
        ];

        if (($validated['visibility'] ?? 'visible') === 'all') {
            $visible = $accessible;
        } elseif (($validated['visibility'] ?? 'visible') === 'hidden') {
            $visible = $accessible->where('status', 'ended')->whereHas('memberships', fn (Builder $members) => $members
                ->where('user_id', $userId)->whereNotNull('hidden_at'));
        }

        if (isset($validated['schedule_status'])) {
            $visible->scheduleStatus($validated['schedule_status'], $todayWib);
        }
        if (isset($validated['status'])) {
            $visible->where('status', $validated['status']);
        }
        if ($request->boolean('upcoming')) {
            $visible->where('status', 'active')->whereDate('start_date', '>', $todayWib);
        }

        $trips = $visible->withCount('memberships')->withExists(['memberships as hidden_for_viewer' => fn (Builder $members) => $members->where('user_id', $userId)->whereNotNull('hidden_at')])
            ->orderByDesc('created_at')->orderByDesc('id')->paginate(12);

        return TripResource::collection($trips)->additional(['summary' => $summary]);
    }

    public function store(StoreTripRequest $request, TripCreationService $service): JsonResponse
    {
        $trip = $service->create($request->user(), $request->validated());
        $trip->loadCount('memberships');
        $trip->load('memberships.user:id,name');

        return (new TripResource($trip))->response()->setStatusCode(201);
    }

    public function show(Request $request, Trip $trip): TripResource
    {
        $this->assertUser($request);
        abort_unless($this->visibleTo($request->user()->getKey())->whereKey($trip->getKey())->exists(), 404);

        $trip->loadCount('memberships');
        $trip->load('memberships.user:id,name');
        $trip->setAttribute('chat_available', $trip->trip_type === 'group' && $trip->memberships->contains('user_id', $request->user()->getKey()));
        $trip->setAttribute('hidden_for_viewer', $trip->memberships()->where('user_id', $request->user()->getKey())->whereNotNull('hidden_at')->exists());

        return new TripResource($trip);
    }

    public function update(UpdateTripRequest $request, Trip $trip, TripLifecycleService $service): TripResource
    {
        Gate::authorize('update', $trip);
        $trip = $service->update($trip, $request->validated());
        $trip->loadCount('memberships');
        $trip->load('memberships.user:id,name');

        return new TripResource($trip);
    }

    public function end(Request $request, Trip $trip, TripLifecycleService $service): TripResource
    {
        $this->assertUser($request);
        abort_unless($this->visibleTo($request->user()->getKey())->whereKey($trip->getKey())->exists(), 404);
        Gate::authorize('end', $trip);
        $trip = $service->end($trip);
        $trip->loadCount('memberships');
        $trip->load('memberships.user:id,name');

        return new TripResource($trip);
    }

    public function destroy(Request $request, Trip $trip, TripArchiveService $service): JsonResponse
    {
        $this->assertUser($request);
        abort_unless($this->visibleTo($request->user()->getKey())->whereKey($trip->id)->exists(), 404);
        $service->delete($trip, $request->user());
        return response()->json(['message' => 'Perjalanan berhasil dihapus.']);
    }

    public function visibility(Request $request, Trip $trip, TripArchiveService $service): JsonResponse
    {
        $this->assertUser($request);
        abort_unless($this->visibleTo($request->user()->getKey())->whereKey($trip->id)->exists(), 404);
        $validated = $request->validate(['hidden' => ['required', 'boolean']]);
        $service->setHidden($trip, $request->user(), (bool) $validated['hidden']);
        return response()->json(['data' => ['is_hidden' => (bool) $validated['hidden']]]);
    }

    public function join(JoinTripRequest $request, TripJoinService $service): JsonResponse
    {
        $member = $service->join($request->user(), $request->validated('invitation_code'));

        return response()->json(['data' => [
            'trip_id' => $member->trip_id,
            'membership_id' => $member->getKey(),
        ]]);
    }

    public function invitation(Request $request, Trip $trip): JsonResponse
    {
        $this->assertUser($request);
        // Do not disclose existence or invitation code to non-owners (including members).
        abort_unless((int) $trip->owner_user_id === (int) $request->user()->getKey(), 404);
        abort_unless($trip->trip_type === 'group' && $trip->status === 'active', 404);

        return response()->json(['data' => ['code' => $trip->invitation_code]])
            ->header('Cache-Control', 'private, no-store, max-age=0');
    }

    private function assertUser(Request $request): void
    {
        abort_unless($request->user()?->role === 'user', 403);
    }

    private function visibleTo(int $userId): Builder
    {
        return Trip::query()->where(function (Builder $query) use ($userId): void {
            $query->where('owner_user_id', $userId)
                ->orWhereHas('memberships', fn (Builder $memberships) => $memberships->where('user_id', $userId));
        });
    }
}
