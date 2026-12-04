<?php

namespace App\Http\Controllers\Trips;

use App\Http\Controllers\Controller;
use App\Models\Trip;
use App\Models\TripChatMessage;
use App\Models\TripMember;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class TripChatController extends Controller
{
    private function member(Request $request, Trip $trip): TripMember
    {
        abort_unless($request->user()?->role === 'user', 403);
        abort_unless($trip->trip_type === 'group', 404);
        return $trip->memberships()->where('user_id', $request->user()->getKey())->firstOrFail();
    }

    private function messages(Trip $trip)
    {
        return TripChatMessage::query()->where('trip_id', $trip->id);
    }

    private function unread(Trip $trip, TripMember $member): int
    {
        return $this->messages($trip)->where('id', '>', $member->last_chat_read_id ?? 0)
            ->where('sender_user_id', '!=', $member->user_id)->count();
    }

    private function dto(TripChatMessage $message, int $viewer): array
    {
        return [
            'id' => (int) $message->id,
            'sender_name' => $message->sender->name,
            'is_mine' => (int) $message->sender_user_id === $viewer,
            'body' => $message->body,
            'sent_at' => CarbonImmutable::parse($message->sent_at, 'UTC')->toIso8601String(),
        ];
    }

    private function privateJson(array $data, int $status = 200): JsonResponse
    {
        return response()->json(['data' => $data], $status)->header('Cache-Control', 'private, no-store');
    }

    // One private inbox for the viewer's visible group trips. No message bodies in summaries.
    public function groups(Request $request): JsonResponse
    {
        abort_unless($request->user()?->role === 'user', 403);
        $request->validate(['page' => ['sometimes', 'integer', 'min:1']]);
        $viewer = (int) $request->user()->getKey();
        $unread = DB::table('trip_chat_messages as m')
            ->join('trip_members as membership', 'membership.trip_id', '=', 'm.trip_id')
            ->join('trips as t', 't.id', '=', 'm.trip_id')
            ->where('membership.user_id', $viewer)->whereNull('membership.hidden_at')
            ->whereNull('t.deleted_at')->where('t.trip_type', 'group')
            ->where('m.sender_user_id', '!=', $viewer)
            ->whereRaw('m.id > COALESCE(membership.last_chat_read_id, 0)');
        $totalUnread = (clone $unread)->count();
        $groups = Trip::query()->where('trip_type', 'group')->notHiddenFor($viewer)
            ->whereHas('memberships', fn ($query) => $query->where('user_id', $viewer))
            ->select('trips.id', 'trips.title', 'trips.status')->withCount('memberships')
            ->addSelect([
                'unread_count' => (clone $unread)->selectRaw('COUNT(*)')->whereColumn('m.trip_id', 'trips.id'),
                'last_message_id' => DB::table('trip_chat_messages')->selectRaw('MAX(id)')->whereColumn('trip_id', 'trips.id'),
            ])
            ->orderByDesc('last_message_id')->orderByDesc('trips.id')->simplePaginate(30);
        return $this->privateJson([
            'groups' => $groups->getCollection()->map(fn (Trip $trip) => [
                'id' => (int) $trip->id, 'title' => $trip->title, 'status' => $trip->status,
                'member_count' => (int) $trip->memberships_count,
                'unread_count' => (int) $trip->unread_count,
            ])->values()->all(),
            'unread_count' => (int) $totalUnread,
            'page' => $groups->currentPage(), 'has_more' => $groups->hasMorePages(),
        ]);
    }

    public function status(Request $request, Trip $trip): JsonResponse
    {
        $member = $this->member($request, $trip);
        return $this->privateJson(['unread_count' => $this->unread($trip, $member), 'can_send' => $trip->status === 'active']);
    }

    public function index(Request $request, Trip $trip): JsonResponse
    {
        $member = $this->member($request, $trip);
        $params = $request->validate([
            'before' => ['sometimes', 'integer', 'min:1', 'prohibits:after'],
            'after' => ['sometimes', 'integer', 'min:0', 'prohibits:before'],
        ]);
        $query = $this->messages($trip)->with('sender:id,name');
        $forward = array_key_exists('after', $params);
        if ($forward) {
            $query->where('id', '>', $params['after'])->orderBy('id');
        } else {
            if (isset($params['before'])) $query->where('id', '<', $params['before']);
            $query->orderByDesc('id');
        }
        $rows = $query->limit(51)->get();
        $extra = $rows->count() > 50;
        $page = $rows->take(50);
        if (!$forward) $page = $page->reverse();
        return $this->privateJson([
            'messages' => $page->map(fn ($message) => $this->dto($message, (int) $member->user_id))->values()->all(),
            'has_older' => !$forward && $extra,
            'has_more' => $forward && $extra,
            'unread_count' => $this->unread($trip, $member),
            'can_send' => $trip->status === 'active',
        ]);
    }

    public function store(Request $request, Trip $trip): JsonResponse
    {
        $this->member($request, $trip);
        $params = $request->validate(['body' => ['required', 'string', 'max:2000'], 'client_id' => ['required', 'uuid']]);
        return DB::transaction(function () use ($request, $trip, $params): JsonResponse {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $member = $this->member($request, $locked);
            $existing = $this->messages($locked)->where('sender_user_id', $member->user_id)->where('client_id', $params['client_id'])->first();
            if ($existing) {
                abort_unless($existing->body === trim($params['body']), 409, 'ID pesan sudah digunakan.');
                return $this->privateJson($this->dto($existing->load('sender:id,name'), (int) $member->user_id));
            }
            abort_unless($locked->status === 'active', 409, 'Perjalanan berakhir. Chat hanya dapat dibaca.');
            $body = trim($params['body']);
            if ($body === '') throw ValidationException::withMessages(['body' => 'Pesan tidak boleh kosong.']);
            $message = TripChatMessage::create([
                'trip_id' => $locked->id, 'sender_user_id' => $member->user_id, 'client_id' => $params['client_id'],
                'body' => $body, 'sent_at' => now('UTC')->format('Y-m-d H:i:s'),
            ]);
            return $this->privateJson($this->dto($message->load('sender:id,name'), (int) $member->user_id), 201);
        }, 3);
    }

    public function read(Request $request, Trip $trip): JsonResponse
    {
        $this->member($request, $trip);
        $params = $request->validate(['message_id' => ['required', 'integer', 'min:1']]);
        return DB::transaction(function () use ($request, $trip, $params): JsonResponse {
            $locked = Trip::query()->whereKey($trip->id)->lockForUpdate()->firstOrFail();
            $member = $this->member($request, $locked);
            abort_unless($this->messages($locked)->whereKey($params['message_id'])->exists(), 404);
            // Monotonic even if two tabs acknowledge messages out of order.
            if ((int) $params['message_id'] > (int) $member->last_chat_read_id) {
                $member->forceFill(['last_chat_read_id' => $params['message_id']])->save();
            }
            return $this->privateJson(['unread_count' => $this->unread($locked, $member)]);
        }, 3);
    }
}
