<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('itinerary_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('created_by_user_id')->constrained('users')->restrictOnDelete();
            $table->string('title', 160);
            $table->string('location')->nullable();
            $table->date('activity_date'); // WIB calendar date
            $table->time('start_time'); // WIB, same day
            $table->time('end_time')->nullable();
            $table->bigInteger('estimated_cost_idr')->nullable(); // signed BIGINT IDR
            $table->text('notes')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->index(['trip_id', 'activity_date', 'sort_order', 'id'], 'idx_itinerary_day_sort');
            $table->foreign(['trip_id', 'created_by_user_id'], 'fk_itinerary_member')
                ->references(['trip_id', 'user_id'])->on('trip_members')->restrictOnDelete();
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE `itinerary_items` ADD CONSTRAINT `ck_itinerary_estimate` CHECK (`estimated_cost_idr` IS NULL OR `estimated_cost_idr` >= 0)');
            DB::statement('ALTER TABLE `itinerary_items` ADD CONSTRAINT `ck_itinerary_time` CHECK (`end_time` IS NULL OR `end_time` > `start_time`)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('itinerary_items');
    }
};
