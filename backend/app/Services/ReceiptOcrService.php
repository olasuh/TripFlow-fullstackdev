<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\ValidationException;

final class ReceiptOcrService
{
    public function scan(string $bytes, string $mime): array
    {
        // Local-only service. No redirects, retries, receipt storage or logging.
        try {
            $response = Http::connectTimeout(3)->timeout(60)->withoutRedirecting()
                ->acceptJson()->withBody($bytes, $mime)->post('http://127.0.0.1:8765/scan');
        } catch (ConnectionException $e) {
            if (str_contains($e->getMessage(), 'cURL error 28:')) {
                $this->fail(504, 'OCR_TIMEOUT', 'Waktu scan habis. Coba lagi atau masukkan item manual.');
            }
            $this->fail(503, 'OCR_UNAVAILABLE', 'Layanan scan tidak tersedia atau melewati batas waktu. Coba lagi atau masukkan item manual.');
        }
        if ($response->status() === 422) {
            throw ValidationException::withMessages(['image' => 'Gambar tidak dapat dibaca. Gunakan foto JPG atau PNG yang valid.']);
        }
        if ($response->status() === 429) $this->fail(429, 'OCR_BUSY', 'Layanan scan sedang sibuk. Coba lagi sebentar.');
        if ($response->status() === 504) $this->fail(504, 'OCR_TIMEOUT', 'Waktu scan habis. Coba lagi atau masukkan item manual.');
        if (! $response->ok() || strlen($response->body()) > 2*1024*1024) {
            $this->fail(503, 'OCR_UNAVAILABLE', 'Layanan scan tidak tersedia. Masukkan item manual atau coba lagi.');
        }
        $draft = $response->json('data');
        // Restrict response shape; reject unexpected worker output rather than forward it.
        if (! is_array($draft) || ($draft['requires_review'] ?? null) !== true) $this->invalid();
        foreach (['lines','items','additional_charges','warnings'] as $key) {
            if (! isset($draft[$key]) || ! is_array($draft[$key]) || ! array_is_list($draft[$key]) || count($draft[$key]) > 320) $this->invalid();
        }
        $amount = fn ($v) => is_string($v) && preg_match('/^(0|[1-9][0-9]{0,18})$/D', $v) && (strlen($v) < 19 || strcmp($v, '9223372036854775807') <= 0);
        $text = fn ($v, $max) => is_string($v) && mb_strlen($v) <= $max;
        foreach (['items_subtotal_idr','total_amount_idr'] as $key) {
            if (! array_key_exists($key,$draft) || ($draft[$key] !== null && ! $amount($draft[$key]))) $this->invalid();
        }
        foreach ($draft['items'] as $row) {
            if (! is_array($row) || ! $text($row['name'] ?? null,160) || ! $text($row['raw'] ?? null,500)
                || ! array_key_exists('quantity',$row) || ($row['quantity'] !== null && (! is_string($row['quantity']) || ! preg_match('/^[1-9][0-9]{0,9}$/D',$row['quantity']) || (int)$row['quantity'] > 4294967295))
                || ($row['quantity'] === null && ($row['unit_price_idr'] ?? null) !== null)
                || ! array_key_exists('unit_price_idr',$row) || ($row['unit_price_idr'] !== null && ! $amount($row['unit_price_idr'])) || ! $amount($row['line_total_idr'] ?? null)) $this->invalid();
        }
        $seen = [];
        foreach ($draft['additional_charges'] as $row) {
            $type = $row['type'] ?? null;
            if (! is_array($row) || ! in_array($type,['tax','service','admin','rounding'],true) || in_array($type,$seen,true)
                || ! $amount($row['amount_idr'] ?? null) || ! $text($row['raw_amount'] ?? null,32) || ($type === 'rounding' && (int)$row['amount_idr'] > 1000)) $this->invalid();
            $seen[] = $type;
        }
        foreach ($draft['warnings'] as $warning) if (! $text($warning,800)) $this->invalid();
        foreach ($draft['lines'] as $line) {
            if (! is_array($line) || ! $text($line['text'] ?? null,500) || ! is_numeric($line['confidence'] ?? null) || $line['confidence']<0 || $line['confidence']>1
                || ! is_array($line['polygon'] ?? null) || count($line['polygon']) > 8) $this->invalid();
            foreach ($line['polygon'] as $point) if (! is_array($point) || count($point)!==2 || ! isset($point[0],$point[1]) || ! is_int($point[0]) || ! is_int($point[1])) $this->invalid();
        }
        return array_intersect_key($draft,array_flip(['lines','items','additional_charges','warnings','items_subtotal_idr','total_amount_idr','requires_review']));
    }

    private function invalid(): never
    {
        $this->fail(503, 'OCR_INVALID_RESPONSE', 'Hasil scan tidak valid. Silakan coba lagi atau masukkan item manual.');
    }

    private function fail(int $status, string $code, string $message): never
    {
        throw new HttpResponseException(response()->json(['code'=>$code,'message'=>$message],$status)->header('Cache-Control','no-store'));
    }
}
