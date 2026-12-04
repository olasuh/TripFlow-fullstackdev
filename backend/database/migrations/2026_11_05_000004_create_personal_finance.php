<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('personal_budgets', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->bigInteger('amount_idr')->default(0); // signed, 0 allowed
            $table->timestamps();
            $table->unique(['trip_id', 'user_id'], 'uq_personal_budget_user_trip');
            $table->index(['user_id', 'trip_id']);
            $table->foreign(['trip_id', 'user_id'], 'fk_personal_budget_member')
                ->references(['trip_id', 'user_id'])->on('trip_members')->restrictOnDelete();
        });

        Schema::create('personal_expenses', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->string('description');
            $table->string('category', 60)->nullable();
            $table->date('expense_date'); // WIB calendar date
            $table->bigInteger('amount_idr'); // signed, >0
            $table->timestamps();
            $table->index(['trip_id', 'user_id', 'expense_date'], 'idx_personal_expense_lookup');
            $table->foreign(['trip_id', 'user_id'], 'fk_personal_expense_member')
                ->references(['trip_id', 'user_id'])->on('trip_members')->restrictOnDelete();
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE `personal_budgets` ADD CONSTRAINT `ck_budget_nonneg` CHECK (`amount_idr` >= 0)');
            DB::statement('ALTER TABLE `personal_expenses` ADD CONSTRAINT `ck_personal_expense_pos` CHECK (`amount_idr` > 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('personal_expenses');
        Schema::dropIfExists('personal_budgets');
    }
};
