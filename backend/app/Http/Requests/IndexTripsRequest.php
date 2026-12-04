<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexTripsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'user';
    }

    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::in(['active', 'ended'])],
            'schedule_status' => ['sometimes', Rule::in(['active', 'upcoming', 'completed'])],
            'upcoming' => ['sometimes', 'boolean'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'visibility' => ['sometimes', Rule::in(['visible', 'hidden', 'all'])],
        ];
    }
}
