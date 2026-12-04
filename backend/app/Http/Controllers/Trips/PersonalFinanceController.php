<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Http\Requests\PersonalBudgetRequest;
use App\Http\Requests\PersonalExpenseRequest;
use App\Http\Resources\PersonalExpenseResource;
use App\Models\PersonalExpense;
use App\Models\Trip;
use App\Services\PersonalFinanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class PersonalFinanceController extends Controller
{
    private function authorizeTrip(Request $request, Trip $trip, string $ability): int
    {
        $user = $request->user();
        abort_unless($user?->role === 'user', 403);
        $owner = (int) $trip->owner_user_id === (int) $user->getKey();
        abort_unless($owner || $trip->memberships()->where('user_id', $user->getKey())->exists(), 404);
        Gate::authorize($ability, $trip);
        return (int) $user->getKey();
    }

    private function checkExpense(Trip $trip, PersonalExpense $expense, int $userId): void
    {
        abort_unless((int) $expense->trip_id === (int) $trip->getKey()
            && (int) $expense->user_id === $userId, 404);
    }

    public function index(Request $request, Trip $trip, PersonalFinanceService $service): JsonResponse
    {
        $userId = $this->authorizeTrip($request, $trip, 'viewPersonalFinance');
        return response()->json(['data' => $service->overview($trip, $userId)]);
    }

    public function budget(PersonalBudgetRequest $request, Trip $trip, PersonalFinanceService $service): JsonResponse
    {
        $userId = $this->authorizeTrip($request, $trip, 'managePersonalFinance');
        $service->setBudget($trip, $userId, $request->validated());
        return response()->json(['data' => $service->overview($trip, $userId)]);
    }

    public function store(PersonalExpenseRequest $request, Trip $trip, PersonalFinanceService $service): JsonResponse
    {
        $userId = $this->authorizeTrip($request, $trip, 'managePersonalFinance');
        $expense = $service->storeExpense($trip, $userId, $request->validated());
        return (new PersonalExpenseResource($expense))->response()->setStatusCode(201);
    }

    public function update(PersonalExpenseRequest $request, Trip $trip, PersonalExpense $expense, PersonalFinanceService $service): PersonalExpenseResource
    {
        $userId = $this->authorizeTrip($request, $trip, 'managePersonalFinance');
        $this->checkExpense($trip, $expense, $userId);
        return new PersonalExpenseResource($service->updateExpense($trip, $userId, (int) $expense->getKey(), $request->validated()));
    }

    public function destroy(Request $request, Trip $trip, PersonalExpense $expense, PersonalFinanceService $service): JsonResponse
    {
        $userId = $this->authorizeTrip($request, $trip, 'managePersonalFinance');
        $this->checkExpense($trip, $expense, $userId);
        $service->deleteExpense($trip, $userId, (int) $expense->getKey());
        return response()->json(null, 204);
    }
}
