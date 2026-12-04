<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

final class UserController extends Controller
{
    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403);
    }

    private function account(string $user): User
    {
        // Admin accounts, including the actor, are outside the UC-16 target set.
        return User::query()->where('role', 'user')->whereNull('account_deleted_at')->findOrFail($user);
    }

    private function identity(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'created_at' => $user->created_at?->toISOString(),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $filters = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:254'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
        ]);
        $query = User::query()->where('role', 'user')->whereNull('account_deleted_at');
        $total = (clone $query)->count();
        $search = trim($filters['search'] ?? '');
        if ($search !== '') {
            // Bound parameters and escaped LIKE metacharacters preserve literal search.
            $pattern = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $search).'%';
            $query->where(function ($builder) use ($pattern): void {
                $builder->whereRaw("name LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("email LIKE ? ESCAPE '!'", [$pattern]);
            });
        }
        $page = $query->select(['id', 'name', 'email', 'created_at'])
            ->orderByDesc('created_at')->orderByDesc('id')->paginate(12);

        return response()->json([
            'data' => $page->getCollection()->map(fn (User $user): array => $this->identity($user))->values(),
            'summary' => ['total_users' => $total],
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'per_page' => $page->perPage(),
            ],
        ]);
    }

    public function show(Request $request, string $user): JsonResponse
    {
        $this->authorizeAdmin($request);

        return response()->json(['data' => $this->identity($this->account($user))]);
    }

    public function update(Request $request, string $user): JsonResponse
    {
        $this->authorizeAdmin($request);
        $target = $this->account($user);
        $allowed = ['name', 'email'];
        $unknown = array_diff(array_keys($request->all()), $allowed);
        if ($unknown !== []) {
            $errors = [];
            foreach ($unknown as $field) {
                $errors[$field] = ['Kolom ini tidak boleh diubah oleh Admin.'];
            }
            throw ValidationException::withMessages($errors);
        }
        if (! $request->exists('name') && ! $request->exists('email')) {
            throw ValidationException::withMessages(['name' => ['Nama atau alamat email wajib diisi.']]);
        }
        $normalized = [];
        foreach ($allowed as $field) {
            if ($request->exists($field)) {
                $value = $request->input($field);
                $normalized[$field] = is_string($value)
                    ? ($field === 'email' ? Str::lower(trim($value)) : trim($value))
                    : $value;
            }
        }
        $request->merge($normalized);
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:254', Rule::unique('users', 'email')->ignore($target->getKey())],
        ], [
            'name.required' => 'Nama wajib diisi.',
            'name.string' => 'Nama harus berupa teks.',
            'name.max' => 'Nama maksimal 120 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.string' => 'Alamat email harus berupa teks.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.max' => 'Alamat email maksimal 254 karakter.',
            'email.unique' => 'Alamat email sudah digunakan.',
        ]);
        try {
            // Recheck the target under row lock; an in-flight edit cannot restore a deleted identity.
            \Illuminate\Support\Facades\DB::transaction(function () use ($target, $data): void {
                $current = User::query()->whereNull('account_deleted_at')->lockForUpdate()->findOrFail($target->id);
                $current->fill($data)->save();
            });
        } catch (UniqueConstraintViolationException $exception) {
            throw ValidationException::withMessages(['email' => ['Alamat email sudah digunakan.']]);
        }

        return response()->json([
            'message' => 'Informasi akun berhasil diperbarui.',
            'data' => $this->identity($target->refresh()),
        ]);
    }
}
