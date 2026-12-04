<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

final class JoinTripRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Admin has no access to private trips, even if they know a code.
        return $this->user()?->role === 'user';
    }

    protected function prepareForValidation(): void
    {
        if ($this->exists('invitation_code') && is_string($this->input('invitation_code'))) {
            $this->merge(['invitation_code' => strtoupper(trim($this->input('invitation_code')))]);
        }
    }

    public function rules(): array
    {
        return [
            'invitation_code' => ['required', 'string', 'regex:/\A[A-Z0-9]{8}\z/'],
            // Membership, role, status and trip identity must be server-owned.
            'trip_id' => ['prohibited'],
            'user_id' => ['prohibited'],
            'owner_user_id' => ['prohibited'],
            'role' => ['prohibited'],
            'status' => ['prohibited'],
            'members' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'invitation_code.required' => 'Kode undangan wajib diisi.',
            'invitation_code.string' => 'Kode undangan tidak valid.',
            'invitation_code.regex' => 'Kode undangan harus berisi 8 karakter huruf A–Z atau angka 0–9.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Kode undangan tidak valid. Periksa kode yang dimasukkan.',
            'code' => 'INVITATION_INVALID',
            'errors' => $validator->errors(),
        ], 422));
    }
}
