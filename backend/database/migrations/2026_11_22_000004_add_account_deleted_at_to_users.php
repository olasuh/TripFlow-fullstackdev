<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->timestamp('account_deleted_at')->nullable()->index());
    }

    public function down(): void
    {
        if (DB::table('users')->whereNotNull('account_deleted_at')->exists()) {
            throw new RuntimeException('Cannot remove account deletion marker after accounts have been deleted.');
        }
        Schema::table('users', function (Blueprint $table): void {
            $table->dropIndex(['account_deleted_at']);
            $table->dropColumn('account_deleted_at');
        });
    }
};
