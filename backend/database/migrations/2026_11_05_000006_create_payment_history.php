<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('payment_submissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('bill_id')->constrained('bills')->restrictOnDelete();
            $table->unsignedInteger('attempt_no');
            $table->foreignId('submitted_by_user_id')->constrained('users')->restrictOnDelete();
            $table->string('status', 24)->default('pending_confirmation');
            $table->bigInteger('amount_idr');
            $table->date('payment_date'); // WIB calendar date
            $table->string('payment_method', 50);
            $table->string('reference_number', 120)->nullable();
            $table->text('note')->nullable();
            $table->dateTime('submitted_at'); // UTC
            $table->dateTime('reviewed_at')->nullable(); // UTC
            $table->foreignId('reviewed_by_user_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->text('rejection_reason')->nullable();
            $table->timestamps();
            $table->unique(['bill_id', 'attempt_no'], 'uq_submission_bill_attempt');
            $table->index(['status', 'submitted_at'], 'idx_submission_status_time');
        });

        Schema::create('payment_proofs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('payment_submission_id')->unique('uq_proof_submission')
                ->constrained('payment_submissions')->restrictOnDelete();
            $table->string('disk', 50);
            $table->string('private_path', 500)->unique('uq_proof_private_path');
            $table->string('original_name')->nullable();
            $table->string('mime_type', 64);
            $table->unsignedBigInteger('size_bytes');
            $table->char('sha256', 64)->nullable();
            $table->dateTime('stored_at'); // UTC
            $table->timestamps();
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `payment_submissions` ADD CONSTRAINT `ck_payment_status` CHECK (`status` IN ('pending_confirmation','confirmed','rejected'))");
            DB::statement('ALTER TABLE `payment_submissions` ADD CONSTRAINT `ck_payment_attempt_pos` CHECK (`attempt_no` > 0)');
            DB::statement('ALTER TABLE `payment_submissions` ADD CONSTRAINT `ck_payment_amount_pos` CHECK (`amount_idr` > 0)');
            DB::statement('ALTER TABLE `payment_submissions` ADD CONSTRAINT `ck_payment_method_present` CHECK (CHAR_LENGTH(TRIM(`payment_method`)) > 0)');
            DB::statement("ALTER TABLE `payment_submissions` ADD CONSTRAINT `ck_payment_review` CHECK ((`status`='pending_confirmation' AND `reviewed_at` IS NULL AND `reviewed_by_user_id` IS NULL AND `rejection_reason` IS NULL) OR (`status`='confirmed' AND `reviewed_at` IS NOT NULL AND `reviewed_by_user_id` IS NOT NULL AND `rejection_reason` IS NULL) OR (`status`='rejected' AND `reviewed_at` IS NOT NULL AND `reviewed_by_user_id` IS NOT NULL AND `rejection_reason` IS NOT NULL AND CHAR_LENGTH(TRIM(`rejection_reason`)) > 0))");
            DB::statement('ALTER TABLE `payment_proofs` ADD CONSTRAINT `ck_proof_size_pos` CHECK (`size_bytes` > 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_proofs');
        Schema::dropIfExists('payment_submissions');
    }
};
