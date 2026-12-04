<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // The approved schema requires enforced MySQL CHECK constraints.
        if (DB::getDriverName() !== 'mysql') {
            throw new \RuntimeException('Schema biaya tambahan memerlukan MySQL.');
        }

        Schema::create('expense_charges', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shared_expense_id')->constrained('shared_expenses')->restrictOnDelete();
            $table->string('charge_type', 16);
            $table->bigInteger('amount_idr');
            $table->timestamps();
            $table->unique(['shared_expense_id', 'charge_type'], 'uq_expense_charge_type');
        });
        DB::statement("ALTER TABLE `expense_charges` ADD CONSTRAINT `ck_expense_charge_type` CHECK (CAST(`charge_type` AS BINARY) IN ('tax','service','admin','rounding'))");
        DB::statement("ALTER TABLE `expense_charges` ADD CONSTRAINT `ck_expense_charge_amount` CHECK ((`charge_type` = 'rounding' AND `amount_idr` BETWEEN -1000 AND 1000) OR (`charge_type` <> 'rounding' AND `amount_idr` >= 0))");

        Schema::create('expense_charge_shares', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('expense_charge_id')->constrained('expense_charges')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->bigInteger('amount_idr');
            $table->timestamps();
            $table->unique(['expense_charge_id', 'user_id'], 'uq_expense_charge_share');
            $table->index('user_id');
        });
        // A positive fee share may exceed 1000. Only a rounding share may be
        // negative; that cross-table rule, membership and exact sums are enforced
        // by the authoritative service in Step 17A.4, not by this CHECK alone.
        DB::statement('ALTER TABLE `expense_charge_shares` ADD CONSTRAINT `ck_charge_share_min` CHECK (`amount_idr` >= -1000)');
    }

    public function down(): void
    {
        // Do not silently discard reviewed financial data on rollback.
        foreach (['expense_charge_shares', 'expense_charges'] as $name) {
            if (Schema::hasTable($name) && DB::table($name)->exists()) {
                throw new \RuntimeException('Rollback biaya tambahan ditolak: tabel masih berisi data.');
            }
        }
        Schema::dropIfExists('expense_charge_shares');
        Schema::dropIfExists('expense_charges');
    }
};
