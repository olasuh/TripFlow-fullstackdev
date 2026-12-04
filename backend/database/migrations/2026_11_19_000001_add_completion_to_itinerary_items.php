<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('itinerary_items', function (Blueprint $table): void {
            // Existing activities are unfinished until a participant marks them complete.
            $table->boolean('is_completed')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('itinerary_items', function (Blueprint $table): void {
            $table->dropColumn('is_completed');
        });
    }
};
