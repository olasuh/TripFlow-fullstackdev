<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('shared_expenses', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('created_by_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('paid_by_user_id')->constrained('users')->restrictOnDelete();
            $table->string('description');
            $table->string('category', 60)->nullable();
            $table->date('expense_date');
            $table->bigInteger('total_amount_idr');
            $table->string('split_method', 16);
            $table->timestamps();
            $table->index(['trip_id', 'expense_date'], 'idx_shared_trip_date');
            $table->index('paid_by_user_id');
            $table->foreign(['trip_id', 'created_by_user_id'], 'fk_shared_creator_member')
                ->references(['trip_id', 'user_id'])->on('trip_members')->restrictOnDelete();
            $table->foreign(['trip_id', 'paid_by_user_id'], 'fk_shared_payer_member')
                ->references(['trip_id', 'user_id'])->on('trip_members')->restrictOnDelete();
        });

        Schema::create('expense_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shared_expense_id')->constrained('shared_expenses')->restrictOnDelete();
            $table->string('name', 160);
            $table->bigInteger('unit_price_idr');
            $table->unsignedInteger('quantity');
            $table->timestamps();
        });

        Schema::create('expense_item_shares', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('expense_item_id')->constrained('expense_items')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->bigInteger('amount_idr');
            $table->timestamps();
            $table->unique(['expense_item_id', 'user_id'], 'uq_expense_item_share');
            $table->index('user_id');
        });

        Schema::create('bill_allocations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shared_expense_id')->constrained('shared_expenses')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->bigInteger('share_amount_idr');
            $table->timestamps();
            $table->unique(['shared_expense_id', 'user_id'], 'uq_bill_allocation_user');
            $table->index('user_id');
        });

        Schema::create('bills', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shared_expense_id')->constrained('shared_expenses')->restrictOnDelete();
            $table->foreignId('debtor_user_id')->constrained('users')->restrictOnDelete();
            $table->bigInteger('amount_idr');
            $table->timestamps();
            $table->unique(['shared_expense_id', 'debtor_user_id'], 'uq_bill_debtor');
            $table->index('debtor_user_id');
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE `shared_expenses` ADD CONSTRAINT `ck_shared_total_pos` CHECK (`total_amount_idr` > 0)');
            DB::statement("ALTER TABLE `shared_expenses` ADD CONSTRAINT `ck_shared_method` CHECK (`split_method` IN ('equal','item','custom'))");
            DB::statement('ALTER TABLE `expense_items` ADD CONSTRAINT `ck_expense_item_unit_nonneg` CHECK (`unit_price_idr` >= 0)');
            DB::statement('ALTER TABLE `expense_items` ADD CONSTRAINT `ck_expense_item_qty_pos` CHECK (`quantity` > 0)');
            DB::statement('ALTER TABLE `expense_item_shares` ADD CONSTRAINT `ck_item_share_nonneg` CHECK (`amount_idr` >= 0)');
            DB::statement('ALTER TABLE `bill_allocations` ADD CONSTRAINT `ck_bill_alloc_nonneg` CHECK (`share_amount_idr` >= 0)');
            DB::statement('ALTER TABLE `bills` ADD CONSTRAINT `ck_bill_amount_pos` CHECK (`amount_idr` > 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('bills');
        Schema::dropIfExists('bill_allocations');
        Schema::dropIfExists('expense_item_shares');
        Schema::dropIfExists('expense_items');
        Schema::dropIfExists('shared_expenses');
    }
};
