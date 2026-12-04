<?php

namespace App\Providers;

use App\Models\Trip;
use App\Models\PaymentSubmission;
use App\Policies\TripPolicy;
use App\Policies\PaymentSubmissionPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        Gate::policy(Trip::class, TripPolicy::class);
        Gate::policy(PaymentSubmission::class, PaymentSubmissionPolicy::class);
    }
}
