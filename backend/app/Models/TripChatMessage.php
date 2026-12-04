<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

final class TripChatMessage extends Model
{
    public $timestamps = false;
    protected $fillable = ['trip_id', 'sender_user_id', 'client_id', 'body', 'sent_at'];

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_user_id');
    }
}
