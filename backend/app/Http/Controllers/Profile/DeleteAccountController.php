<?php

namespace App\Http\Controllers\Profile;

use App\Http\Controllers\Controller;
use App\Models\Bill;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class DeleteAccountController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()?->role === 'user', 403);
        $data = $request->validate([
            'password' => ['required', 'string', 'max:1024'],
            'confirm' => ['required', 'accepted'],
            'id' => ['prohibited'], 'user_id' => ['prohibited'], 'role' => ['prohibited'],
        ], [
            'password.required' => 'Kata sandi wajib diisi.',
            'password.string' => 'Kata sandi tidak valid.',
            'password.max' => 'Kata sandi tidak valid.',
            'confirm.required' => 'Konfirmasi penghapusan akun wajib diisi.',
            'confirm.accepted' => 'Konfirmasi penghapusan akun wajib diisi.',
        ]);
        $id = $request->user()->id;
        DB::transaction(function () use ($id, $data): void {
            $user = User::query()->lockForUpdate()->findOrFail($id);
            abort_unless($user->account_deleted_at === null && $user->role === 'user', 403);
            if (!Hash::check($data['password'], $user->password)) {
                throw ValidationException::withMessages(['password' => ['Kata sandi saat ini salah.']]);
            }
            // Calendar completed is NOT lifecycle ended. Hidden membership still counts.
            $groups = DB::table('trips')->where('trip_type', 'group')->where(function ($q) use ($id) {
                $q->where('owner_user_id', $id)->orWhereIn('id', DB::table('trip_members')->where('user_id', $id)->select('trip_id'));
            })->orderBy('id')->lockForUpdate()->get(['id', 'status']);
            abort_if($groups->contains(fn ($trip) => $trip->status !== 'ended'), 409, 'Akhiri seluruh perjalanan kelompok terlebih dahulu atau tunggu pemilik mengakhirinya.');
            $unsettled = Bill::query()->where(function ($q) use ($id) {
                $q->where('debtor_user_id', $id)->orWhereHas('sharedExpense', fn ($expense) => $expense->where('paid_by_user_id', $id));
            })->whereDoesntHave('latestSubmission', fn ($payment) => $payment->where('status', 'confirmed'))->exists();
            abort_if($unsettled, 409, 'Selesaikan seluruh tagihan dan konfirmasi pembayaran yang melibatkan akunmu terlebih dahulu.');
            $personal = DB::table('trips')->where('trip_type', 'personal')->where('owner_user_id', $id)->orderBy('id')->lockForUpdate()->pluck('id');
            // Do not silently erase unexpected shared history.
            abort_if(DB::table('trip_members')->whereIn('trip_id', $personal)->where('user_id', '<>', $id)->exists()
                || DB::table('shared_expenses')->whereIn('trip_id', $personal)->exists()
                || DB::table('trip_chat_messages')->whereIn('trip_id', $personal)->exists(), 409, 'Data perjalanan pribadi tidak konsisten. Akun belum dihapus.');
            DB::table('personal_expenses')->where('user_id', $id)->delete();
            DB::table('personal_budgets')->where('user_id', $id)->delete();
            DB::table('itinerary_items')->whereIn('trip_id', $personal)->delete();
            DB::table('trip_members')->whereIn('trip_id', $personal)->delete();
            DB::table('trips')->whereIn('id', $personal)->delete();
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            if (Schema::hasTable('personal_access_tokens')) $user->tokens()->delete();
            $user->forceFill([
                'name' => 'Pengguna dihapus',
                'email' => 'deleted+'.Str::uuid().'@account.invalid',
                'password' => Str::random(64),
                'remember_token' => null, 'email_verified_at' => null,
                'account_deleted_at' => now('UTC'),
            ])->save();
        }, 3);
        // The API is first-party session based. Don't try to access a nonexistent
        // session in stateless test requests; the fresh marker denies old sessions.
        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }
        return response()->json(['message' => 'Akun berhasil dihapus.']);
    }
}
