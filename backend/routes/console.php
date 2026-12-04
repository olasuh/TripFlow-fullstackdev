<?php

use Illuminate\Support\Facades\Artisan;

Artisan::command('tripflow:status', function (): void {
    $this->info('TripFlow Step 06 infrastructure scaffold. Business modules not installed.');
})->purpose('Display TripFlow scaffold status');
