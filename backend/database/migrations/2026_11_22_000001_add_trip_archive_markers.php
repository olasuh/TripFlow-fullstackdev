<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('trips', function (Blueprint $table): void {
            $table->softDeletes();
        });
        Schema::table('trip_members', function (Blueprint $table): void {
            $table->timestamp('hidden_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('trip_members', fn (Blueprint $table) => $table->dropColumn('hidden_at'));
        Schema::table('trips', fn (Blueprint $table) => $table->dropSoftDeletes());
    }
};
