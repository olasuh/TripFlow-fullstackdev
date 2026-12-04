<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('trip_members', function (Blueprint $table): void {
            $table->unsignedBigInteger('last_chat_read_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('trip_members', fn (Blueprint $table) => $table->dropColumn('last_chat_read_id'));
    }
};
