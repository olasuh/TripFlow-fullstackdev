<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('personal_expenses', function (Blueprint $table): void {
            $table->foreignId('itinerary_item_id')->nullable()->after('user_id');
            $table->index('itinerary_item_id', 'idx_personal_expense_item');
            $table->foreign('itinerary_item_id', 'fk_personal_expense_itinerary')
                ->references('id')->on('itinerary_items')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('personal_expenses', function (Blueprint $table): void {
            $table->dropForeign('fk_personal_expense_itinerary');
            $table->dropIndex('idx_personal_expense_item');
            $table->dropColumn('itinerary_item_id');
        });
    }
};
