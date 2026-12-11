<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTripRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'user';
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];
        foreach (['title', 'destination', 'description'] as $field) {
            if ($this->exists($field)) {
                $value = $this->input($field);
                $normalized[$field] = is_string($value) ? trim($value) : $value;
            }
        }
        $this->merge($normalized);
    }

    public function rules(): array
    {
        $todayWib = now('Asia/Jakarta')->toDateString();

        return [
            'cover_preset' => ['nullable', Rule::in(['beach', 'mountain', 'city'])],
            'title' => ['required', 'string', 'max:160'],
            'destination' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'trip_type' => ['required', Rule::in(['personal', 'group'])],
            'start_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.$todayWib],
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'owner_user_id' => ['prohibited'],
            'user_id' => ['prohibited'],
            'status' => ['prohibited'],
            'invitation_code' => ['prohibited'],
            'ended_at' => ['prohibited'],
            'members' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Nama perjalanan wajib diisi.',
            'title.max' => 'Nama perjalanan maksimal 160 karakter.',
            'destination.max' => 'Tujuan maksimal 255 karakter.',
            'description.max' => 'Deskripsi maksimal 2000 karakter.',
            'trip_type.required' => 'Jenis perjalanan wajib dipilih.',
            'trip_type.in' => 'Jenis perjalanan tidak valid.',
            'start_date.required' => 'Tanggal mulai wajib diisi.',
            'start_date.date_format' => 'Format tanggal mulai harus YYYY-MM-DD.',
            'start_date.after_or_equal' => 'Tanggal mulai tidak boleh sebelum hari ini (WIB).',
            'end_date.required' => 'Tanggal selesai wajib diisi.',
            'end_date.date_format' => 'Format tanggal selesai harus YYYY-MM-DD.',
            'end_date.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'owner_user_id.prohibited' => 'Pemilik perjalanan ditentukan oleh sistem.',
        ];
    }
}
