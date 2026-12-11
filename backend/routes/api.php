<?php

use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Auth\SessionController;
use App\Http\Controllers\Profile\ProfileController;
use App\Http\Controllers\Trips\TripController;
use App\Http\Controllers\Trips\TripChatController;
use App\Http\Controllers\Trips\ItineraryController;
use App\Http\Controllers\Trips\PersonalFinanceController;
use App\Http\Controllers\Trips\SharedExpenseController;
use App\Http\Controllers\Trips\PaymentController;
use App\Http\Controllers\Trips\PaymentConfirmationController;
use App\Http\Controllers\Trips\PaymentStatusController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Minimal public liveness for deployment probes; no framework or database metadata.
    Route::get('/health', fn () => response()->json(['status' => 'ok']));

    Route::middleware(['auth:sanctum', \App\Http\Middleware\EnsureAccountActive::class])->group(function (): void {
        Route::get('/health/database', function (\Illuminate\Http\Request $request) {
            abort_unless($request->user()?->role === 'admin', 403);
            try {
                DB::select('SELECT 1');
                return response()->json(['status' => 'ok', 'database' => 'connected']);
            } catch (Throwable $exception) {
                report($exception);
                return response()->json(['status' => 'error', 'database' => 'unavailable'], 503);
            }
        });
        Route::get('/dashboard', [DashboardController::class, 'show']);
        Route::get('/dashboard/calendar', [DashboardController::class, 'calendarActivities']);
        Route::get('/dashboard/finance/{category}', [DashboardController::class, 'financeDetails']);
        Route::get('/me', [SessionController::class, 'me']);
        Route::patch('/me', [ProfileController::class, 'update']);
        Route::delete('/me', \App\Http\Controllers\Profile\DeleteAccountController::class)->middleware('throttle:5,1,account_delete');
        // UC-16: account-only Admin API; role is checked before target lookup.
        Route::get('/admin/users', [AdminUserController::class, 'index']);
        Route::get('/admin/users/{user}', [AdminUserController::class, 'show'])->whereNumber('user');
        Route::patch('/admin/users/{user}', [AdminUserController::class, 'update'])->whereNumber('user');
        Route::get('/trips', [TripController::class, 'index']);
        Route::post('/trips', [TripController::class, 'store']);
        Route::post('/trips/join', [TripController::class, 'join'])->middleware('throttle:30,1');
        Route::get('/trips/{trip}', [TripController::class, 'show'])->whereNumber('trip');
        Route::patch('/trips/{trip}', [TripController::class, 'update'])->whereNumber('trip');
        Route::post('/trips/{trip}/end', [TripController::class, 'end'])->whereNumber('trip');
        Route::delete('/trips/{trip}', [TripController::class, 'destroy'])->whereNumber('trip');
        Route::patch('/trips/{trip}/visibility', [TripController::class, 'visibility'])->whereNumber('trip');
        Route::get('/trips/{trip}/itinerary-items/calendar', [ItineraryController::class, 'calendar'])->whereNumber('trip');
        Route::get('/trips/{trip}/itinerary-items', [ItineraryController::class, 'index'])->whereNumber('trip');
        Route::post('/trips/{trip}/itinerary-items', [ItineraryController::class, 'store'])->whereNumber('trip');
        Route::patch('/trips/{trip}/itinerary-items/order', [ItineraryController::class, 'reorder'])->whereNumber('trip');
        Route::patch('/trips/{trip}/itinerary-items/{item}', [ItineraryController::class, 'update'])->whereNumber(['trip', 'item']);
        Route::delete('/trips/{trip}/itinerary-items/{item}', [ItineraryController::class, 'destroy'])->whereNumber(['trip', 'item']);
        Route::patch('/trips/{trip}/itinerary-items/{item}/completion', [ItineraryController::class, 'completion'])->whereNumber(['trip', 'item']);
        Route::get('/trips/{trip}/personal-finance', [PersonalFinanceController::class, 'index'])->whereNumber('trip');
        Route::put('/trips/{trip}/personal-finance/budget', [PersonalFinanceController::class, 'budget'])->whereNumber('trip');
        Route::post('/trips/{trip}/personal-finance/expenses', [PersonalFinanceController::class, 'store'])->whereNumber('trip');
        Route::patch('/trips/{trip}/personal-finance/expenses/{expense}', [PersonalFinanceController::class, 'update'])->whereNumber(['trip', 'expense']);
        Route::delete('/trips/{trip}/personal-finance/expenses/{expense}', [PersonalFinanceController::class, 'destroy'])->whereNumber(['trip', 'expense']);
        Route::get('/trips/{trip}/shared-expenses', [SharedExpenseController::class, 'index'])->whereNumber('trip');
        Route::post('/trips/{trip}/shared-expenses/scan', [SharedExpenseController::class, 'scan'])->whereNumber('trip')->middleware('throttle:6,1,receipt_scan');
        Route::post('/trips/{trip}/shared-expenses/preview', [SharedExpenseController::class, 'preview'])->whereNumber('trip');
        Route::post('/trips/{trip}/shared-expenses', [SharedExpenseController::class, 'store'])->whereNumber('trip');
        Route::get('/trips/{trip}/shared-expenses/{expense}', [SharedExpenseController::class, 'show'])->whereNumber(['trip', 'expense']);
        Route::put('/trips/{trip}/shared-expenses/{expense}', [SharedExpenseController::class, 'update'])->whereNumber(['trip', 'expense']);
        Route::delete('/trips/{trip}/shared-expenses/{expense}', [SharedExpenseController::class, 'destroy'])->whereNumber(['trip', 'expense']);
        // UC-13: billing and private proof endpoints (Sanctum authentication required).
        Route::get('/trips/{trip}/payments/bills', [PaymentController::class, 'index'])->whereNumber('trip');
        Route::post('/trips/{trip}/payments/bills/{bill}', [PaymentController::class, 'store'])->whereNumber(['trip', 'bill'])->middleware('throttle:10,1');
        Route::get('/trips/{trip}/payments/submissions/{submission}/proof', [PaymentController::class, 'proof'])->whereNumber(['trip', 'submission'])->middleware('throttle:30,1');
        // UC-15: trip-member status; detailed attempts only for debtor/creditor.
        Route::get('/trips/{trip}/payments/status', [PaymentStatusController::class, 'index'])->whereNumber('trip');
        Route::get('/trips/{trip}/payments/status/bills/{bill}', [PaymentStatusController::class, 'show'])->whereNumber(['trip', 'bill']);
        // UC-14: recipient-only inbox, details and guarded decisions.
        Route::get('/trips/{trip}/payments/incoming', [PaymentConfirmationController::class, 'index'])->whereNumber('trip');
        Route::get('/trips/{trip}/payments/incoming/{submission}', [PaymentConfirmationController::class, 'show'])->whereNumber(['trip', 'submission']);
        Route::post('/trips/{trip}/payments/incoming/{submission}/approve', [PaymentConfirmationController::class, 'approve'])->whereNumber(['trip', 'submission'])->middleware('throttle:10,1');
        Route::post('/trips/{trip}/payments/incoming/{submission}/reject', [PaymentConfirmationController::class, 'reject'])->whereNumber(['trip', 'submission'])->middleware('throttle:10,1');
        // Step 23C: group-member-only chat, bounded history and monotonic read markers.
        Route::get('/chat/groups', [TripChatController::class, 'groups']);
        Route::get('/trips/{trip}/chat/status', [TripChatController::class, 'status'])->whereNumber('trip');
        Route::get('/trips/{trip}/chat/messages', [TripChatController::class, 'index'])->whereNumber('trip');
        Route::post('/trips/{trip}/chat/messages', [TripChatController::class, 'store'])->whereNumber('trip')->middleware('throttle:30,1,trip_chat_send');
        Route::post('/trips/{trip}/chat/read', [TripChatController::class, 'read'])->whereNumber('trip');
        Route::get('/trips/{trip}/invitation', [TripController::class, 'invitation'])->whereNumber('trip');
    });
});
