<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('itinerary_items', function (Blueprint $table): void {
            // Existing activities remain valid and are classified as Other.
            $table->string('category', 32)->default('other')->after('title');
        });
    }

    public function down(): void
    {
        Schema::table('itinerary_items', function (Blueprint $table): void {
            $table->dropColumn('category');
        });
    }
};
