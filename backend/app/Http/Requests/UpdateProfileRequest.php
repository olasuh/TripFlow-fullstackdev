<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Admin may view /api/v1/me but cannot change their own profile (UC-16).
        return $this->user()?->role === 'user';
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if ($this->exists('name')) {
            $name = $this->input('name');
            $normalized['name'] = is_string($name) ? trim($name) : $name;
        }
        if ($this->exists('email')) {
            $email = $this->input('email');
            $normalized['email'] = is_string($email) ? Str::lower(trim($email)) : $email;
        }

        $this->merge($normalized);
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => [
                'sometimes', 'required', 'string', 'email', 'max:254',
                Rule::unique('users', 'email')->ignore($this->user()->getKey()),
            ],
            // No public endpoint can change role, password, or another user ID.
            'id' => ['prohibited'],
            'user_id' => ['prohibited'],
            'role' => ['prohibited'],
            'password' => ['prohibited'],
            'password_confirmation' => ['prohibited'],
            'remember' => ['prohibited'],
            'email_verified_at' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama wajib diisi.',
            'name.string' => 'Nama harus berupa teks.',
            'name.max' => 'Nama maksimal 120 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.string' => 'Alamat email harus berupa teks.',
            'email.max' => 'Alamat email maksimal 254 karakter.',
            'email.unique' => 'Alamat email sudah digunakan.',
        ];
    }
}
