<?php

use App\Http\Controllers\Auth\SessionController;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'service' => 'TripFlow REST API',
    'message' => 'Endpoint autentikasi, profil, perjalanan, dan undangan tersedia.',
]));

// Session routes belong to the WEB middleware group (session + CSRF).
Route::post('/register', [SessionController::class, 'register'])
    ->middleware('throttle:3,1');
Route::post('/login', [SessionController::class, 'login']);
Route::post('/logout', [SessionController::class, 'logout'])
    ->middleware('auth:web');
