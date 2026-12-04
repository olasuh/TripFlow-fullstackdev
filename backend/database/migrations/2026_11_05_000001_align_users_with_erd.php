<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Additive migration: keep Step 06's original users migration unchanged.
        Schema::table('users', function (Blueprint $table): void {
            $table->string('name', 120)->change();
            $table->string('email', 254)->change();
            $table->string('role', 16)->default('user');
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `users` ADD CONSTRAINT `ck_users_role` CHECK (`role` IN ('user','admin'))");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE `users` DROP CHECK `ck_users_role`');
        }
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('role');
            $table->string('name', 255)->change();
            $table->string('email', 255)->change();
        });
    }
};
