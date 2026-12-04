<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Models\Bill;
use App\Models\PaymentProof;
use App\Models\PaymentSubmission;
use App\Models\SharedExpense;
use App\Models\Trip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/** Step 18 / UC-13. Payment attempts remain private, including rejected attempts. */
final class PaymentController extends Controller
{
    private const MAX_BYTES = 5242880; // Exactly 5 MiB, also validated in KiB below.
    private const METHODS = ['bank_transfer', 'e_wallet', 'cash', 'other'];

    private function memberId(Request $request, Trip $trip): int
    {
        $actor = $request->user();
        abort_unless($actor?->role === 'user', 403);
        abort_unless($trip->trip_type === 'group', 404);
        abort_unless($trip->memberships()->where('user_id', $actor->getKey())->exists(), 404);
        return (int) $actor->getKey();
    }

    private function status(?PaymentSubmission $last): string
    {
        return $last?->status ?? 'unpaid';
    }

    /** Only the authenticated debtor sees their bill list; no other member's payment metadata. */
    public function index(Request $request, Trip $trip): JsonResponse
    {
        $actorId = $this->memberId($request, $trip);
        $page = Bill::query()
            ->where('debtor_user_id', $actorId)
            ->whereHas('sharedExpense', fn ($query) => $query->where('trip_id', $trip->id))
            ->with(['sharedExpense:id,trip_id,paid_by_user_id,description,expense_date',
                'sharedExpense.payer:id,name', 'latestSubmission:id,bill_id,attempt_no,status,rejection_reason'])
            ->orderByDesc('id')->paginate(20);
        return response()->json(['data' => [
            'bills' => $page->getCollection()->map(function (Bill $bill): array {
                $last = $bill->latestSubmission;
                return [
                    'id' => (int) $bill->id,
                    'description' => $bill->sharedExpense->description,
                    'expense_date' => $bill->sharedExpense->expense_date?->format('Y-m-d'),
                    'amount_idr' => (string) $bill->amount_idr,
                    'debtor_user_id' => (int) $bill->debtor_user_id,
                    'creditor_user_id' => (int) $bill->sharedExpense->paid_by_user_id,
                    'creditor_name' => $bill->sharedExpense->payer->name,
                    'status' => $this->status($last),
                    'rejection_reason' => $last?->status === 'rejected' ? $last->rejection_reason : null,
                    'can_submit' => in_array($this->status($last), ['unpaid', 'rejected'], true),
                    'last_attempt_no' => $last?->attempt_no,
                    'last_submission_id' => $last ? (int) $last->id : null,
                ];
            })->values()->all(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** Create one FULL-AMOUNT submission with one required proof on private local storage. */
    public function store(Request $request, Trip $trip, Bill $bill): JsonResponse
    {
        $actorId = $this->memberId($request, $trip);
        // Hide other people's bills and bills belonging to any other trip.
        $expense = $bill->sharedExpense;
        abort_unless($expense && (int) $expense->trip_id === (int) $trip->id
            && (int) $bill->debtor_user_id === $actorId, 404);

        $data = $request->validate([
            'amount_idr' => ['required', 'string', 'regex:/^[1-9][0-9]*$/D', 'max:19'],
            'payment_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Jakarta')->toDateString()],
            'payment_method' => ['required', Rule::in(self::METHODS)],
            'reference_number' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:2000', 'required_if:payment_method,other'],
            'proof' => ['required', 'file', 'mimetypes:image/jpeg,image/png,application/pdf', 'max:5120'],
            'bill_id' => ['prohibited'],
            'debtor_user_id' => ['prohibited'],
            'creditor_user_id' => ['prohibited'],
            'submitted_by_user_id' => ['prohibited'],
            'status' => ['prohibited'],
        ]);
        $file = $request->file('proof');
        $size = $file?->getSize();
        $mime = $file?->getMimeType(); // Server-side finfo, not client extension or header.
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'application/pdf' => 'pdf'];
        if (! is_int($size) || $size < 1 || $size > self::MAX_BYTES || ! isset($extensions[$mime])) {
            throw ValidationException::withMessages(['proof' => 'Bukti harus JPG, PNG, atau PDF valid maksimal 5 MiB.']);
        }
        // Basic content sanity check prevents renamed/text-only or corrupt images.
        if ($mime === 'image/jpeg' || $mime === 'image/png') {
            $meta = @getimagesize($file->getRealPath());
            if (! $meta || ($meta['mime'] ?? '') !== $mime) {
                throw ValidationException::withMessages(['proof' => 'Gambar bukti pembayaran tidak valid.']);
            }
        } else {
            $stream = @fopen($file->getRealPath(), 'rb');
            $header = $stream ? fread($stream, 5) : false;
            if ($stream) fclose($stream);
            if ($header !== '%PDF-') {
                throw ValidationException::withMessages(['proof' => 'Dokumen PDF bukti pembayaran tidak valid.']);
            }
        }

        $storedPath = null;
        try {
            $submission = DB::transaction(function () use ($trip, $expense, $bill, $actorId, $data, $file, $mime, $size, $extensions, &$storedPath): PaymentSubmission {
                // Lock order MUST match SharedExpenseService::lockForMutation:
                // trip -> shared_expense -> bill; prevents edit/delete/submit races.
                $lockedTrip = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
                abort_unless($lockedTrip->trip_type === 'group'
                    && $lockedTrip->memberships()->where('user_id', $actorId)->exists(), 404);
                $lockedExpense = SharedExpense::query()->where('trip_id', $trip->id)
                    ->whereKey($expense->id)->lockForUpdate()->firstOrFail();
                $lockedBill = Bill::query()->where('shared_expense_id', $lockedExpense->id)
                    ->whereKey($bill->id)->lockForUpdate()->firstOrFail();
                abort_unless((int) $lockedBill->debtor_user_id === $actorId
                    && (int) $lockedExpense->paid_by_user_id !== $actorId
                    && $lockedTrip->memberships()->where('user_id', $lockedExpense->paid_by_user_id)->exists(), 404);
                if ((string) $lockedBill->amount_idr !== $data['amount_idr']) {
                    throw ValidationException::withMessages(['amount_idr' => 'Nominal harus sama dengan total tagihan yang belum dibayar.']);
                }
                $last = PaymentSubmission::query()->where('bill_id', $lockedBill->id)
                    ->orderByDesc('attempt_no')->first();
                if ($last && $last->status !== 'rejected') {
                    abort(409, $last->status === 'pending_confirmation'
                        ? 'Pembayaran sedang menunggu konfirmasi penerima.'
                        : 'Tagihan sudah lunas.');
                }
                $attempt = ($last?->attempt_no ?? 0) + 1;
                $submission = PaymentSubmission::query()->create([
                    'bill_id' => $lockedBill->id,
                    'attempt_no' => $attempt,
                    'submitted_by_user_id' => $actorId,
                    'status' => 'pending_confirmation',
                    'amount_idr' => $data['amount_idr'],
                    'payment_date' => $data['payment_date'],
                    'payment_method' => $data['payment_method'],
                    'reference_number' => $data['reference_number'] ?? null,
                    'note' => $data['note'] ?? null,
                    'submitted_at' => now('UTC'),
                ]);
                // Local disk is rooted at storage/app/private; NEVER use 'public'.
                $storedPath = Storage::disk('local')->putFileAs(
                    'payment-proofs/'.$trip->id.'/'.$lockedBill->id,
                    $file,
                    (string) Str::uuid().'.'.$extensions[$mime]
                );
                if (! is_string($storedPath) || $storedPath === '') {
                    throw new \RuntimeException('Private payment proof storage failed.');
                }
                $filename = substr(basename(str_replace('\\', '/', $file->getClientOriginalName())), 0, 240);
                PaymentProof::query()->create([
                    'payment_submission_id' => $submission->id,
                    'disk' => 'local',
                    'private_path' => $storedPath,
                    'original_name' => $filename,
                    'mime_type' => $mime,
                    'size_bytes' => $size,
                    'sha256' => hash_file('sha256', $file->getRealPath()),
                    'stored_at' => now('UTC'),
                ]);
                return $submission;
            });
        } catch (Throwable $exception) {
            // Database rollback cannot roll back the filesystem; remove orphan proof.
            if (is_string($storedPath) && $storedPath !== '') {
                Storage::disk('local')->delete($storedPath);
            }
            throw $exception;
        }
        return response()->json(['data' => [
            'id' => (int) $submission->id,
            'bill_id' => (int) $submission->bill_id,
            'attempt_no' => (int) $submission->attempt_no,
            'amount_idr' => (string) $submission->amount_idr,
            'status' => 'pending_confirmation',
            'message' => 'Pembayaran dicatat dan menunggu konfirmasi penerima.',
        ]], 201)->header('Cache-Control', 'private, no-store');
    }

    /** This is the ONLY permitted read path for proof bytes; never expose a storage URL. */
    public function proof(Request $request, Trip $trip, PaymentSubmission $submission): StreamedResponse
    {
        $actorId = $this->memberId($request, $trip);
        $bill = $submission->bill;
        $expense = $bill?->sharedExpense;
        abort_unless($expense && (int) $expense->trip_id === (int) $trip->id, 404);
        abort_unless($actorId === (int) $bill->debtor_user_id
            || $actorId === (int) $expense->paid_by_user_id, 404);
        $proof = $submission->proof;
        abort_unless($proof && $proof->disk === 'local'
            && str_starts_with($proof->private_path, 'payment-proofs/'.$trip->id.'/'.$bill->id.'/'), 404);
        abort_unless(Storage::disk('local')->exists($proof->private_path), 404);
        $extension = match ($proof->mime_type) {
            'image/jpeg' => 'jpg', 'image/png' => 'png', 'application/pdf' => 'pdf',
            default => null,
        };
        abort_unless($extension !== null, 404);
        return Storage::disk('local')->download($proof->private_path, 'bukti-pembayaran.'.$extension, [
            'Content-Type' => $proof->mime_type,
            'Cache-Control' => 'private, no-store, max-age=0',
            'Pragma' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => 'sandbox',
        ]);
    }
}
