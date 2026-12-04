<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('shared_expenses', function (Blueprint $table): void {
            // A shared expense is still valid even if its itinerary activity is deleted.
            $table->foreignId('itinerary_item_id')->nullable()->after('trip_id');
            $table->index('itinerary_item_id', 'idx_shared_expense_itinerary');
            $table->foreign('itinerary_item_id', 'fk_shared_expense_itinerary')
                ->references('id')->on('itinerary_items')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('shared_expenses', function (Blueprint $table): void {
            $table->dropForeign('fk_shared_expense_itinerary');
            $table->dropIndex('idx_shared_expense_itinerary');
            $table->dropColumn('itinerary_item_id');
        });
    }
};
