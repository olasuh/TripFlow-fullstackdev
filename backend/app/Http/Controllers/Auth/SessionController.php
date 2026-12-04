<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        // Normalize BEFORE unique validation, not only in User model mutator.
        $name = $request->input('name');
        $email = $request->input('email');
        $request->merge([
            'name' => is_string($name) ? trim($name) : $name,
            'email' => is_string($email) ? Str::lower(trim($email)) : $email,
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'role' => ['prohibited'],
            'remember' => ['prohibited'],
        ]);

        // Role is never accepted from the client. users.role has DB default 'user'.
        $user = User::query()->create([
            'name' => trim($validated['name']),
            'email' => $validated['email'],
            'password' => $validated['password'], // Eloquent cast: hashed
        ])->refresh(); // Read DB-generated role default before returning the public user DTO.

        // Registration NEVER logs the new user in.
        return response()->json([
            'message' => 'Registrasi berhasil. Silakan masuk.',
            'data' => $this->publicUser($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $email = $request->input('email');
        if (is_string($email)) {
            $request->merge(['email' => Str::lower(trim($email))]);
        }
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:254'],
            'password' => ['required', 'string'],
            'remember' => ['prohibited'],
        ]);

        $key = 'tripflow-login:'.hash('sha256', $validated['email'].'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json([
                'message' => 'Terlalu banyak percobaan masuk. Coba lagi beberapa saat.',
            ], 429)->header('Retry-After', (string) RateLimiter::availableIn($key));
        }

        if (! Auth::guard('web')->attempt([
            'email' => $validated['email'],
            'password' => $validated['password'],
            'account_deleted_at' => null,
        ], false)) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages([
                'email' => ['Email atau kata sandi salah.'],
            ]);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate(); // session fixation protection + CSRF refresh

        return response()->json([
            'message' => 'Berhasil masuk.',
            'data' => $this->publicUser(Auth::guard('web')->user()),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->publicUser($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    private function publicUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
        ];
    }
}
