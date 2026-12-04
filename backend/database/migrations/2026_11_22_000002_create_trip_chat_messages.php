<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('trip_chat_messages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('trip_id')->constrained('trips')->restrictOnDelete();
            $table->foreignId('sender_user_id')->constrained('users')->restrictOnDelete();
            $table->uuid('client_id');
            $table->text('body');
            $table->dateTime('sent_at'); // UTC; displayed in WIB.
            $table->index(['trip_id', 'id']);
            $table->unique(['trip_id', 'sender_user_id', 'client_id'], 'uq_chat_client_message');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_chat_messages');
    }
};
