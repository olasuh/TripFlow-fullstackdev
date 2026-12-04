<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

final class EnsureAccountActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $id = $request->user()?->getAuthIdentifier();
        abort_if($id === null, 401);
        // Serialize mutations from the same account, without an outer transaction
        // around upload or OCR operations. MySQL is the approved DB engine.
        $name = 'tf-account:'.substr(hash('sha256', DB::connection()->getDatabaseName().':'.$id), 0, 48);
        $write = !in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true);
        if ($write) {
            abort_unless((int) DB::selectOne('SELECT GET_LOCK(?, 10) AS acquired', [$name])->acquired === 1, 409, 'Akun sedang memproses permintaan lain. Coba lagi.');
        }
        try {
            abort_unless(DB::table('users')->where('id', $id)->whereNull('account_deleted_at')->exists(), 401);
            return $next($request);
        } finally {
            if ($write) DB::selectOne('SELECT RELEASE_LOCK(?) AS released', [$name]);
        }
    }
}
