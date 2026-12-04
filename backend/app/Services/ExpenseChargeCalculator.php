<?php

namespace App\Services;

use App\Support\IdrAmount;
use InvalidArgumentException;

/** Pure fee calculation on the already validated Itemized consumption snapshot. */
final class ExpenseChargeCalculator
{
    public const TYPES = ['tax', 'service', 'admin', 'rounding'];
    public const MAX_ABS_ROUNDING_IDR = '1000';

    /**
     * @param array<int, string> $consumption exact item shares, keyed by trusted participant ID
     * @return array{0: array<int, string>, 1: list<array<string, mixed>>}
     */
    public function calculate(array $consumption, string $subtotal, mixed $charges, string $total): array
    {
        if (!is_array($charges) || !array_is_list($charges) || count($charges) > count(self::TYPES)) {
            throw new InvalidArgumentException('additional_charges harus berupa daftar maksimal empat biaya.');
        }
        $amounts = [];
        foreach ($charges as $index => $charge) {
            $field = 'additional_charges['.$index.']';
            if (!is_array($charge) || array_is_list($charge)
                || count($charge) !== 2 || !array_key_exists('type', $charge)
                || !array_key_exists('amount_idr', $charge)) {
                throw new InvalidArgumentException($field.' hanya menerima type dan amount_idr.');
            }
            $type = $charge['type'];
            if (!in_array($type, self::TYPES, true) || array_key_exists($type, $amounts)) {
                throw new InvalidArgumentException($field.'.type tidak valid atau duplikat.');
            }
            $amount = $charge['amount_idr'];
            // Wire contract: canonical decimal STRINGS, no +, -0, float,
            // scientific notation, or implicit conversion/receipt normalization.
            if (!is_string($amount) || preg_match('/^(0|-?[1-9][0-9]*)$/D', $amount) !== 1) {
                throw new InvalidArgumentException($field.'.amount_idr harus string integer Rupiah valid.');
            }
            $negative = str_starts_with($amount, '-');
            $absolute = $negative ? substr($amount, 1) : $amount;
            if (!IdrAmount::fitsBigint($absolute) || ($negative && $type !== 'rounding')
                || ($type === 'rounding' && IdrAmount::compare($absolute, self::MAX_ABS_ROUNDING_IDR) > 0)) {
                throw new InvalidArgumentException($field.'.amount_idr di luar batas biaya atau pembulatan.');
            }
            $amounts[$type] = $amount;
        }

        // Charge total and per-user positive sums may temporarily exceed BIGINT
        // before an allowed negative rounding restores a valid final amount.
        // Use arbitrary-length nonnegative strings until final signed subtraction.
        $expected = $subtotal;
        foreach (self::TYPES as $type) {
            if (!array_key_exists($type, $amounts)) continue;
            $amount = $amounts[$type];
            $expected = str_starts_with($amount, '-')
                ? IdrAmount::subtract($expected, substr($amount, 1))
                : IdrAmount::add($expected, $amount);
        }
        if ($expected !== $total) {
            throw new InvalidArgumentException('total_amount_idr tidak sama dengan subtotal item dan biaya tambahan.');
        }

        $shares = $consumption;
        $results = [];
        foreach (self::TYPES as $type) {
            if (!array_key_exists($type, $amounts)) continue;
            $amount = $amounts[$type];
            $negative = str_starts_with($amount, '-');
            $absolute = $negative ? substr($amount, 1) : $amount;
            $allocation = $type === 'admin'
                ? $this->equal($absolute, array_keys($consumption))
                : $this->proportional($absolute, $consumption, $subtotal);
            $rows = [];
            foreach ($allocation as $id => $share) {
                $shares[$id] = $negative
                    ? IdrAmount::subtract($shares[$id], $share)
                    : IdrAmount::add($shares[$id], $share);
                $rows[] = ['user_id' => $id, 'amount_idr' => $negative && $share !== '0' ? '-'.$share : $share];
            }
            $results[] = ['type' => $type, 'amount_idr' => $amount, 'shares' => $rows];
        }
        foreach ($shares as $share) {
            if (!IdrAmount::fitsBigint($share)) {
                throw new InvalidArgumentException('additional_charges menyebabkan bagian akhir anggota negatif atau melebihi BIGINT.');
            }
        }

        return [$shares, $results];
    }

    /** @param list<int> $ids @return array<int, string> */
    private function equal(string $amount, array $ids): array
    {
        // IDs already sorted ascending by the parent calculator.
        $number = (int) $amount;
        $each = intdiv($number, count($ids));
        $remainder = $number % count($ids);
        $result = [];
        foreach ($ids as $index => $id) {
            $result[$id] = (string) ($each + ($index < $remainder ? 1 : 0));
        }
        return $result;
    }

    /** Largest remainder, ties by ascending user ID; original consumption only. */
    private function proportional(string $amount, array $weights, string $subtotal): array
    {
        $result = array_fill_keys(array_keys($weights), '0');
        if ($amount === '0') return $result;
        if ($subtotal === '0') {
            throw new InvalidArgumentException('additional_charges proporsional memerlukan subtotal item lebih besar dari nol.');
        }
        $remainders = [];
        $sum = '0';
        foreach ($weights as $id => $weight) {
            [$share, $remainder] = IdrAmount::productDivmod($amount, $weight, $subtotal);
            $sum = IdrAmount::add($sum, $share);
            $result[$id] = $share;
            $remainders[] = ['id' => $id, 'remainder' => $remainder];
        }
        usort($remainders, static fn (array $a, array $b): int =>
            IdrAmount::compare($b['remainder'], $a['remainder']) ?: ($a['id'] <=> $b['id']));
        // The sum of all weights equals subtotal (validated by parent).
        // Largest-remainder residual is strictly smaller than number of users.
        $left = (int) IdrAmount::subtract($amount, $sum);
        for ($i = 0; $i < $left; $i++) {
            $id = $remainders[$i]['id'];
            $result[$id] = IdrAmount::add($result[$id], '1');
        }
        return $result;
    }
}
