<?php

namespace App\Http\Controllers\Profile;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateProfileRequest;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->safe()->only(['name', 'email']);

        try {
            $user->fill($data)->save();
        } catch (UniqueConstraintViolationException $exception) {
            // Handles a concurrent email change after the unique validation query.
            throw ValidationException::withMessages([
                'email' => ['Alamat email sudah digunakan.'],
            ]);
        }

        // Decision OP-04-01: do not log out or invalidate the active session
        // after changing email. Never return role/password input from the client.
        $user->refresh();

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
            ],
        ]);
    }
}
