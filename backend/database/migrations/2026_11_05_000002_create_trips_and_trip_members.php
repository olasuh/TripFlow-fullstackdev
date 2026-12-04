<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('trips', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('owner_user_id')->constrained('users')->restrictOnDelete();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('destination')->nullable();
            $table->date('start_date');
            $table->date('end_date');
            $table->string('trip_type', 16);
            $table->string('status', 16)->default('active');
            $table->string('invitation_code', 32)->nullable()->unique();
            $table->dateTime('ended_at')->nullable(); // UTC
            $table->timestamps();
            $table->index(['owner_user_id', 'status']);
            $table->index('status');
        });

        Schema::create('trip_members', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->dateTime('joined_at'); // UTC
            $table->timestamps();
            $table->unique(['trip_id', 'user_id'], 'uq_trip_member');
            $table->index(['user_id', 'trip_id']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `trips` ADD CONSTRAINT `ck_trips_type` CHECK (`trip_type` IN ('personal','group'))");
            DB::statement("ALTER TABLE `trips` ADD CONSTRAINT `ck_trips_status` CHECK (`status` IN ('active','ended'))");
            DB::statement('ALTER TABLE `trips` ADD CONSTRAINT `ck_trips_dates` CHECK (`end_date` >= `start_date`)');
            DB::statement("ALTER TABLE `trips` ADD CONSTRAINT `ck_trips_code` CHECK ((`trip_type`='personal' AND `invitation_code` IS NULL) OR (`trip_type`='group' AND `invitation_code` IS NOT NULL AND CHAR_LENGTH(TRIM(`invitation_code`)) > 0))");
            DB::statement("ALTER TABLE `trips` ADD CONSTRAINT `ck_trips_ended` CHECK ((`status`='active' AND `ended_at` IS NULL) OR (`status`='ended' AND `ended_at` IS NOT NULL))");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_members');
        Schema::dropIfExists('trips');
    }
};
