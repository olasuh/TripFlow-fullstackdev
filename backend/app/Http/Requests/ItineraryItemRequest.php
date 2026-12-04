<?php

namespace App\Http\Requests;

use App\Models\ItineraryItem;
use App\Models\Trip;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;
use Illuminate\Validation\Rule;

class ItineraryItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();
        $trip = $this->route('trip');
        if (! $user || ! $trip instanceof Trip || $user->role !== 'user') {
            return false;
        }

        // Nonparticipants cannot infer whether a private trip exists.
        $isOwner = (int) $trip->owner_user_id === (int) $user->getKey();
        if (! $isOwner && ! $trip->memberships()->where('user_id', $user->getKey())->exists()) {
            abort(404);
        }
        $item = $this->route('item');
        if ($item instanceof ItineraryItem && (int) $item->trip_id !== (int) $trip->getKey()) {
            abort(404);
        }

        return Gate::forUser($user)->allows($this->isMethod('post') ? 'createItinerary' : 'manageItinerary', $trip);
    }

    protected function prepareForValidation(): void
    {
        $values = [];
        foreach (['title', 'location', 'notes', 'estimated_cost_idr'] as $field) {
            if ($this->exists($field) && is_string($this->input($field))) {
                $values[$field] = trim($this->input($field));
            }
        }
        $this->merge($values);
    }

    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';
        return [
            'title' => [$required, 'required', 'string', 'max:160'],
            // Optional for compatibility with existing API clients; DB defaults to Other.
            'category' => ['sometimes', 'required', 'string', Rule::in([
                'restaurant', 'cafe', 'beach', 'museum', 'sightseeing',
                'accommodation', 'transport', 'shopping', 'other',
            ])],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'activity_date' => [$required, 'required', 'date_format:Y-m-d'],
            'start_time' => [$required, 'required', 'date_format:H:i'],
            'end_time' => ['sometimes', 'nullable', 'date_format:H:i'],
            'estimated_cost_idr' => ['sometimes', 'nullable', 'regex:/^(0|[1-9][0-9]*)$/'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'trip_id' => ['prohibited'],
            'created_by_user_id' => ['prohibited'],
            'sort_order' => ['prohibited'],
            'id' => ['prohibited'],
            'warnings' => ['prohibited'],
            'is_completed' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            /** @var Trip $trip */
            $trip = $this->route('trip');
            $item = $this->route('item');
            $date = $this->input('activity_date', $item instanceof ItineraryItem ? $item->activity_date->format('Y-m-d') : null);
            $start = $this->input('start_time', $item instanceof ItineraryItem ? substr($item->start_time, 0, 5) : null);
            $end = $this->exists('end_time') ? $this->input('end_time') : ($item instanceof ItineraryItem ? $item->end_time : null);
            if ($date < $trip->start_date->format('Y-m-d') || $date > $trip->end_date->format('Y-m-d')) {
                $validator->errors()->add('activity_date', 'Tanggal aktivitas harus berada dalam rentang perjalanan.');
            }
            if ($end !== null && $end !== '' && substr($end, 0, 5) <= substr($start, 0, 5)) {
                $validator->errors()->add('end_time', 'Jam selesai harus setelah jam mulai pada hari yang sama (WIB).');
            }
            $amount = $this->input('estimated_cost_idr');
            if ($amount !== null && $amount !== '') {
                $value = (string) $amount;
                $limit = '9223372036854775807';
                if (strlen($value) > strlen($limit) || (strlen($value) === strlen($limit) && strcmp($value, $limit) > 0)) {
                    $validator->errors()->add('estimated_cost_idr', 'Estimasi biaya melebihi batas nominal yang didukung.');
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Nama kegiatan wajib diisi.',
            'title.max' => 'Nama kegiatan maksimal 160 karakter.',
            'category.in' => 'Jenis kegiatan tidak tersedia.',
            'category.required' => 'Pilih jenis kegiatan yang tersedia.',
            'activity_date.required' => 'Tanggal kegiatan wajib diisi.',
            'activity_date.date_format' => 'Tanggal kegiatan harus YYYY-MM-DD.',
            'start_time.required' => 'Jam mulai wajib diisi.',
            'start_time.date_format' => 'Jam mulai harus HH:mm (WIB).',
            'end_time.date_format' => 'Jam selesai harus HH:mm (WIB).',
            'location.max' => 'Lokasi maksimal 255 karakter.',
            'estimated_cost_idr.regex' => 'Estimasi biaya harus bilangan rupiah bulat, minimal 0.',
            'notes.max' => 'Catatan maksimal 5000 karakter.',
        ];
    }
}
