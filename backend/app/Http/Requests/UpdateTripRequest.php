<?php

namespace App\Http\Requests;

use App\Models\Trip;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

class UpdateTripRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $trip = $this->route('trip');
        if (! $user || $user->role !== 'user' || ! $trip instanceof Trip) {
            return false;
        }

        // Do not disclose the existence of a private trip to strangers.
        $owner = (int) $trip->owner_user_id === (int) $user->getKey();
        if (! $owner && ! $trip->memberships()->where('user_id', $user->getKey())->exists()) {
            abort(404);
        }

        // Policy is the authoritative owner-only edit rule; members receive 403.
        return Gate::forUser($user)->allows('update', $trip);
    }

    protected function prepareForValidation(): void
    {
        $values = [];
        foreach (['title', 'destination', 'description'] as $field) {
            if ($this->exists($field)) {
                $value = $this->input($field);
                $values[$field] = is_string($value) ? trim($value) : $value;
            }
        }
        $this->merge($values);
    }

    public function rules(): array
    {
        return [
            'cover_preset' => ['sometimes', 'nullable', Rule::in(['beach', 'mountain', 'city'])],
            'title' => ['sometimes', 'required', 'string', 'max:160'],
            'destination' => ['sometimes', 'nullable', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'start_date' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'end_date' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'trip_type' => ['prohibited'],
            'owner_user_id' => ['prohibited'],
            'user_id' => ['prohibited'],
            'status' => ['prohibited'],
            'invitation_code' => ['prohibited'],
            'ended_at' => ['prohibited'],
            'members' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $trip = $this->route('trip');
            if (! $trip instanceof Trip || $validator->errors()->count() > 0) {
                return;
            }
            $storedStart = $trip->start_date->format('Y-m-d');
            $storedEnd = $trip->end_date->format('Y-m-d');
            $start = $this->exists('start_date') ? $this->input('start_date') : $storedStart;
            $end = $this->exists('end_date') ? $this->input('end_date') : $storedEnd;
            $todayWib = now('Asia/Jakarta')->toDateString();

            if ($start !== $storedStart && $start < $todayWib) {
                $validator->errors()->add('start_date', 'Tanggal mulai baru tidak boleh sebelum hari ini (WIB).');
            }
            if ($end < $start) {
                $validator->errors()->add('end_date', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
            }

            // Never silently orphan an itinerary activity when shrinking the range.
            if (($start !== $storedStart || $end !== $storedEnd)
                && $trip->itineraryItems()->where(function ($query) use ($start, $end): void {
                    $query->whereDate('activity_date', '<', $start)->orWhereDate('activity_date', '>', $end);
                })->exists()) {
                $validator->errors()->add('end_date', 'Rentang baru harus tetap mencakup semua aktivitas itinerary yang tersimpan.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Nama perjalanan wajib diisi.',
            'title.max' => 'Nama perjalanan maksimal 160 karakter.',
            'destination.max' => 'Tujuan maksimal 255 karakter.',
            'description.max' => 'Deskripsi maksimal 2000 karakter.',
            'start_date.date_format' => 'Tanggal mulai harus menggunakan format YYYY-MM-DD.',
            'end_date.date_format' => 'Tanggal selesai harus menggunakan format YYYY-MM-DD.',
            'trip_type.prohibited' => 'Jenis perjalanan tidak dapat diubah.',
            'owner_user_id.prohibited' => 'Pemilik perjalanan tidak dapat diubah.',
            'status.prohibited' => 'Status perjalanan ditentukan oleh sistem.',
            'ended_at.prohibited' => 'Waktu pengakhiran ditentukan oleh sistem.',
            'invitation_code.prohibited' => 'Kode undangan tidak dapat diubah.',
        ];
    }
}
