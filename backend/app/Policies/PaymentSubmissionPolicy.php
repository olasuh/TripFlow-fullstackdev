<?php

namespace App\Policies;

use App\Models\PaymentSubmission;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/** Only the actual expense payer (creditor) may review an incoming payment. */
final class PaymentSubmissionPolicy
{
    public function view(User $actor, PaymentSubmission $submission): Response
    {
        $expense = $submission->bill?->sharedExpense;
        $trip = $expense?->trip;
        $allowed = $actor->role === 'user'
            && $trip?->trip_type === 'group'
            && (int) $expense->paid_by_user_id === (int) $actor->getKey()
            && (int) $submission->submitted_by_user_id === (int) $submission->bill->debtor_user_id
            && (int) $submission->submitted_by_user_id !== (int) $actor->getKey()
            && $trip->memberships()->where('user_id', $actor->getKey())->exists();

        return $allowed ? Response::allow() : Response::denyAsNotFound();
    }

    public function review(User $actor, PaymentSubmission $submission): Response
    {
        // Status is checked under the row lock in the controller, not in this Policy.
        return $this->view($actor, $submission);
    }
}
